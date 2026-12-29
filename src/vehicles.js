import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PI, Parts, groundPoint, group, keep, ledText, mix, panel, pitch, point, random, texture, yaw } from './gfx.js';
import { skySampling, skyTexture, reflectionLight } from './daylight.js';
import { busAxles, metroBus } from './metro-bus.js';
import { crossingHeight } from './roads.js';

export const plateAtlas = keep(new T.Texture());
plateAtlas.colorSpace = T.SRGBColorSpace;
plateAtlas.anisotropy = 8;
export const busAtlas = keep(new T.Texture());
busAtlas.channel = 1;
busAtlas.colorSpace = T.SRGBColorSpace;
busAtlas.anisotropy = 8;
const colors = [0xe1e3de,0x303940,0x832e29,0x7f8c96,0xe8ebef,0x1d3248,0x53675e,0x9b9386,0x20242e,0x345b83,0xc9c8c2];
const paints = [...colors,0x086449,0x11297f].map(c => new T.Color(c));
const fleet = Math.floor(Math.random()*0x100000000);

// Three instance channels carry a paint index, three base-26 letters and
// four decimal digits. Keeping them separate avoids float precision loss.
// A moving car's identity must not depend on its location or batch slot.
function appearance(parts, id, color, x, z) {
  if (!parts.capacity) {
    const m = parts.transform?.elements;
    id ^= Math.imul(Math.round(100*(x+(m?.[12] ?? 0))),73856093) ^
      Math.imul(Math.round(100*(z+(m?.[14] ?? 0))),19349663);
  }
  const rng = random(fleet ^ Math.imul(id,0x9e3779b1));
  return new T.Color(color, Math.floor(rng()*26**3), Math.floor(rng()*10000));
}

