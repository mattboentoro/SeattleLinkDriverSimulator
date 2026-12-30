import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PI, TAU, Parts, group, keep, mix, panel, random, roundedOutline, texture, unlit } from './gfx.js';
import { windowTrim } from './carbody.js';
import { reflectionLight, skySampling, skyTexture } from './daylight.js';
import { linkServiceMap } from './signs.js';
import { detail } from './surfaces.js';

const rubber = 0x171b21, charcoal = 0x353c45, alloy = 0x909ba5, bright = 0xc4cdd2;
const width = 2.52, depth = .77, handleX = -.903, center = .051;
const mapX = .096, mapZ = .05, lampZ = mapZ + .173;
const slotHalf = .084, monitorWidth = .954, mapWidth = .858;
const radius = .095;
// Bisect the space from the throttle slot to the LCD at the back of the
// desk and to the narrower map at the front. The three centers stay in line.
function column(row) {
  const edge = mix(center-monitorWidth/2, mapX-mapWidth/2, row/2);
  return { x:(handleX+slotHalf+edge)/2, z:-.238+row*.21, r:radius };
}
const dials = {
  BRAKE: { ...column(0), max:100, value:29 },
  POWER: { ...column(1), max:100 },
  SPEED: { ...column(2), max:60 },
  LINE:  { x:.755,  z:.048,  r:radius, max:1, value:.75 },
  BATT:  { x:1.026, z:-.049, r:.114, max:40, value:28 }
};

// Use local coordinates for wear, but the same world-aligned HDR sky as
// the windows for highlights. No moving grain or extra reflection camera.
function finish(roughness, metalness, options) {
  const m = keep(new T.MeshStandardMaterial({ roughness, metalness, ...options }));
  m.onBeforeCompile = shader => {
    shader.uniforms.panorama = skyTexture;
    shader.uniforms.daylight = reflectionLight;
    shader.uniforms.grain = { value:detail };
    const vary = 'varying vec3 surfacePoint;\n';
    shader.vertexShader = vary + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      #ifdef USE_INSTANCING
        surfacePoint = (instanceMatrix * vec4(position,1.)).xyz;
      #else
        surfacePoint = position;
      #endif`);
    shader.fragmentShader = `${vary}${skySampling}
      uniform float daylight;
      uniform sampler2D grain;
      ${shader.fragmentShader}`
      .replace('#include <roughnessmap_fragment>', `
        #include <roughnessmap_fragment>
        vec2 p = surfacePoint.xz + surfacePoint.y * vec2(.37,.89);
        float fleck = texture2D(grain,p * 1.73).b - .5;
        float brush = texture2D(grain,p * vec2(.24,5.6)).r - .5;
        float wear = mix(fleck,brush,metalness);
        diffuseColor.rgb *= 1. + .52 * wear;
        roughnessFactor = clamp(roughnessFactor + .33 * wear,.15,1.);`)
      .replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        normal = normalize(normal - vec3(dFdx(wear),dFdy(wear),0.) * .11);`)
      .replace('#include <opaque_fragment>', `
        vec3 eye = normalize(vViewPosition);
        vec3 ray = inverseTransformDirection(reflect(-eye,normal),viewMatrix);
        float rim = pow(1. - saturate(dot(eye,normal)),4.);
        float window = daylight * smoothstep(-.12,.22,ray.y);
        vec3 sky = mix(vec3(.08,.10,.13),min(skyAt(ray),vec3(2.2)),window);
        float strip = exp2(-32. * abs(reflect(-eye,normal).y - .4)) * daylight;
        vec3 spec = mix(vec3(.047),diffuseColor.rgb,metalnessFactor);
        outgoingLight += diffuseColor.rgb * vec3(.30,.295,.29)
          + (sky + 1.25 * strip) * (spec + .12 * rim) * (1. - .91 * roughnessFactor);
        #include <opaque_fragment>`);
  };
  return m;
}

