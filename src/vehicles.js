import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PI, Parts, groundPoint, group, keep, ledText, mix, panel, pitch, point, random, texture, yaw } from './gfx.js';
import { skySampling, skyTexture, reflectionLight, rainfall } from './daylight.js';
import { OBSTACLE_BUFFER } from './drive.js';
import { metroBus } from './metro-bus.js';
import { deliveryTruck, expressCoach } from './service-vehicles.js';
import { incidentTruck, streetCar } from './street-cars.js';
import { roadCar, roadCars } from './road-cars.js';
import { MID, crossingHeight } from './roads.js';
import { detail } from './surfaces.js';

export const plateAtlas = keep(new T.Texture());
plateAtlas.colorSpace = T.SRGBColorSpace;
plateAtlas.anisotropy = 8;
export const busAtlas = keep(new T.Texture());
export const carAtlas = keep(new T.Texture());
for (const atlas of [busAtlas, carAtlas]) {
  atlas.channel = 1;
  atlas.colorSpace = T.SRGBColorSpace;
  atlas.anisotropy = 8;
}
// US Premium finishes, tuned for the simulator's daylight and clear coat.
const colors = [
  0x525760, // Stealth Grey
  0x12141a, // Diamond Black
  0xb30e29, // Ultra Red
  0xa0a4aa, // Quicksilver
  0xf3f4f6, // Pearl White Multi-Coat
  0x143467  // Marine Blue
];
const finishes = [...new Set([...colors,0x086449,0x11297f,...Object.values(roadCars).flatMap(car=>car.colors)])];
const paints = finishes.map(c => new T.Color(c));
const palette = colors => colors.map(c=>finishes.indexOf(c));
const standard = palette(colors), fixed = [0], metroGreen = palette([0x086449]), metroBlue = palette([0x11297f]);
const fleet = Math.floor(Math.random()*0x100000000);

// Three instance channels carry a paint index, three base-26 letters and
// four decimal digits. Keeping them separate avoids float precision loss.
// A moving car's identity must not depend on its location or batch slot.
function appearance(parts, id, x, z, options = standard) {
  if (!parts.capacity) {
    const m = parts.transform?.elements;
    id ^= Math.imul(Math.round(100*(x+(m?.[12] ?? 0))),73856093) ^
      Math.imul(Math.round(100*(z+(m?.[14] ?? 0))),19349663);
  }
  const rng = random(fleet ^ Math.imul(id,0x9e3779b1));
  const letters = Math.floor(rng()*26**3), digits = Math.floor(rng()*10000);
  // Roll paint independently of the model so every finish is reachable.
  return new T.Color(options[Math.floor(rng()*options.length)],letters,digits);
}

