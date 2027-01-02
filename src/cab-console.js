import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PI, Parts, group, keep, mix, panel, roundedOutline, texture } from './gfx.js';
import { cabSideWindow, windowTrim } from './carbody.js';
import { aluminum, cabFinish, contactMap, diffuser, fiberglass, powder, vinyl } from './cab-finishes.js';
import { outdoorTime } from './daylight.js';
import { linkServiceMap } from './signs.js';

const rubber = 0x171b21, charcoal = 0x353c45, alloy = 0x909ba5, bright = 0xc4cdd2;
const lining = 0xb5bbc5, bezel = 0x101318, graphite = 0x54585e;
const polymer = keep(cabFinish(.72,.04));
const rounded = keep(new RoundedBoxGeometry(1,1,1,2,.073));
const padded = keep(new RoundedBoxGeometry(1,1,1,3,.21));
const turned = profile => keep(new T.LatheGeometry(profile.map(p => new T.Vector2(...p)), 48));
const collar = turned([[1,0],[1,.096],[.97,.158],[.91,.186],[.77,.186],[.74,.146],[.74,0]]);
const lens = turned([[.75,.1],[.75,.25],[.69,.35],[.54,.41],[.29,.45],[0,.46]]);
const torx = keep(new T.ShapeGeometry(new T.Shape(Array.from({length:12},(_,i) => {
  const a = i*PI/6, r = i%2 ? .31 : .52;
  return new T.Vector2(r*Math.cos(a),r*Math.sin(a));
}))));