const polymer = finish(.72,.04), metal = finish(.32,.74), enamel = finish(.19,.08);
const rounded = keep(new RoundedBoxGeometry(1,1,1,2,.073));
const turned = profile => keep(new T.LatheGeometry(profile.map(p => new T.Vector2(...p)), 48));
const collar = turned([[1,0],[1,.096],[.97,.158],[.91,.186],[.77,.186],[.74,.146],[.74,0]]);
const lens = turned([[.75,.1],[.75,.25],[.69,.35],[.54,.41],[.29,.45],[0,.46]]);
const torx = keep(new T.ShapeGeometry(new T.Shape(Array.from({length:12},(_,i) => {
  const a = i*PI/6, r = i%2 ? .31 : .52;
  return new T.Vector2(r*Math.cos(a),r*Math.sin(a));
}))));

function screw(parts,x,y,z,r,angle=0) {
  const b = parts.layer(metal);
  b.cyl(x,y,z,r,r*.26,0x13181e,angle+PI/2);
  b.cyl(x,y-r*.12*Math.sin(angle),z+r*.12*Math.cos(angle),r*.8,r*.17,alloy,angle+PI/2);
  parts.add(torx,x,y-r*.22*Math.sin(angle),z+r*.22*Math.cos(angle),r,r,r,0x0c0e12,angle);
}

function rim(x,y,r,lip) {
  const shape = roundedOutline(x,y,r);
  shape.holes.push(new T.Path(roundedOutline(x-lip,y-lip,r*.55).getPoints(6).reverse()));
  return new T.ExtrudeGeometry(shape, {
    depth:.009, bevelSize:.002, bevelThickness:.002, bevelSegments:2, curveSegments:6
  }).translate(0,0,-.009);
}

export function cabSurround(cab) {
  const frame = group(cab);
  frame.position.set(0,2.145,.57);
  frame.rotation.x = .17;
  const border = new Parts(frame,polymer);
  border.add(windowTrim(0,.065,.022),0,0,-.005,1,1,1,rubber);
  border.layer(metal).add(windowTrim(.013,.032,.008),0,0,.002,1,1,1,0x9da1a0);
  border.add(windowTrim(.033,.058,.012),0,0,.004,1,1,1,0x495057);
  for (const side of [-1,1]) for (const y of [-.44,.45]) {
    screw(border,side*1.26*(1-.068*y),y,.007,.01);
    screw(border,side*1.237*(1-.068*y),y,.004,.006);
  }
  border.finish();

  const b = new Parts(cab,polymer), trim = b.layer(metal);
  b.box(0,.921,.72,2.59,.834,1.17,charcoal);
  b.box(0,1.284,.71,2.53,.144,1.16,0x262e37);
  b.add(rounded,0,1.54,.507,2.4,.136,.228,0x45494e);
  trim.box(0,1.603,.614,2.375,.006,.009,0x56595b);
  b.box(0,2.83,.723,2.58,.308,.17,charcoal);
  b.box(0,2.738,1.432,2.56,.11,1.505,0x283139);
  // Both side windows land on the same continuous sill. The cap extends
  // behind the post and under the desk, even at the limits of cab pan.
  for (const k of [-1,1]) {
    const x = k*1.273;
    b.box(x,1.114,1.379,.086,.905,1.839,charcoal,.082);
    b.add(rounded,x,1.563,1.379,.105,.045,1.84,rubber,.082);
    trim.box(k*1.224,1.548,1.379,.012,.012,1.84,alloy,.082);
    b.box(x,2.656,1.451,.09,.177,1.672,charcoal);
    b.box(x,2.072,1.899,.103,1.217,.18,charcoal);
    b.box(x,2.051,.872,.078,1.156,.123,rubber);
    trim.box(k*1.231,2.051,.873,.01,1.154,.075,0x555e69);
  }
  b.rod([.192,1.427,.251],[1.054,1.686,.269],.011,rubber);
  b.rod([.768,1.573,.258],[.847,1.631,.267],.012,0x3a4148);
  b.beam([.524,1.606,.278],[1.118,1.717,.278],.017,.022,rubber);
  b.finish();
  return frame;
}