const paint = keep(new T.MeshPhongMaterial({
  map: carAtlas, alphaTest: .28, vertexColors: true, specular: 0x7a838a, shininess: 88
}));
// One instance per vehicle, including both faces of the same registration.
paint.onBeforeCompile = shader => {
  shader.uniforms.panorama = skyTexture;
  shader.uniforms.daylight = reflectionLight;
  shader.uniforms.paints = { value: paints };
  shader.uniforms.plates = { value: plateAtlas };
  shader.uniforms.grain = { value: detail };
  shader.uniforms.rain = rainfall;
  const vary = 'varying float coat; varying vec2 tread; varying vec4 plate; varying vec3 panelPoint, panelNormal;\n';
  shader.vertexShader = `uniform vec3 paints[${paints.length}];\n` + vary + shader.vertexShader.replace('#include <color_vertex>', `
    vColor = uv.x == 1. ? color * paints[int(instanceColor.x)] : color;
    panelPoint = position;
    panelNormal = normal;
    tread = uv.x < 0. ? uv + vec2(2.,0.) : vec2(-1.);
    plate = vec4(uv.x-2.,1.-uv.y,instanceColor.yz);
    coat = uv.x >= 2. ? .017 : uv.x < 0. ? 0. : uv.y;`);
  shader.fragmentShader = `${vary}${skySampling}
    uniform float daylight, rain;
    uniform sampler2D plates, grain;
    ${shader.fragmentShader}`
    .replace('#include <color_fragment>', `
      #include <color_fragment>
      float closeUp = 1. - smoothstep(9., 38., vViewPosition.z);
      float spray = 0., bead = 0.;
      if (tread.x >= 0. && closeUp > 0.) {
        float across = (tread.y - .4167) * 24.;
        float cuts = abs(fract(across) - .5);
        float siping = fract(tread.x * 58. + abs(across)*.31);
        diffuseColor.rgb *= mix(1., .33 + smoothstep(.07,.14,cuts)*smoothstep(.08,.21,siping), closeUp);
      }
      if (coat > .02 && closeUp > 0.) {
        // Grime and droplets follow the body, not the road under it.
        vec3 n = abs(panelNormal);
        vec2 p = n.y > .68 ? panelPoint.xz : n.x > n.z ? panelPoint.zy : panelPoint.xy;
        p += fract(plate.zw * vec2(.167,.351));
        vec3 dirt = texture2D(grain, p*.59).rgb;
        float sill = 1. - smoothstep(.15, .8 + dirt.g*.32, panelPoint.y);
        float scuff = smoothstep(.66,.86,texture2D(grain, p*vec2(.36,8.)).b);
        spray = closeUp * sill * (.073 + .19*smoothstep(.28,.69,dirt.r) + .15*scuff);
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.093,.083,.07),spray);
        vec2 cells = p*76.;
        vec3 seed = textureLod(grain,(floor(cells)+.5)/73.,0.).rgb;
        vec2 drop = fract(cells) - .5 - (seed.xy-.5)*.74;
        float size = .08 + .18*seed.z;
        bead = (1. - smoothstep(size*.47,size,length(drop))) * smoothstep(.47,.71,seed.z)
          * (1. - smoothstep(.17,.78,fwidth(cells.x)+fwidth(cells.y))) * (.1+.9*rain);
      }
      if (plate.x >= 0.) {
        // Top 400x200: Rainier background. Below: eight 50x100 dies per row.
        vec2 px = plate.xy * vec2(400.,200.);
        vec2 pixel = vec2(1./400.,-1./700.);
        vec2 dx = dFdx(px)*pixel, dy = dFdy(px)*pixel;
        vec3 enamel = textureGrad(plates,vec2(0.,1.)+px*pixel,dx,dy).rgb;
        vec2 local = px-vec2(25.,66.);
        if (local.x >= 0. && local.x < 350. && local.y >= 0. && local.y < 100.) {
          int cell = int(local.x/50.);
          int abc = int(plate.z+.5), digits = int(plate.w+.5);
          float glyph = float(cell < 3
            ? (abc / (cell == 0 ? 676 : cell == 1 ? 26 : 1)) % 26
            : 26 + (digits / (cell == 3 ? 1000 : cell == 4 ? 100 : cell == 5 ? 10 : 1)) % 10);
          vec2 stamp = vec2(mod(glyph,8.)*50.+mod(local.x,50.),200.+floor(glyph/8.)*100.+local.y);
          vec4 ink = textureGrad(plates,vec2(0.,1.)+stamp*pixel,dx,dy);
          enamel = mix(enamel,ink.rgb,ink.a);
        }
        diffuseColor.rgb = enamel;
      }`)
    .replace('#include <specularmap_fragment>', `
      float specularStrength = saturate(coat * 3.5 + bead) * (1. - spray);`)
    .replace('#include <normal_fragment_maps>', `
      normal = normalize(normal - vec3(dFdx(bead),dFdy(bead),0.)*.72);`)
    .replace('#include <envmap_fragment>', `
      vec3 eye = normalize(vViewPosition);
      vec3 ray = inverseTransformDirection(reflect(-eye, normal), viewMatrix);
      vec3 sky = mix(vec3(.068,.077,.087), min(skyAt(ray), vec3(3.)), smoothstep(-.12, .12, ray.y));
      float rim = pow(1. - saturate(dot(eye, normal)), 4.);
      float sheen = daylight * (1. - spray) * saturate(max(0.,coat) * (.81 + .53*rain + 3.6*rim) + bead*.54);
      outgoingLight = mix(outgoingLight,sky,sheen);
      outgoingLight += max(0., -coat) * diffuseColor.rgb;
      if (plate.x >= 0.) outgoingLight += diffuseColor.rgb * .19;`);
};