const paint = keep(new T.MeshPhongMaterial({
  vertexColors: true, specular: 0x7a838a, shininess: 64
}));
// One instance per vehicle, including both faces of the same registration.
paint.onBeforeCompile = shader => {
  shader.uniforms.panorama = skyTexture;
  shader.uniforms.daylight = reflectionLight;
  shader.uniforms.paints = { value: paints };
  shader.uniforms.plates = { value: plateAtlas };
  const vary = 'varying float coat; varying vec2 wheel; varying vec4 plate;\n';
  shader.vertexShader = `uniform vec3 paints[${paints.length}];\n` + vary + shader.vertexShader.replace('#include <color_vertex>', `
    vColor = uv.x == 1. ? color * paints[int(instanceColor.x)] : color;
    wheel = uv.x < 0. ? uv + vec2(1.5,-.5) : vec2(1.);
    plate = vec4(uv.x-2.,1.-uv.y,instanceColor.yz);
    coat = uv.x >= 2. ? .017 : uv.x < 0. ? 0. : uv.y;`);
  shader.fragmentShader = `${vary}${skySampling}
    uniform float daylight;
    uniform sampler2D plates;
    ${shader.fragmentShader}`
    .replace('#include <color_fragment>', `
      #include <color_fragment>
      float radius = length(wheel);
      if (radius < .345) {
        float spoke = abs(cos(3. * atan(wheel.y, wheel.x)));
        float alloy = max(step(.287,radius), max(1.-step(.1,radius),smoothstep(.65,.89,spoke)));
        diffuseColor.rgb = mix(vec3(.026),vec3(.57,.59,.61),alloy);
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
    .replace('#include <specularmap_fragment>', 'float specularStrength = clamp(coat * 2., 0., 1.);')
    .replace('#include <envmap_fragment>', `
      vec3 eye = normalize(vViewPosition);
      vec3 ray = inverseTransformDirection(reflect(-eye, normal), viewMatrix);
      vec3 sky = min(skyAt(ray), vec3(3.)) * smoothstep(-.18, .18, ray.y);
      float rim = pow(1. - saturate(dot(eye, normal)), 3.);
      outgoingLight += daylight * max(0., coat) * (.72 + rim) * sky;
      outgoingLight += max(0., -coat) * diffuseColor.rgb;
      if (plate.x >= 0.) outgoingLight += diffuseColor.rgb * .19;`);
};

// Keep a coach and all of its lettering in one instance. UV1 addresses the
// artwork; the ordinary vehicle UV still controls enamel, glass and plates.
const busPaint = keep(paint.clone());
busPaint.map = busAtlas;
busPaint.alphaTest = .28;
const displays = { parked: 0, kent: 1, downtown: 2, terminal: 3 };
busPaint.onBeforeCompile = shader => {
  paint.onBeforeCompile(shader);
  shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', `
    #include <uv_vertex>
    int service = int(fract(instanceColor.x) * 512.);
    if (uv1.x < .61 && uv1.y > .91) vMapUv.y -= float(service / 128) * (96./1024.);
    if (uv1.y <= .0625 && uv1.x > .09 && uv1.x < .57) {
      int place = int((uv1.x*1024. - 96.)/48.);
      int fleet = 1700 + service % 128;
      int digit = (fleet / (place == 0 ? 1000 : place == 1 ? 100 : place == 2 ? 10 : 1)) % 10;
      vMapUv.x += float(digit - place) * (48./1024.);
    }`);
};

const rubber = 0x11151c, glass = 0x182631, chrome = 0xa4acb3, lamp = 0xfff7dc;
const body = 0xffffff;

// Horizontal profiles describe the bumpers, shoulder line, raked pillars
// and roof. The front is -Z, matching the tangent used by road traffic.
function shell(rows) {
  const points = [], indices = [];
  for (const [y,w,front,rear,r] of rows) {
    const i = points.length / 3;
    for (const [x,z] of [[w-r,front],[-w+r,front],[-w,front+r],[-w,rear-r],
      [-w+r,rear],[w-r,rear],[w,rear-r],[w,front+r]]) points.push(x,y,z);
    if (i) for (let j = 0; j < 8; j++) {
      const a = i+j, b = i+(j+1)%8;
      indices.push(a-8,b-8,b, a-8,b,a);
    }
  }
  const top = points.length/3-8;
  for (let i = 1; i < 7; i++) indices.push(0,i+1,i, top,top+i,top+i+1);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(points,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function vehicleModel(kind, parked = false, distant = false) {
  const pieces = [], tint = new T.Color();
  function part(g, color, gloss = color === body ? .052 : 0, detail) {
    const count = g.attributes.position.count;
    const colors = new T.BufferAttribute(new Float32Array(count*3),3);
    const finish = new T.BufferAttribute(new Float32Array(count*2),2);
    tint.set(color);
    for (let i = 0; i < count; i++) {
      colors.setXYZ(i,tint.r,tint.g,tint.b);
      // Use a single tire cylinder with a shaded rim on each end cap.
      if (detail === 'plate')
        finish.setXY(i,g.attributes.uv.getX(i)+2,g.attributes.uv.getY(i));
      else if (detail === 'tire' && Math.abs(g.attributes.normal.getX(i)) > .99)
        finish.setXY(i,g.attributes.uv.getX(i)-2,g.attributes.uv.getY(i));
      else finish.setXY(i,color === body ? 1 : 0,gloss);
    }
    g.setAttribute('color',colors);
    g.setAttribute('uv',finish);
    if (kind === 'bus' && !g.attributes.uv1)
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
  if (kind === 'bus') {
    metroBus({ part, box, shell, registration, body });
    return keep(mergeGeometries(pieces));
  }
  const van = kind === 'van', suv = kind === 'suv', pickup = kind === 'pickup';
  const front = van ? -2.82 : pickup ? -2.6 : -2.22, rear = -front;
  const w = van ? 1 : pickup ? .99 : suv ? .95 : .9;
  const belt = van ? 1.13 : pickup ? 1.15 : suv ? 1 : .87;
  const roof = van ? 2.42 : pickup ? 1.82 : suv ? 1.7 : 1.435;
  const wheel = pickup ? .395 : van || suv ? .355 : .315;
  const base = wheel * .62, nose = front + (van ? .63 : 1.05);
  const back = pickup ? .78 : rear - (van ? .05 : suv ? .21 : .42);
  const top = roof - .073, edge = w - (van ? .076 : .16);
  const windscreen = nose + (van ? .73 : suv ? .65 : .78);
  const tail = back - (van ? .043 : pickup ? .095 : suv ? .27 : .86);
  if (distant) part(shell([[.14,w-.04,front,rear,.17],[belt,w-.06,nose-.46,back+.29,.15]]),body);
  else part(shell([[base,w-.092,front+.13,rear-.13,.19],
    [base+.137,w-.012,front+.021,rear-.03,.145],
    [belt-.27,w,front,rear,.142],
    [belt-.131,w-.013,front+.038,rear-.018,.17],
    [belt,w-.057,nose-.031,pickup ? rear-.06 : back+.04,.114]]),body);
  part(shell([[belt-.015,w-.05,nose,back,.112],[top,edge, windscreen,tail,.084]]),glass,.345);
  part(shell([[top-.015,edge+.007,windscreen-.022,tail+.022,.1],
    [roof,edge-.045,windscreen+.064,tail-.064,.135],
    [roof+.027,edge-.15,windscreen+.2,tail-.2,.15]]),body);
  const axle = front+(van ? .91 : .862), axleBack = rear-(van ? 1.18 : .876);
  if (!distant) box(0,belt-.266,front-.006,w*.98,.19,.034,rubber);
  if (!parked) {
    box(0,base+.02,0,w*1.84,.149,rear-front-.3,rubber);
    for (const y of [-.327,-.265,-.203]) box(0,belt+y,front-.026,w*.87,.014,.016,chrome,.07);
    box(0,base+.12,front,.97,.106,.048,0x12191d);
    box(0,base+.15,rear-.015,w*1.76,.067,.054,0x26292b);
  }
  for (const k of [-1,1]) {
    registration(k,base+.234,k > 0 ? rear+.013 : front-.044);
    if (distant) continue;
    const x = k*w;
    if (!parked) box(x*.723,belt-.206,front+.005,.39,.122,.09,0x27323d);
    box(x*.72,belt-.194,front-.043,.31,.064,.012,lamp,parked ? 0 : -1.55);
    box(x*.72,belt-.224,rear-.012,.344,.168,.077,0x891729);
    if (!parked) {
      box(x*.72,belt-.191,rear+.029,.314,.051,.012,0xff2616,-.85);
      box(x*.95,base+.076,0,.06,.098,axleBack-axle-.56,0x262b30);
      box(x*1.035,belt+.077,nose+.23,.191,.118,.17,body);
      box(x*1.052,belt+.082,nose+.32,.142,.083,.018,glass,.34);
    }
    for (const z of [axle,axleBack]) {
      const tire = new T.CylinderGeometry(wheel,wheel,.244,parked ? 8 : 12);
      part(tire.rotateZ(PI/2).translate(x-k*.08,wheel,z),rubber,0,'tire');
    }
    const pillar = (a,b,width,color) => {
      const dz = b-a, h = top-belt;
      const g = new T.BoxGeometry(.048,1,width);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const t = pos.getY(i)+.5;
        pos.setXYZ(i, pos.getX(i)+k*(w-.043+(edge-w+.055)*t), belt+h*t, pos.getZ(i)+a+dz*t);
      }
      g.computeVertexNormals();
      part(g,color);
    };
    pillar(nose+.127,windscreen+.086,.083,body);
    pillar(back-.13,tail-.085,.145,body);
    const seam = nose + (van ? 1.32 : 1.38);
    pillar(seam,seam-.051,.114,rubber);
    if (suv) pillar(back-.78,tail-.53,.092,rubber);
    if (van) {
      box(k*(w-.059),belt+(top-belt)*.5,(back+seam)*.5,.092,top-belt,back-seam,body);
      box(k*(w-.012),belt+.67,(back+seam)*.5,.016,.016,back-seam-.18,0x60676b);
    }
    if (!parked) for (const z of [seam,back-.32]) {
      box(x,belt-.32,z,.012,.485,.011,0x30343a);
      box(x,belt-.169,z-.158,.033,.041,.176,chrome,.12);
    }
    if (suv) box(k*.625,roof+.054,.49,.048,.052,1.95,0x414748);
    if (pickup) box(k*.918,belt-.07,1.66,.136,.18,1.68,body);
  }
  if (pickup) {
    box(0,belt+.003,1.65,1.75,.012,1.67,0x1a222a);
    box(0,belt-.093,2.52,1.86,.19,.115,body);
  }
  return keep(mergeGeometries(pieces));
}

const kinds = ['sedan','suv','pickup','van','bus'];
const models = kinds.map(kind => vehicleModel(kind));
const parked = kinds.slice(0,3).map(kind => vehicleModel(kind,true));
const distant = vehicleModel('sedan',true,true);

export function distantCar(parts, x, y, z, heading, id) {
  parts.layer(paint).add(distant,x,y,z,.83,.83,.83,appearance(parts,id,id%colors.length,x,z),0,heading);
}

export function vehicle(parts, [x,y,z], heading, id, large = false, grade = 0, scale = 1, key = id) {
  const model = large ? 3 : id % 7 === 3 ? 2 : id % 3 === 0 ? 1 : 0;
  const shape = parts.capacity || large ? models[model] : parked[model];
  parts.layer(paint).add(shape,x,y,z,scale,scale,scale,appearance(parts,key,id%colors.length,x,z),grade,heading);
}

export function workCar(parent) {
  const car = group(parent), b = new Parts(car,undefined,true);
  car.visible = false;
  b.layer(paint).add(models[0],0,0,0,1,1,1,appearance(b,148,3,0,0));
  for (const k of [-1,1]) {
    b.box(k*.53,1.47,.28,.128,.085,.81,rubber);
    b.box(k*.53,1.56,.28,.104,.18,.12,chrome);
    b.beam([k*.53,1.5,-.09],[k*.53,1.87,.23],.058,.055,rubber);
  }
  b.box(0,2,.28,1.87,.79,.194,0x202529);
  b.box(0,2.4,.32,1.9,.046,.31,rubber);
  b.box(0,2,.38,1.76,.69,.015,0x060b0e);
  b.finish();
  const message = (text,color) => {
    const map = texture(336,192,(c,w,h) => {
      c.fillStyle = '#060b0e';
      c.fillRect(0,0,w,h);
      ledText(c,text,0,0,w,h,color);
    });
    return panel(car,new T.MeshBasicMaterial({ map }),0,2,.391,1.76,.69);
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
    car.position.set(...point(s,0,.011));
    car.rotation.set(pitch(s),yaw(s),0,'YXZ');
    const near = s-d.s <= 80;
    stop.visible = near && d.red;
    slow.visible = near && !d.red;
  };
}

export function bus(parts, x, y, z, heading, green, scale = 1, id = 0, display = 'parked', grade = 0) {
  const livery = appearance(parts,id,colors.length+(green ? 0 : 1),x,z);
  // Two bits for the destination and seven for the fleet suffix, without
  // changing the integer paint index or either half of the registration.
  livery.r += (128*displays[display] + (id || livery.b)%100) / 512;
  parts.layer(busPaint).add(models[4],x,y,z,scale,scale,scale,livery,grade,heading);
}

export function depotBus(parts, x, y, z, heading, number) {
  bus(parts,x,y,z,heading,false,1,number,'parked');
}

export function crossingBus(parts, s, time) {
  if (time > 5) return;
  // The nose points across the track toward +X. Pitch about the coach
  // origin rather than lowering both axles when only one leaves the rails.
  // Block the driver's track without fouling the opposing train's path.
  const x = 1.5 + 3*time*time, [front, rear] = busAxles;
  const a = crossingHeight(x-front), b = crossingHeight(x-rear);
  const y = mix(a,b,-front/(rear-front));
  const grade = Math.atan2(a-b,rear-front);
  bus(parts, ...groundPoint(s,x,y), yaw(s)-PI/2, false, 1, 1752, 'terminal', grade);
}