function monitors(cab,status,speed) {
  const mount = group(cab);
  mount.position.set(center,1.581,.7);
  mount.rotation.x = -.927;
  const b = new Parts(mount,polymer), frame = rim(.232,.125,.015,.012);
  b.add(rounded,0,0,-.087,monitorWidth,.26,.16,rubber);
  for (const side of [-1,1]) {
    const x = side*.236;
    b.layer(metal).add(frame,x,0,0,1,1,1,0x737a80);
    for (const k of [-1,1]) for (const t of [-1,1]) screw(b,x+k*.221,t*.115,.001,.007);
    panel(mount,side<0 ? status : speed,x,0,-.002,.44,.227).name =
      side<0 ? 'Cab train status' : 'Cab speed display';
  }
  b.finish();
}

// Trace a small, cosine-weighted hemisphere once over the stationary desk.
// Simple bounds keep the soft contact shadows independent of screen scale.
function deskOcclusion() {
  const blocks = [
    [0,-.378,2.42,.088,.057], [center,-.266,.942,.232,.13],
    [handleX,-.127,.096,.158,.086], [.645,-.276,.089,.089,.028],
    [.774,-.222,.068,.068,.049], [.922,-.228,.11,.11,.068]
  ].map(([x,z,w,d,h])=>new T.Box3(new T.Vector3(x-w/2,0,z-d/2),new T.Vector3(x+w/2,h,z+d/2)));
  const w = 256, h = 80, rays = 32, data = new Uint8Array(w*h);
  const ray = new T.Ray();
  for (let i=0; i<rays; i++) {
    const a = i*2.39996, r = Math.sqrt((i+.5)/rays);
    ray.direction.set(r*Math.cos(a),Math.sqrt(1-r*r),r*Math.sin(a));
    for (let y=0; y<h; y++) for (let x=0; x<w; x++) {
      ray.origin.set(((x+.5)/w-.5)*width,.001,(.5-(y+.5)/h)*depth);
      if (blocks.some(block=>ray.intersectsBox(block))) data[y*w+x]++;
    }
  }
  for (let i=0; i<data.length; i++) data[i]=255-200*data[i]/rays;
  const map = keep(new T.DataTexture(data,w,h,T.RedFormat));
  map.magFilter = map.minFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}