// Keep a commercial vehicle and all its lettering in one instance. UV1 addresses the
// artwork; the ordinary vehicle UV still controls enamel, glass and plates.
const busPaint = keep(paint.clone());
busPaint.map = busAtlas;
const displays = { parked: 0, kent: 1, downtown: 2, terminal: 3 };
busPaint.onBeforeCompile = shader => {
  paint.onBeforeCompile(shader);
  shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', `
    #include <uv_vertex>
    int service = int(fract(instanceColor.x) * 512.);
    vec2 pixel = uv1 * vec2(2048.,1024.);
    if (pixel.x < 624. && pixel.y > 932.) vMapUv.y -= float(service / 128) * (96./1024.);
    if (pixel.y <= 64. && pixel.x >= 96. && pixel.x < 576.) {
      int place = int((pixel.x - 96.)/48.);
      int fleet = 1700 + service % 128;
      int digit = (fleet / (place == 0 ? 1000 : place == 1 ? 100 : place == 2 ? 10 : 1)) % 10;
      vMapUv.x += float(digit - place) * (48./2048.);
    }`);
};

const rubber = 0x11151c, chrome = 0xa4acb3;
const body = 0xffffff;

// Horizontal profiles describe the bumpers, shoulder line, raked pillars
// and roof. The front is -Z, matching the tangent used by road traffic.
export function shell(rows, steps = 4) {
  const points = [], indices = [];
  const count = 4*(steps+1);
  for (const [y,w,front,rear,r] of rows) {
    const i = points.length / 3;
    for (let j=0; j<4; j++) {
      const x = j<2 ? r-w : w-r, z = j===0 || j===3 ? front+r : rear-r;
      for (let t=0; t<=steps; t++) {
        const angle = (j+t/steps)*PI/2;
        points.push(x-r*Math.sin(angle),y,z-r*Math.cos(angle));
      }
    }
    if (i) for (let j = 0; j < count; j++) {
      const a = i+j, b = i+(j+1)%count;
      indices.push(a-count,b-count,b, a-count,b,a);
    }
  }
  // Separate cap vertices keep the roof normals out of the painted side walls.
  const bottom = points.length/3, top = bottom+count;
  points.push(...points.slice(0,count*3),...points.slice(-count*3));
  for (let i = 1; i < count-1; i++) indices.push(bottom,bottom+i+1,bottom+i, top,top+i,top+i+1);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(points,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function vehicleModel(kind, { parked = false, distant = false, near = false, build = streetCar } = {}) {
  const pieces = [], tint = new T.Color();
  function part(g, color, gloss = color === body ? .052 : 0, detail) {
    const count = g.attributes.position.count;
    const colors = new T.BufferAttribute(new Float32Array(count*3),3);
    const finish = new T.BufferAttribute(new Float32Array(count*2),2);
    tint.set(color);
    for (let i = 0; i < count; i++) {
      colors.setXYZ(i,tint.r,tint.g,tint.b);
      if (detail === 'plate')
        finish.setXY(i,g.attributes.uv.getX(i)+2,g.attributes.uv.getY(i));
      else if (detail === 'tire')
        finish.setXY(i,g.attributes.uv.getX(i)-2,g.attributes.uv.getY(i));
      else finish.setXY(i,color === body ? 1 : 0,gloss);
    }
    g.setAttribute('color',colors);
    g.setAttribute('uv',finish);
    if (!g.attributes.uv1)
      g.setAttribute('uv1', new T.BufferAttribute(new Float32Array(count*2),2));
    pieces.push(g);
  }
  const box = (x,y,z,w,h,d,c,gloss,angle = 0) =>
    part(new T.BoxGeometry(w,h,d).rotateX(angle).translate(x,y,z),c,gloss);
  const registration = (k,y,z) => {
    if (!distant) box(0,y,z,.32,.166,.023,rubber);
    const plate = new T.PlaneGeometry(.305,.1525).rotateY(k < 0 ? PI : 0);
    part(plate.translate(0,y,z+k*.0135),body,0,'plate');
  };
  const axles = build({ part, box, shell, registration, body }, kind, { parked, distant, near });
  const geometry = keep(mergeGeometries(pieces));
  geometry.name = kind;
  geometry.userData.axles = axles;
  return geometry;
}

const teslas = ['Tesla Model 3','Tesla Model Y'].map(kind => ({
  near:vehicleModel(kind,{near:true}), traffic:vehicleModel(kind),
  parked:vehicleModel(kind,{parked:true}), distant:vehicleModel(kind,{parked:true,distant:true})
}));
// Weight common cars more heavily than individual luxury models, without
// duplicating their meshes or changing how often service vehicles appear.
const throughCars = Object.entries(roadCars).flatMap(([kind,car]) => Array(car.premium ? 1 : 8).fill({
  near:vehicleModel(kind,{build:roadCar,near:true}), traffic:vehicleModel(kind,{build:roadCar}),
  colors:palette(car.colors)
}));
const response = vehicleModel('WSDOT Incident Response Team',{build:incidentTruck});
response.computeBoundingBox();
const signHousing = keep(new RoundedBoxGeometry(1,1,1,2,.057));
const metro = vehicleModel('King County Metro',{build:metroBus});
const deliveries = ['UPS','FedEx','USPS','Amazon'].map(kind => vehicleModel(kind,{build:deliveryTruck}));
const decker = vehicleModel('Sound Transit double-decker',{build:expressCoach});
const articulated = vehicleModel('Sound Transit articulated',{build:expressCoach});

function carInstance(parts, shape, x,y,z, heading, grade, key, scale, options) {
  parts.layer(paint).add(shape,x,y,z,scale,scale,scale,appearance(parts,key,x,z,options),grade,heading);
}

export function distantCar(parts, x, y, z, heading, id) {
  carInstance(parts,teslas[id%3===0 ? 1 : 0].distant,x,y,z,heading,0,id,.83);
}

function streetVehicle(parts, [x,y,z], heading, model, grade, scale, key, eye) {
  const close = !eye || (eye.x-x)**2+(eye.y-y)**2+(eye.z-z)**2 < 55**2;
  const shape = !parts.capacity && model.parked ? model.parked : close ? model.near : model.traffic;
  carInstance(parts,shape,x,y,z,heading,grade,key,scale,model.colors);
}

export function vehicle(parts, position, heading, id, large = false, grade = 0, scale = 1, key = id, eye) {
  streetVehicle(parts,position,heading,teslas[large || id%3===0 ? 1 : 0],grade,scale,key,eye);
}

function serviceVehicle(parts, model, x,y,z, heading, grade, key) {
  parts.layer(busPaint).add(model,x,y,z,1,1,1,appearance(parts,key,x,z,fixed),grade,heading);
}

export function parkedExpress(parts,x,y,z,heading,long = false) {
  serviceVehicle(parts,long ? articulated : decker,x,y,z,heading,0,0);
}

export function parkedDelivery(parts,x,y,z,heading,carrier) {
  const truck = deliveries.find(model=>model.name===carrier);
  if (!truck) throw new RangeError(`Unknown delivery carrier: ${carrier}`);
  serviceVehicle(parts,truck,x,y,z,heading,0,0);
}

// Only uninterrupted freeway lanes have room for an articulated coach.
const regional = [...deliveries,decker];
const roadFleet = { street: deliveries, regional, freeway: [...regional,articulated] };
const northernCrossings = [...regional,...teslas.map(car=>car.near)];
const kingCrossings = [...northernCrossings,metro];

export function trafficFleet() {
  const slots = new Map(), crossings = new Map();
  function move(parts, position, heading, id, large, grade = 0, key = id, road = 'street', eye) {
    if (!slots.has(key)) slots.set(key,Math.random()*32);
    // The upper 21 of 32 slots belong to through cars. Keep the fractional
    // draw so the entire pool remains reachable as new models are added.
    const draw = slots.get(key), model = roadFleet[road][Math.floor(draw)];
    if (model) serviceVehicle(parts,model,...position,heading,grade,key);
    else if (draw<11) vehicle(parts,position,heading,id,large,grade,1,key,eye);
    else {
      const car = throughCars[Math.floor((draw-11)*throughCars.length/21)];
      streetVehicle(parts,position,heading,car,grade,1,key,eye);
    }
  }
  // A new arrival gets a fresh draw, not a new model on every frame.
  // Keep just the last pass for each lane, and skip its previous vehicle.
  function arrival(key,pass,king) {
    const last = crossings.get(key);
    if (last?.pass===pass) return last;
    const pool = king ? kingCrossings : northernCrossings;
    const draw = Math.random()*(pool.length-(last ? 1 : 0));
    const index = Math.floor(draw)+(last && draw>=last.index ? 1 : 0);
    const slot = { pass,index,model:pool[index],green:draw%1>=.5,id:key+pass*65536 };
    crossings.set(key,slot);
    return slot;
  }
  function place(parts,{ model,id,green },position,heading,grade,eye) {
    const car = teslas.find(car=>car.near===model);
    if (model===metro) {
      const number = id<0 ? (green ? 1749 : 1752) : id;
      bus(parts,...position,heading,green,1,number,green ? 'downtown' : 'terminal',grade);
    } else if (car) {
      streetVehicle(parts,position,heading,car,grade,1,id,eye);
    } else serviceVehicle(parts,model,...position,heading,grade,id);
  }
  function intersection(parts,position,heading,key,pass,king,eye) {
    place(parts,arrival(key,pass,king),position,heading,0,eye);
  }
  function cross(parts, s, time) {
    if (time>5) {
      crossings.delete(-s);
      return;
    }
    // The nose points away from the opposing track. Keep even the rear
    // overhang of the longest coach on the player's side of the median.
    const slot = arrival(-s,0,true), { model } = slot;
    if (!model.boundingBox) model.computeBoundingBox();
    const x = Math.max(0, model.boundingBox.max.z + MID + .25) + 3*time*time;
    // The bus's tandem rear wheels share a bogie. Pitch each body about
    // its own wheelbase on the ramps off the raised rail crossing.
    const [front,back,tag=back] = model.userData.axles, rear = (back+tag)/2;
    const a = crossingHeight(x-front), b = crossingHeight(x-rear);
    const position = groundPoint(s,x,mix(a,b,-front/(rear-front)));
    const heading = yaw(s)-PI/2, grade = Math.atan2(a-b,rear-front);
    place(parts,slot,position,heading,grade);
  }
  return { move,intersection,cross };
}

export function workCar(parent) {
  const car = group(parent), b = new Parts(car,undefined,true);
  // Align the hitch with the collision limit, allowing for the projecting cab nose on grades.
  const offset = response.boundingBox.max.z - OBSTACLE_BUFFER + .32;
  car.visible = false;
  b.layer(paint).add(response,0,0,0,1,1,1,appearance(b,148,0,0,fixed));
  const y = 2.574, z = 1.009;
  for (const k of [-1,1]) {
    const x = k*.702;
    b.box(x,1.824,z,.092,.784,.108,chrome);
    b.box(x,1.503,z,.154,.102,.209,0x4a5357);
    const foot = k*.791;
    b.box(foot,1.294,1.847,.094,.083,.167,0x606973);
    b.rod([foot,1.294,1.847],[x,2.202,z],.027,chrome);
    b.cyl(x,2.221,z,.079,.158,0x44494d,0,0,PI/2);
    b.cyl(x+.084*k,2.221,z,.026,.021,chrome,0,0,PI/2);
    b.box(x,y,z-.095,.048,.711,.048,0x69737c);
    b.box(x,2.171,z-.012,.156,.045,.227,0x3c444c);
    for (const h of [-.273,.273])
      b.cyl(x,y+h,z-.124,.017,.016,chrome,PI/2);
  }
  b.add(signHousing,0,y,z,1.907,.805,.17,0x2a3037);
  b.add(signHousing,0,y+.394,z+.045,1.942,.036,.294,rubber);
  b.add(signHousing,0,y,z+.09,1.801,.716,.022,0x060b0e);
  for (const h of [-.284,0,.284]) b.box(0,y+h,z-.093,1.822,.019,.029,0x4a535d);
  b.add(signHousing,0,y,z-.109,.52,.268,.046,0x353b42);
  for (const k of [-1,1]) b.cyl(k*.181,y,z-.135,.019,.017,chrome,PI/2);
  b.rod([0,y-.11,z-.116],[0,y-.311,z-.117],.013,rubber);
  b.rod([0,y-.311,z-.117],[-.702,y-.311,z-.117],.013,rubber);
  b.rod([-.702,y-.311,z-.117],[-.702,1.455,z-.061],.013,rubber);
  b.finish();
  const message = (text,color) => {
    const map = texture(336,192,(c,w,h) => {
      c.fillStyle = '#060b0e';
      c.fillRect(0,0,w,h);
      ledText(c,text,0,0,w,h,color);
    });
    return panel(car,new T.MeshBasicMaterial({ map }),0,y,z+.106,1.76,.69);
  };
  const stop = message('STOP','#ff2420'), slow = message('SLOW','#ffe222');
  return d => {
    const leg = d.leg;
    car.visible = leg?.hazard === 'work' && d.s >= leg.signal-350;
    if (!car.visible) return;
    // Start on clearance so the departing car never says SLOW against red.
    const t = d.clearTime === null ? 0 : d.time-d.clearTime;
    const s = leg.obstacle + 1.96*t*t;
    car.visible = s <= leg.end-21;
    if (!car.visible) return;
    const center = s + offset;
    car.position.set(...point(center,0,.011));
    car.rotation.set(pitch(center),yaw(center),0,'YXZ');
    const near = s-d.s <= 80;
    stop.visible = near && d.red;
    slow.visible = near && !d.red;
  };
}

export function bus(parts, x, y, z, heading, green, scale = 1, id = 0, display = 'parked', grade = 0) {
  const livery = appearance(parts,id,x,z,green ? metroGreen : metroBlue);
  // Two bits for the destination and seven for the fleet suffix, without
  // changing the integer paint index or either half of the registration.
  livery.r += (128*displays[display] + (id || livery.b)%100) / 512;
  parts.layer(busPaint).add(metro,x,y,z,scale,scale,scale,livery,grade,heading);
}

export function depotBus(parts, x, y, z, heading, number) {
  bus(parts,x,y,z,heading,false,1,number,'parked');
}