function screw(parts,x,y,z,r,angle=0) {
  const b = parts.layer(aluminum);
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

function wiper(b) {
  const arm = b.layer(powder);
  // A pair of parallel links pins the blade carrier to the scuttle.
  for (const k of [-1,1]) {
    const x = .716+k*.024, y = -.133-k*.022;
    arm.beam([x-.725,y-.72,-.101],[x,y,-.087],k<0 ? .016 : .009,.014,bezel);
    arm.beam([x-.691,y-.686,-.099],[x-.36,y-.357,-.086],.023,.011,rubber);
    arm.beam([x-.347,y-.343,-.092],[x-.043,y-.043,-.083],.004,.006,0x4b5056);
    arm.cyl(x,y,-.074,.014,.019,bezel,PI/2);
    arm.cyl(x,y,-.064,.007,.004,alloy,PI/2);
    const joint = -.133+k*.19, end = -.133+k*.36;
    arm.beam([.737,-.133,-.11],[.769,joint,-.079],.013,.012,rubber);
    arm.beam([.756,joint,-.087],[.772,end,-.066],.009,.009,bezel);
    for (const z of [joint,end]) arm.add(rounded,.769,z,-.067,.03,.017,.022,bezel);
  }
  arm.beam([.683,-.103,-.086],[.765,-.174,-.086],.031,.02,bezel);
  arm.box(.766,-.21,-.069,.012,.932,.019,bezel);
  arm.box(.777,-.21,-.06,.006,.932,.009,0x363a3d);
  b.box(.772,-.21,-.05,.009,.928,.008,0x07090b);
}

function sideWindows(b) {
  const wall = new T.Shape().moveTo(.25,1.418).lineTo(.25,1.686).lineTo(.921,2.775)
    .lineTo(2.011,2.775).lineTo(2.011,1.418).closePath();
  wall.holes.push(cabSideWindow(.066));
  const surround = new T.ExtrudeGeometry(wall, {
    depth:.066, bevelSize:.037, bevelThickness:.033, bevelSegments:6
  }).translate(0,0,-.033);
  const gasket = new T.Shape(cabSideWindow(.045).getPoints(12).reverse());
  gasket.holes.push(cabSideWindow());
  const seal = new T.ExtrudeGeometry(gasket, {
    depth:.054, bevelSize:.004, bevelThickness:.004, bevelSegments:2
  }).translate(0,0,-.027);
  for (const k of [-1,1]) {
    b.add(surround,k*1.252,0,0,1,1,1,lining,0,-PI/2);
    b.add(seal,k*1.244,0,0,1,1,1,bezel,0,-PI/2);
    b.add(padded,k*1.141,2.191,.604,.218,1.395,.162,0x90969f,.555);
    b.box(k*1.243,.974,1.363,.132,.909,1.302,0xcdd0d3);
    b.add(rounded,k*1.192,1.488,1.408,.15,.144,1.223,0xdadbdc);
    b.box(k*1.173,1.412,1.408,.011,.01,1.145,0x555960);
    b.transform = new T.Matrix4().makeRotationY(-k*PI/2).setPosition(k*1.175,1.345,1.346);
    for (const x of [-.28,.55]) screw(b,x,.04,.003,.011);
    b.transform = null;
    b.box(k*1.163,1.596,1.278,.044,.096,.037,rubber);
    b.add(rounded,k*1.152,1.626,1.278,.076,.034,.192,bezel);
  }
}

function rearView(cab,side,mount) {
  const label = side < 0 ? 'Left' : 'Right';
  const target = new T.WebGLRenderTarget(336,512,{
    colorSpace:T.SRGBColorSpace, generateMipmaps:true, minFilter:T.LinearMipmapLinearFilter, anisotropy:4
  });
  const camera = new T.PerspectiveCamera(58,target.width/target.height,.1,76);
  const haze = new T.Fog(0,28,camera.far);
  camera.name = `${label} rear camera`;
  camera.position.set(side*1.74,2.59,2.02);
  camera.rotation.set(-.214,PI+side*.103,0,'YXZ');
  cab.add(camera);

  // Mirror the picture so the train is on the inboard edge of each monitor.
  const map = target.texture;
  map.repeat.x = -1;
  map.offset.x = 1;
  const glass = cabFinish(.17,.03,{map,defines:{CAB_GLASS:1}});
  const screen = panel(cab,glass,0,0,.016,.171,.261);
  screen.name = `${label} mirror`;
  screen.applyMatrix4(mount);
  screen.layers.set(1); // Rear cameras only see layer zero, never their own feeds.

  // Only refresh visible monitors. Stagger the two feeds on the simulation
  // clock and reuse the main pass's transforms and shadow map.
  let last;
  screen.onBeforeRender = (renderer,scene) => {
    const frame = Math.floor(outdoorTime.value*18 + (side>0 ? .5 : 0));
    if (frame===last) return;
    const previous = renderer.getRenderTarget(), shadows = renderer.shadowMap.autoUpdate;
    const matrices = scene.matrixWorldAutoUpdate, fog = scene.fog;
    try {
      renderer.shadowMap.autoUpdate = false;
      scene.matrixWorldAutoUpdate = false;
      haze.color.copy(scene.background);
      scene.fog = haze;
      renderer.setRenderTarget(target);
      renderer.render(scene,camera);
      last = frame;
    } finally {
      renderer.setRenderTarget(previous);
      renderer.shadowMap.autoUpdate = shadows;
      scene.matrixWorldAutoUpdate = matrices;
      scene.fog = fog;
    }
  };
}

export function cabSurround(cab) {
  const frame = group(cab);
  frame.position.set(0,2.218,.588);
  frame.rotation.x = .555;
  const border = new Parts(frame,polymer);
  border.add(windowTrim(0,.052,.021),0,0,-.005,1,1,1,bezel);
  border.layer(aluminum).add(windowTrim(.023,.037,.012),0,0,.002,1,1,1,alloy);
  border.add(windowTrim(.036,.217,.048),0,0,.01,1,1,1,lining);
  wiper(border);
  border.finish();

  const b = new Parts(cab,polymer);
  b.box(0,2.811,1.497,2.57,.104,1.115,0x858d97);
  sideWindows(b);
  const surround = rim(.103,.157,.013,.02);
  for (const k of [-1,1]) {
    b.add(rounded,k*1.071,1.881,.455,.067,.137,.073,charcoal,.555);
    b.rod([k*1.071,1.881,.455],[k*.886,1.93,.747],.024,rubber);
    b.cyl(k*.902,1.93,.747,.044,.053,bezel,PI/2);
    b.transform = new T.Matrix4().makeRotationFromEuler(new T.Euler(-.04,-k*.39,-k*.094,'YXZ'))
      .setPosition(k*.892,1.929,.776);
    b.add(rounded,0,0,-.019,.214,.323,.04,0x34383e);
    b.add(rounded,0,0,.006,.209,.318,.016,0x090b0d);
    b.layer(powder).add(surround,0,0,.022,1,1,1,bezel);
    rearView(cab,k,b.transform);
    for (const y of [-.143,.143]) screw(b,k*.092,y,.024,.0035);
    b.transform = null;
  }
  b.finish();
  return frame;
}

let diagram;
function serviceMap(cab,b) {
  if (!diagram) {
    const map=keep(linkServiceMap());
    diagram=keep(new T.MeshPhongMaterial({
      map, color:0x969da1, specular:0x2c343a, shininess:64,
      emissiveMap:map, emissive:0xffffff, emissiveIntensity:.59
    }));
  }
  b.add(rounded,1.183,1.259,1.618,.02,.197,.645,charcoal);
  panel(cab,diagram,1.171,1.259,1.618,.619,.174,-PI/2).name='Link service map';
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

function gauge({mount,shade},b,label,x,y,r,max,value=0) {
  shade(x,y,2*r,2*r,r);
  b.cyl(x,y,.007,r,.013,bezel,PI/2);
  b.layer(aluminum).add(dialRim,x,y,.017,r,r,r,alloy,PI/2);
  if (!scales.has(max)) scales.set(max,dialFace(max));
  const face=new T.Mesh(glassFace,scales.get(max));
  face.name=`${label} gauge`;
  face.position.set(x,y,.014);
  face.scale.set(r*.91,r*.91,1);
  mount.add(face);
  const hand=new T.Mesh(needle,orange);
  hand.position.z=.001;
  hand.rotation.z=-dialAngle(value/max);
  face.add(hand);
  b.layer(aluminum).cyl(x,y,.016,.004,.003,bright,PI/2);
  return hand;
}

const rimGrip = turned([[0,-.059],[.029,-.059],[.035,-.055],[.038,-.048],
  [.039,-.042],[.037,.04],[.038,.047],[.035,.053],[.029,.055],[0,.055]]);
const gaiter = turned([[.07,-.032],[.07,-.005],[.066,0],[.054,.002],[.06,.008],[.059,.011],
  [.047,.013],[.052,.019],[.051,.022],[.039,.024],[.044,.03],[.043,.033],[.032,.035],[.029,.047]]);
const throttleX = -.673, throttleZ = 1.081, throttleScale = .734;
let grip;
function controller(desk,b) {
  const base=group(desk);
  base.position.set(throttleX,1.522,throttleZ);
  base.scale.setScalar(throttleScale);
  base.updateMatrix();
  b.transform=base.matrix;
  const steel=b.layer(aluminum);
  b.add(rounded,0,-.042,0,.178,.014,.411,0x06090d);
  b.add(rim(.091,.208,.024,.018),0,-.003,0,1,1,1,bezel,-PI/2);
  steel.add(rim(.084,.2,.021,.011),0,.003,0,1,1,1,alloy,-PI/2);
  for (const k of [-1,1]) for (const t of [-1,1])
    screw(b,.078*k,.006,.187*t,.005,-PI/2);
  b.layer(vinyl).add(gaiter,0,-.009,0,1,1,2.64,0x222426);
  for (const k of [-1,1]) {
    steel.add(collar,k*.042,.031,0,.036,.068,.036,bright,0,0,-k*PI/2);
    b.cyl(k*.049,.031,0,.027,.014,rubber,0,0,PI/2);
    steel.cyl(k*.061,.031,0,.016,.006,alloy,0,0,PI/2);
    b.add(torx,k*.0642,.031,0,.016,.016,.016,bezel,0,k*PI/2);
  }
  b.transform=null;
  const arm=group(base);
  arm.name='Master controller';
  arm.position.y=.031;
  const stem=new Parts(arm,aluminum);
  stem.add(rounded,.025,.096,0,.042,.2,.034,0x9ca5ab,0,0,-.258);
  stem.add(rounded,.025,.096,.017,.029,.134,.004,0x47525c,0,0,-.258);
  stem.add(rounded,.025,.096,.019,.018,.122,.002,0x76818a,0,0,-.258);
  stem.cyl(0,0,0,.014,.129,bright,0,0,PI/2);
  grip ??= keep(cabFinish(.59,.02,{
    normalMap:vinyl.normalMap, normalScale:vinyl.normalScale,
    map:keep(texture(384,192,(c,w,h) => {
      c.fillStyle='#f13427';
      c.fillRect(0,0,w,h);
      for (const k of [-1,1]) for (let i=-h; i<=w+h; i+=9) {
        c.strokeStyle='#9c231b';
        c.lineWidth=1.8;
        c.beginPath(); c.moveTo(i,0); c.lineTo(i+k*h,h); c.stroke();
      }
      for (const y of [21,29,h-24,h-32]) {
        c.fillStyle='#791a15';
        c.fillRect(0,y,w,3);
      }
    }))
  }));
  const handle=new T.Mesh(rimGrip,grip);
  handle.name='Throttle grip';
  handle.position.set(.049,.185,0);
  handle.rotation.z=-PI/2;
  arm.add(handle);
  for (const k of [-1,1]) {
    stem.add(collar,.049+k*.054,.185,0,.034,.033,.034,0x42484e,0,0,-k*PI/2);
    stem.add(lens,.049+k*.056,.185,0,.034,.01,.034,alloy,0,0,-k*PI/2);
    stem.layer(vinyl).cyl(.049+k*.062,.185,0,.011,.004,rubber,0,0,PI/2);
    stem.cyl(.049+k*.065,.185,0,.006,.003,bright,0,0,PI/2);
  }
  stem.finish();
  return arm;
}

const stopButton = turned([[.028,.016],[.03,.036],[.051,.041],[.055,.046],[.055,.066],
  [.052,.072],[.046,.074],[.029,.073],[.013,.071],[.011,.069],[0,.069]]);
const red = new T.Color(0xff1721).multiplyScalar(2.2);
const green = new T.Color(0x38ff70).multiplyScalar(2.1);
const amber = new T.Color(0xff9c12).multiplyScalar(1.8);
const yellow = new T.Color(0xffda2a).multiplyScalar(1.7);
const blue = new T.Color(0x259eff).multiplyScalar(2);
const white = 0xe4e7dc, gray = 0x505962;
const keyRim = keep(rim(.02,.02,.004,.005));
const key = keep(new RoundedBoxGeometry(.027,.027,.011,3,.003));

function pushButton(b,x,y,color) {
  const light = color.isColor;
  const tint = new T.Color(0x363b41);
  if (light) tint.lerp(color,.027);
  b.add(rounded,x,y,.012,.043,.043,.009,0x08090b);
  b.layer(powder).add(keyRim,x,y,.024,1,1,1,tint);
  b.layer(light ? diffuser : polymer).add(key,x,y,.018,1,1,1,color);
}

// Cut flutes into the skirt, leaving the end cap and pointer smooth.
function knurledGrip() {
  const rows = [[.017,0],[.018,.003],[.018,.006],[.017,.023],[.015,.026],[.013,.027],[0,.027]];
  const shape = new T.LatheGeometry(rows.map(p=>new T.Vector2(...p)),64);
  const p = shape.attributes.position;
  for (let i=1; i<64; i+=2) for (const j of [2,3]) {
    const vertex = i*rows.length+j;
    p.setX(vertex,p.getX(vertex)*.89);
    p.setZ(vertex,p.getZ(vertex)*.89);
  }
  shape.computeVertexNormals();
  return keep(shape);
}

const knob = knurledGrip();
function rotary(b,x,y,angle) {
  b.layer(aluminum).add(collar,x,y,.01,.022,.029,.022,alloy,PI/2);
  b.layer(vinyl).add(knob,x,y,.014,1,1,1,0x24272b,PI/2);
  b.add(rounded,x-.004*Math.sin(angle),y+.004*Math.cos(angle),.042,.003,.021,.002,white,0,0,angle);
  b.cyl(x,y,.041,.0034,.003,bright,PI/2);
}

function switches({mount,shade},b,x,y,cols,controls) {
  const rows=Math.ceil(controls.length/cols), w=cols*.062, h=rows*.064;
  const plate=contactMap(w,h);
  shade(x,y,w,h,.006);
  b.add(rounded,x,y,.005,w+.006,h+.006,.009,bezel);
  const map=texture(cols*128,rows*132,(c,width,height)=>{
    c.fillStyle='#212428';
    c.fillRect(0,0,width,height);
    c.strokeStyle='#626870';
    c.lineWidth=2;
    c.strokeRect(3,3,width-6,height-6);
    c.textAlign='center';
    c.font='bold 17px Arial';
    c.fillStyle='#e2e4e6';
    for (const [i,[label,color]] of controls.entries()) {
      const u=i%cols*128+64, v=Math.floor(i/cols)*132+79;
      c.fillText(label,u,v-55,106);
      if (!color) for (let j=-4;j<=4;j++) {
        const a=j*.56;
        c.fillRect(u+49*Math.sin(a)-2,v-49*Math.cos(a)-2,4,5);
      }
    }
  });
  panel(mount,cabFinish(.74,.21,{map,aoMap:plate.map,emissiveMap:map,emissive:0x848484}),x,y,.01,w,h);
  for (const [i,[,color]] of controls.entries()) {
    const u=x-w/2+(i%cols+.5)*.062, v=y+h/2-(Math.floor(i/cols)+.6)*.064;
    if (color) {
      plate.shade(u-x,v-y,.043,.043,.005,color.isColor ? color : null);
      pushButton(b,u,v,color);
    } else {
      plate.shade(u-x,v-y,.044,.044,.022);
      rotary(b,u,v,.56*((i+cols)%5-2));
    }
  }
  for (const k of [-1,1]) for (const t of [-1,1])
    screw(b,x+k*(w/2-.005),y+t*(h/2-.005),.011,.003);
}

function effortMeter({mount,shade},b) {
  shade(.257,0,.094,.2,.005);
  b.add(rounded,.257,0,.006,.096,.206,.011,bezel);
  const map=texture(172,392,(c,w,h)=>{
    c.fillStyle='#0b0e11';
    c.fillRect(0,0,w,h);
    c.strokeStyle=c.fillStyle='#ced1cd';
    c.lineWidth=2;
    c.strokeRect(3,3,w-6,h-6);
    c.textAlign='center';
    c.font='bold 16px Arial';
    c.fillText('BRAKE',44,25);
    c.fillText('POWER',128,25);
    for (let i=0; i<=20; i++) {
      const length=i%5 ? 8 : 16;
      c.fillRect(17,354-i*15,length,3);
      c.fillRect(155-length,354-i*15,length,3);
    }
  });
  panel(mount,new T.MeshBasicMaterial({map}),.257,0,.012,.086,.196).name='Cab effort meter';
  const c=map.image.getContext('2d');
  let last;
  return drive => {
    const level=Math.round(20*(drive.powerLevel-drive.brakeLevel));
    if (level===last) return;
    last=level;
    c.fillStyle='#0b0e11';
    c.fillRect(36,42,100,322);
    for (const side of [-1,1]) {
      const x=71+side*24;
      for (let i=0; i<20; i++) {
        const on = level*side>i;
        c.fillStyle=on ? side>0 ? '#58ff8e' : '#ff3223' : '#273138';
        c.shadowColor=c.fillStyle;
        c.shadowBlur=on ? 10 : 0;
        c.fillRect(x,342-i*15,30,11);
      }
      c.shadowBlur=0;
    }
    c.fillStyle='#edf6ff';
    c.fillRect(41,356,90,3);
    map.needsUpdate=true;
  };
}

// Use the same local axes for the batched hardware and the live faces.
function fascia(desk,b,x,z,yaw,tilt,width,offset=0) {
  const mount=group(desk);
  mount.position.set(x,1.647,z);
  mount.rotation.set(-tilt,yaw,0,'YXZ');
  mount.updateMatrix();
  b.transform=mount.matrix;
  const {map,shade}=contactMap(width,.239,offset);
  b.add(new RoundedBoxGeometry(width+.038,.272,.155,3,.024),offset,0,-.088,1,1,1,0x454951);
  b.add(rounded,offset,0,-.008,width+.013,.252,.014,0x090c10);
  b.layer(cabFinish(.73,.18,{aoMap:map})).add(new RoundedBoxGeometry(width,.239,.016,3,.006),
    offset,0,-.005,1,1,1,0x35383f);
  for (const k of [-1,1]) for (const t of [-1,1]) {
    const u=offset+k*(width/2-.011), v=t*.108;
    shade(u,v,.012,.012,.006);
    screw(b,u,v,.004,.0055);
  }
  return {mount,shade};
}

function display({mount,shade},b,material,name,w,h) {
  shade(0,0,w+.048,h+.046,.014);
  b.add(rounded,0,0,.009,w+.048,h+.046,.025,0x080a0e);
  const frame=rim(w/2+.018,h/2+.017,.012,.018);
  const {position,uv}=frame.attributes;
  for (let i=0; i<uv.count; i++)
    uv.setXY(i,.5+position.getX(i)/w,.5+position.getY(i)/h);
  // The real LCD mip chain lights the bevel, including amber and overspeed states.
  const rimMaterial=cabFinish(.26,.28,{map:material.map,color:0x24282f,defines:{CAB_BEZEL:1}});
  const lip=new T.Mesh(frame,rimMaterial);
  lip.position.z=.032;
  mount.add(lip);
  for (const k of [-1,1]) for (const t of [-1,1])
    screw(b,k*(w/2+.009),t*(h/2+.008),.035,.004);
  panel(mount,material,0,0,.023,w,h).name=name;
}

function instruments(desk,b,status,speed) {
  const main=fascia(desk,b,0,.667,0,.26,.917,-.145);
  display(main,b,speed,'Cab speed display',.249,.179);
  const mph=gauge(main,b,'SPEED',-.488,-.004,.062,60);
  switches(main,b,-.314,.007,2,[
    ['CAB',white],['ATS',gray],['RADIO'],['CANCEL',red],['RESET',gray],['TEST',gray]
  ]);
  switches(main,b,-.186,-.019,1,[['RUN',0x14412b],['STOP',red]]);
  switches(main,b,.221,-.029,2,[['START',green],['BELL'],['RESET',gray],['SAND',amber]]);
  main.shade(.19,.077,.051,.051,.025,red);
  b.cyl(.19,.077,.011,.024,.017,rubber,PI/2);
  b.layer(aluminum).add(collar,.19,.077,.012,.026,.035,.026,alloy,PI/2);
  b.layer(diffuser).add(stopButton,.19,.077,.017,.36,.38,.36,red,PI/2);
  b.cyl(.252,.076,.012,.015,.019,0x090b10,PI/2);

  const left=fascia(desk,b,-.765,.95,1.047,.54,.654);
  switches(left,b,-.127,0,4,[
    ['HORN',white],['BELL',green],['LIGHTS'],['DIMMER'],
    ['SAND',yellow],['FAN'],['HEAT'],['WASH',blue],
    ['DOORS L',white],['DOORS R',white],['WIPER'],['DEFROST',red]
  ]);
  const brake=gauge(left,b,'BRAKE',.151,.045,.052,100,29);
  const power=gauge(left,b,'POWER',.151,-.068,.052,100);
  const effort=effortMeter(left,b);

  const right=fascia(desk,b,.471,.798,-.699,.43,.406);
  display(right,b,status,'Cab train status',.337,.181);
  const wing=fascia(desk,b,.748,1.126,-1.048,.54,.454);
  gauge(wing,b,'BATT',-.127,.052,.043,40,28);
  gauge(wing,b,'LINE',-.127,-.052,.043,1,.75);
  switches(wing,b,.074,0,4,[
    ['PA'],['VOL'],['CH 1',amber],['CH 2',gray],
    ['CALL',amber],['TALK',white],['INT',gray],['EXT',amber],
    ['AUX'],['VENT'],['DOOR',amber],['TEST',amber]
  ]);
  b.transform=null;
  return { mph, brake, power, effort };
}

function slab(b,outline,y,h,color,slot=false) {
  const corners=outline.map(([x,z])=>new T.Vector2(x,-z));
  const shape=new T.Shape(), count=corners.length;
  for (const [i,p] of corners.entries()) {
    const inset=q=>p.clone().lerp(q,Math.min(.42,.034/p.distanceTo(q)));
    const a=inset(corners[(i+count-1)%count]), c=inset(corners[(i+1)%count]);
    if (i) shape.lineTo(a.x,a.y);
    else shape.moveTo(a.x,a.y);
    shape.quadraticCurveTo(p.x,p.y,c.x,c.y);
  }
  shape.closePath();
  if (slot) {
    const cut=roundedOutline(.081,.194,.02).getPoints(6).reverse();
    const center=new T.Vector2(throttleX,-throttleZ);
    for (const p of cut) p.multiplyScalar(throttleScale).add(center);
    shape.holes.push(new T.Path(cut));
  }
  const g=new T.ExtrudeGeometry(shape,{
    depth:h-.014, bevelSize:.007, bevelThickness:.007, bevelSegments:5, curveSegments:5
  });
  const box=new T.Box2().setFromPoints(corners), size=box.getSize(new T.Vector2()), mid=box.getCenter(new T.Vector2());
  const {map,shade}=contactMap(size.x,size.y,mid.x);
  const {position,uv}=g.attributes;
  for (let i=0; i<uv.count; i++)
    uv.setXY(i,(position.getX(i)-box.min.x)/size.x,(position.getY(i)-box.min.y)/size.y);
  const finish=cabFinish(.81,.02,{normalMap:fiberglass.normalMap,normalScale:fiberglass.normalScale,aoMap:map});
  b.layer(finish).add(g,0,y-h+.007,0,1,1,1,color,-PI/2);
  return (x,z,w,d,r)=>shade(x,-z-mid.y,w,d,r);
}

function desktop(b) {
  const top=b.layer(fiberglass);
  b.box(0,1.083,.415,2.334,1.085,.491,0x2d333d);
  top.add(rounded,0,1.679,.458,2.349,.082,.36,graphite,-.22);
  top.add(rounded,-.143,1.752,.577,.947,.041,.157,graphite);
  b.add(rounded,-.143,1.737,.585,.952,.011,.16,bezel);
  top.add(new RoundedBoxGeometry(.71,.021,.075,3,.009),0,1.773,.652,1,1,1,0x2a2e32);
  for (const k of [-1,1]) {
    for (let j=0; j<4; j++)
      b.add(rounded,k*.172,1.784,.633+j*.01,.303,.003,.005,0x12171d);
    screw(b,k*.34,1.785,.65,.005,-PI/2);
  }
  const left=slab(b,[[-1.19,.573],[-.58,.573],[-.58,.649],[-.639,.649],
    [-.967,1.224],[-1.072,1.224],[-1.19,.912]],1.771,.034,graphite);
  const right=slab(b,[[1.19,.573],[.316,.573],[.316,.649],[.661,.913],
    [.896,1.314],[1.052,1.314],[1.19,.912]],1.771,.034,graphite);
  for (const k of [-1,1]) {
    const shade=k<0 ? left : right;
    shade(k*.892,.776,.223,.066,.029);
    shade(k*1.15,.689,.124,.237,.046);
    for (const z of [.649,1.074]) {
      shade(k*1.014,z,.016,.016,.008);
      screw(b,k*1.014,1.772,z,.007,-PI/2);
    }
    b.box(k*.931,1.09,.841,.422,.792,.801,0x454b51);
    b.add(rounded,k*.936,1.08,1.262,.404,.787,.056,lining);
    b.add(rounded,k*.934,1.315,1.29,.297,.159,.008,bezel);
    for (let j=0;j<13;j++) b.box(k*.934,1.38-j*.011,1.292,.276,.005,.007,0x31373c);
  }
  const deck=slab(b,[[-1.116,.545],[-.32,.545],[-.32,1.097],[-.51,1.097],
    [-.604,1.268],[-.745,1.301],[-1.076,1.301]],1.518,.065,charcoal,true);
  deck(throttleX,throttleZ,.136,.306,.019);
  deck(-.402,.92,.116,.275,.01);
  b.add(rounded,-.525,1.125,.833,.409,.703,.513,0x858c93);
  slab(b,[[.51,.597],[1.102,.597],[1.102,1.304],[.835,1.426],[.562,.992]],1.522,.065,charcoal);

  // Reverser gate alongside the combined power/brake handle.
  b.add(rounded,-.402,1.524,.92,.114,.018,.274,bezel);
  b.box(-.416,1.534,.92,.016,.003,.234,0x070909);
  for (let i=0;i<7;i++) b.box(-.367,1.535,.841+i*.028,i%3 ? .008 : .021,.002,.004,bright);
  b.add(rounded,-.416,1.571,.962,.021,.095,.045,bezel,.17);
  b.layer(aluminum).cyl(-.416,1.607,.973,.014,.026,alloy,0,0,PI/2);
  for (const x of [-.445,-.36]) for (const z of [.806,1.035]) screw(b,x,1.534,z,.005,-PI/2);
}

function microphone(b) {
  const steel=b.layer(aluminum);
  const neck=new T.CubicBezierCurve3(new T.Vector3(-.51,1.739,.69),new T.Vector3(-.466,1.842,.878),
    new T.Vector3(-.246,1.803,.949),new T.Vector3(-.193,1.869,.948));
  b.cyl(-.51,1.734,.67,.024,.052,bezel,PI/2);
  steel.add(collar,-.51,1.734,.693,.023,.037,.023,alloy,PI/2);
  steel.add(new T.TubeGeometry(neck,56,.0068,12),0,0,0,1,1,1,alloy);
  for (let i=0; i<71; i++)
    b.rod(neck.getPointAt(i/71).toArray(),neck.getPointAt((i+.34)/71).toArray(),.007,rubber);
  const at=d=>neck.v3.clone().addScaledVector(neck.getTangent(1),d).toArray();
  b.rod(at(-.008),at(.014),.009,bezel);
  steel.rod(at(.014),at(.023),.011,bright);
  b.layer(vinyl).rod(at(.023),at(.059),.015,rubber);
  b.layer(vinyl).ball(...at(.059),.015,.015,.015,rubber);
  for (let i=0; i<4; i++) steel.rod(at(.027+i*.006),at(.028+i*.006),.0154,0x4b525a);
}

function radio(desk,b) {
  const mount=group(desk);
  mount.position.set(.681,1.388,1.282);
  mount.rotation.set(-.59,-1.01,0,'YXZ');
  mount.updateMatrix();
  b.transform=mount.matrix;
  b.add(rounded,0,0,-.08,.377,.173,.132,charcoal);
  b.add(rounded,0,0,-.014,.354,.148,.026,bezel);
  b.layer(powder).add(rim(.183,.079,.014,.013),0,0,.009,1,1,1,0x42464c);
  const {map,shade}=contactMap(.334,.132);
  shade(-.015,.026,.182,.053,.005,amber);
  for (const x of [-.137,.137]) {
    rotary(b,x,.024,Math.sign(x)*.55);
    shade(x,.024,.044,.044,.022);
  }
  for (let i=0; i<5; i++) {
    const x=(i-1.4)*.051;
    pushButton(b,x,-.032,i===0 ? amber : gray);
    shade(x,-.032,.043,.043,.005,i===0 ? amber : null);
  }
  for (let j=0;j<6;j++) b.box(-.134,-.01-j*.008,.004,.042,.004,.005,bezel);
  panel(mount,cabFinish(.73,.24,{color:0x282e33,aoMap:map}),0,0,.002,.334,.132);
  b.add(rounded,-.015,.026,.005,.184,.055,.019,0x100e0d);
  const lcd=texture(520,112,(c,w,h)=>{
    c.fillStyle='#2c1504';
    c.fillRect(0,0,w,h);
    c.fillStyle='#ffab36';
    c.font='bold 76px monospace';
    c.fillText('CH 01',20,82);
    c.fillText('OCC',283,82);
    for (let i=0;i<4;i++) c.fillRect(443+i*14,74-i*15,9,12+i*15);
  });
  panel(mount,new T.MeshBasicMaterial({map:lcd}),-.015,.026,.015,.169,.041);
  for (const k of [-1,1]) for (const t of [-1,1]) screw(b,k*.174,t*.068,.011,.005);
  b.transform=null;
}

function footwell(b) {
  const steel=b.layer(aluminum);
  b.box(0,.595,1.28,1.568,.095,1.348,rubber);
  for (let i=-13;i<=13;i++) b.box(i*.025,.648,.959,.017,.013,.57,0x30333a);
  b.add(rounded,.066,1.067,.681,.749,.726,.035,0x181e27);
  b.add(rounded,.066,.963,.722,.687,.482,.028,charcoal,-.098);
  b.add(rounded,.066,.978,.75,.61,.308,.044,rubber,-.098);
  for (let j=-4; j<=4; j++) b.add(rounded,.066,.971+j*.028,.776-j*.0028,.551,.012,.01,0x383c41);
  b.add(rounded,0,1.454,.698,.641,.107,.107,bezel);
  for (let i=-10; i<=10; i++) b.add(rounded,i*.023,1.454,.752,.012,.046,.007,0x080b0f);
  const rail = new T.CatmullRomCurve3([[-.299,1.335,.704],[-.275,1.31,.802],[-.21,1.237,.817],
    [-.166,1.225,.817],[.166,1.225,.817],[.21,1.237,.817],[.275,1.31,.802],[.299,1.335,.704]]
    .map(p=>new T.Vector3(...p)));
  steel.add(new T.TubeGeometry(rail,42,.017,16),0,0,0,1,1,1,0xabb2b5);
  for (const k of [-1,1]) {
    b.cyl(k*.299,1.335,.707,.039,.034,rubber,PI/2);
    steel.add(collar,k*.299,1.335,.722,.031,.06,.031,alloy,PI/2);
    for (const y of [.796,1.155]) screw(b,.066+k*.314,y,.756-(y-.963)*.098,.009,-.098);
  }
}

function seat(b) {
  const pads=b.layer(vinyl);
  const armrest=new RoundedBoxGeometry(.133,.1,.693,5,.047);
  const trim=roundedOutline(.065,.345,.06).getPoints(12).slice(0,-1).map(p=>new T.Vector3(p.x,0,p.y));
  const seam=new T.TubeGeometry(new T.CatmullRomCurve3(trim,true),92,.0023,6,true);
  pads.add(padded,0,1.079,1.445,.394,.19,.78,0x46484d);
  for (const k of [-1,1]) {
    pads.add(padded,k*.212,1.102,1.445,.149,.19,.756,0x34373d);
    pads.add(padded,k*.152,1.155,1.465,.008,.026,.709,0x69696b);
    b.box(k*.423,1.161,1.479,.047,.473,.104,bezel);
    b.add(padded,k*.423,1.384,1.481,.123,.079,.656,bezel,-.05);
    pads.add(armrest,k*.423,1.437,1.481,1,1,1,0x4a4c51,-.05);
    pads.add(seam,k*.423,1.437,1.481,1,1,1,0x777574,-.05);
  }
}

export function cabConsole(cab,status,speed) {
  const desk=group(cab), b=new Parts(desk,polymer);
  desk.name='Cab desk';
  desktop(b);
  microphone(b);
  radio(desk,b);
  footwell(b);
  seat(b);
  serviceMap(cab,b);
  const { mph, brake, power, effort }=instruments(desk,b,status,speed);
  const released=brake.rotation.z;
  const lever=controller(desk,b);
  b.finish();
  return drive => {
    // Forward is -Z in the leading car. Coast and hold center the handle.
    lever.rotation.x=.72*(drive.brakeLevel-drive.powerLevel);
    effort(drive);
    brake.rotation.z=mix(released,-dialAngle(1),drive.brakeLevel);
    power.rotation.z=-dialAngle(drive.powerLevel);
    mph.rotation.z=-dialAngle(drive.mph/60);
  };
}