const stencils = ['HORN','BELL','SAND','WIPER','HEAD','DOORS L','DOORS R'];
const lamps = ['#20ffbc','#20ffbc','#ffb636','#ff3a2c','#20ffbc','#3ad0ff','#3ad0ff'];
const lampX = i => .5 + (mapX + (i-3)*.12)/width;
function plateFinish() {
  const map = keep(texture(2304,704,(c,w,h) => {
    c.fillStyle = '#4a4f54';
    c.fillRect(0,0,w,h);
    const rng = random(41);
    c.lineWidth = .8;
    for (let i=0; i<750; i++) {
      const x=rng()*w, y=rng()*h, a=rng()*PI, l=3+rng()*57;
      c.strokeStyle = `rgba(210,213,211,${.04+.16*rng()})`;
      c.beginPath();
      c.moveTo(x,y);
      c.lineTo(x+l*Math.cos(a),y+l*Math.sin(a));
      c.stroke();
    }
    for (const x of [w/2-317,w/2+492]) {
      c.fillStyle='#1c222a';
      c.fillRect(x,0,3,h);
      c.fillStyle='#8b9297';
      c.fillRect(x+3,0,1,h);
    }
    // Polished finger marks by the switches and along the controller slot.
    for (const [x,z] of [[handleX,-.14],[.645,-.276],[.772,-.222],[.922,-.228]]) {
      const u=(x/width+.5)*w, v=(z/depth+.5)*h;
      for (let i=0; i<42; i++) {
        const a=rng()*TAU, rad=30+rng()*67;
        c.strokeStyle=i%2 ? '#2122242a' : '#b3ada21a';
        c.lineWidth=rng()*1.6;
        c.beginPath(); c.arc(u,v,rad,a,a+.12+rng()*.52); c.stroke();
      }
    }
    c.font='bold 17px Arial';
    c.textAlign='center';
    for (const [i,text] of stencils.entries()) {
      const x=lampX(i)*w, y=(lampZ/depth+.5)*h;
      c.fillStyle='#171f2a';
      c.beginPath(); c.arc(x,y,17,0,TAU); c.fill();
      c.fillStyle='#c5cace';
      c.fillText(text,x,y+44);
    }
  }));
  const glow = keep(texture(1152,352,(c,w,h) => {
    c.fillStyle='#000';
    c.fillRect(0,0,w,h);
    for (const [i,color] of lamps.entries()) {
      c.fillStyle=color;
      c.beginPath(); c.arc(lampX(i)*w,(lampZ/depth+.5)*h,5.5,0,TAU); c.fill();
    }
    for (const [x,z,r,color] of [[.645,-.276,64,'#009759'],[.754,-.302,41,'#b86b09'],[.922,-.228,69,'#761c09']]) {
      const u=(x/width+.5)*w, v=(z/depth+.5)*h;
      const halo=c.createRadialGradient(u,v,0,u,v,r);
      halo.addColorStop(0,color);
      halo.addColorStop(1,'#00000000');
      c.fillStyle=halo;
      c.fillRect(u-r,v-r,2*r,2*r);
    }
  }));
  return finish(.56,.21,{ map,aoMap:deskOcclusion(),emissiveMap:glow,emissive:0xffffff });
}

let faceplate, diagram;
function desktop(desk,b) {
  desk.position.set(0,1.4675,.9488);
  desk.rotation.x=.23;
  const shape=roundedOutline(width/2,depth/2,.022);
  for (const {x,z,r} of Object.values(dials)) shape.holes.push(new T.Path().absarc(x,-z,r,0,TAU,true));
  const slot=roundedOutline(.074,.189,.019).getPoints(5);
  shape.holes.push(new T.Path(slot.map(p=>p.add(new T.Vector2(handleX,.112))).reverse()));
  const plate=new T.ExtrudeGeometry(shape,{depth:.016,curveSegments:24,bevelEnabled:false});
  const { position,uv }=plate.attributes;
  for (let i=0; i<uv.count; i++) uv.setXY(i,.5+position.getX(i)/width,.5+position.getY(i)/depth);
  faceplate ??= plateFinish();
  const surface=new T.Mesh(plate.translate(0,0,-.016).rotateX(-PI/2),faceplate);
  surface.name='Cab desk';
  surface.receiveShadow=true;
  desk.add(surface);
  b.add(rounded,0,-.056,0,width+.022,.078,depth+.015,rubber);
  b.add(rounded,0,-.035,.39,width,.068,.052,charcoal);
  if (!diagram) {
    const map=keep(linkServiceMap());
    diagram=keep(new T.MeshPhongMaterial({
      map, color:0x969da1, specular:0x2c343a, shininess:64,
      emissiveMap:map, emissive:0xffffff, emissiveIntensity:.59
    }));
  }
  b.add(rounded,mapX,.001,mapZ,mapWidth,.005,.274,rubber);
  panel(desk,diagram,mapX,.004,mapZ,.84,.255,0,-PI/2).name='Link service map';
  for (const x of [-1.16,-.448,.555,1.16]) for (const z of [-.312,.326])
    screw(b,x,.001,z,.011,-PI/2);
}

const dialRim = turned([[1,-.025],[.98,0],[.935,0],[.905,-.032],[.9,-.14]]);
const dialAngle = fraction => PI*(.827+1.346*fraction);
const needle = keep(new T.ShapeGeometry(new T.Shape([
  new T.Vector2(-.15,-.029),new T.Vector2(0,-.042),new T.Vector2(.91,0),
  new T.Vector2(0,.042),new T.Vector2(-.15,.029)
])));
const glassFace = keep(new T.CircleGeometry(1,64));
const orange = keep(new T.MeshBasicMaterial({color:0xff9937}));
const scales = new Map();
function dialFace(max) {
  const map=keep(texture(320,320,c => {
    const glass=c.createRadialGradient(128,170,22,160,160,156);
    glass.addColorStop(0,'#1a262e');
    glass.addColorStop(.87,'#0e1720');
    glass.addColorStop(1,'#010509');
    c.fillStyle=glass;
    c.fillRect(0,0,320,320);
    c.translate(160,160);
    c.textAlign='center';
    c.textBaseline='middle';
    c.fillStyle=c.strokeStyle='#edf6ff';
    c.font='bold 24px Arial';
    for (let i=0; i<=50; i++) {
      const v=i*max/50, a=dialAngle(i/50), dx=Math.cos(a), dy=Math.sin(a);
      const length=i%10===0 ? 19 : i%5===0 ? 13 : 8;
      c.lineWidth=i%10 ? 2 : 4;
      c.beginPath();
      c.moveTo(149*dx,149*dy);
      c.lineTo((149-length)*dx,(149-length)*dy);
      c.stroke();
      if (i%10===0) c.fillText(String(v),102*dx,102*dy);
    }
  }));
  return keep(new T.MeshBasicMaterial({map}));
}

function gauge(desk,b,label,{ x,z,r,max,value=0 }) {
  b.layer(metal).add(dialRim,x,0,z,r,r,r,alloy);
  if (!scales.has(max)) scales.set(max,dialFace(max));
  const face=new T.Mesh(glassFace,scales.get(max));
  face.name=`${label} gauge`;
  face.position.set(x,-.004,z);
  face.scale.set(r*.91,r*.91,1);
  face.rotation.x=-PI/2;
  desk.add(face);
  const hand=new T.Mesh(needle,orange);
  hand.position.z=.001;
  hand.rotation.z=-dialAngle(value/max);
  face.add(hand);
  b.layer(metal).cyl(x,-.002,z,.005,.003,bright);
  return hand;
}

const rimGrip = turned([[0,-.059],[.029,-.059],[.035,-.055],[.038,-.048],
  [.039,-.042],[.037,.04],[.038,.047],[.035,.053],[.029,.055],[0,.055]]);
const gaiter = turned([[.07,0],[.069,.012],[.062,.017],[.059,.017],[.053,.023],[.043,.025],[.036,.037],[.029,.048]]);
let grip;
function controller(desk,b) {
  const steel=b.layer(metal);
  steel.add(rim(slotHalf,.2,.021,.011),handleX,.002,-.112,1,1,1,alloy,-PI/2);
  for (const k of [-1,1]) for (const t of [-1,1])
    screw(b,handleX+.078*k,.004,-.112+.187*t,.005,-PI/2);
  b.add(gaiter,handleX,-.009,-.108,1,1,2.64,rubber);
  for (let i=0; i<5; i++)
    b.add(collar,handleX,.001+i*.007,-.108,.069-i*.007,.033,.181-i*.021,0x24272a);
  for (const k of [-1,1]) {
    steel.cyl(handleX+k*.043,.031,-.137,.039,.021,alloy,0,0,PI/2);
    b.cyl(handleX+k*.055,.031,-.137,.022,.009,rubber,0,0,PI/2);
  }
  const arm=group(desk);
  arm.name='Master controller';
  arm.position.set(handleX,.031,-.137);
  const stem=new Parts(arm,metal);
  stem.add(rounded,.025,.096,0,.04,.2,.033,bright,0,0,-.258);
  stem.add(rounded,.025,.096,.017,.031,.149,.003,alloy,0,0,-.258);
  stem.cyl(0,0,0,.014,.129,bright,0,0,PI/2);
  grip ??= finish(.62,.03,{ map:keep(texture(384,192,(c,w,h) => {
    c.fillStyle='#ea4233';
    c.fillRect(0,0,w,h);
    for (const k of [-1,1]) for (let i=-h; i<=w+h; i+=9) {
      c.strokeStyle='#a02e26';
      c.lineWidth=1.2;
      c.beginPath(); c.moveTo(i,0); c.lineTo(i+k*h,h); c.stroke();
    }
  })) });
  stem.layer(grip).add(rimGrip,.049,.185,0,1,1,1,0xffffff,0,0,-PI/2);
  for (const k of [-1,1]) {
    stem.add(collar,.049+k*.054,.185,0,.034,.03,.034,alloy,0,0,-k*PI/2);
    stem.add(lens,.049+k*.056,.185,0,.034,.01,.034,bright,0,0,-k*PI/2);
    stem.layer(polymer).cyl(.049+k*.061,.185,0,.009,.003,rubber,0,0,PI/2);
  }
  stem.finish();
  return arm;
}

const stopButton = turned([[.028,.016],[.03,.036],[.051,.041],[.055,.046],[.055,.066],
  [.052,.072],[.046,.074],[.029,.073],[.013,.071],[.011,.069],[0,.069]]);
const green = finish(.19,.02,{emissive:0x00ab73});
const amber = finish(.2,.06,{emissive:0xff9704});
function switches(b) {
  const steel=b.layer(metal);
  for (const [x,z,r,led] of [[.645,-.276,.046,green],[.754,-.302,.025,amber]]) {
    b.add(collar,x,0,z,r,r*1.7,r,rubber);
    steel.add(collar,x,.008,z,.91*r,r,.91*r,0x343d3f);
    b.layer(led).add(lens,x,.008,z,.76*r,r,.76*r,led===green ? 0x04534a : 0xa54602);
    b.layer(unlit).ball(x,.008+r*.457,z,r*.205,r*.063,r*.205,new T.Color(0xfffbea).multiplyScalar(3));
  }
  const x=.772, z=-.222;
  b.add(collar,x,0,z,.043,.049,.043,rubber);
  b.cyl(x,.022,z,.033,.033,rubber);
  for (let i=0; i<32; i++) {
    const a=TAU*i/32;
    b.box(x+.032*Math.sin(a),.026,z+.032*Math.cos(a),.003,.028,.004,0x545962,0,a);
  }
  steel.add(lens,x,.035,z,.044,.034,.044,0xe5e7e4);
  b.box(x,.051,z,.004,.002,.051,rubber,0,-.42);
  steel.add(collar,.922,.001,-.228,.061,.078,.061,0x51555b);
  b.cyl(.922,.018,-.228,.048,.015,rubber);
  b.layer(enamel).add(stopButton,.922,0,-.228,.9,1,.9,0xdf251e);
}

export function cabConsole(cab,status,speed) {
  monitors(cab,status,speed);
  const desk=group(cab), b=new Parts(desk,polymer);
  desktop(desk,b);
  const hands={};
  for (const [label,dial] of Object.entries(dials)) hands[label]=gauge(desk,b,label,dial);
  const released=hands.BRAKE.rotation.z;
  const lever=controller(desk,b);
  switches(b);
  b.finish();
  return drive => {
    lever.rotation.x=-.045-.19*drive.powerLevel+.16*drive.brakeLevel;
    hands.BRAKE.rotation.z=mix(released,-dialAngle(1),drive.brakeLevel);
    hands.POWER.rotation.z=-dialAngle(drive.powerLevel);
    hands.SPEED.rotation.z=-dialAngle(drive.mph/dials.SPEED.max);
  };
}
