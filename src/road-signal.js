import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { keep, PI } from './gfx.js';
import { reflective } from './daylight.js';
import { bezel, hood, leds } from './rail-signal.js';

const spacing = .42, charcoal = 0x393b42;
const sheeting = keep(new T.MeshBasicMaterial({ vertexColors:true, side:T.DoubleSide }));
const enamel = keep(reflective(new T.MeshPhongMaterial({
  vertexColors:true, specular:0x3d4551, shininess:36, emissive:0x17181d
}),.04));
const glass = keep(new T.MeshBasicMaterial({ map:leds }));
const disk = keep(new T.CircleGeometry(.151,32).translate(0,0,.343));
const red = new T.Color(0xff0819).multiplyScalar(4.6), green = new T.Color(0x00ffa1).multiplyScalar(2.6);

function paint(geometry,color) {
  const rgb = new Float32Array(geometry.attributes.position.count*3), tint = new T.Color(color);
  for (let i=0; i<rgb.length; i+=3) tint.toArray(rgb,i);
  geometry.setAttribute('color',new T.BufferAttribute(rgb,3));
  return geometry;
}

function outline(w,h,r) {
  return new T.Shape().moveTo(r-w,h).lineTo(w-r,h).quadraticCurveTo(w,h,w,h-r)
    .lineTo(w,r-h).quadraticCurveTo(w,-h,w-r,-h).lineTo(r-w,-h).quadraticCurveTo(-w,-h,-w,r-h)
    .lineTo(-w,h-r).quadraticCurveTo(-w,h,r-w,h);
}

// Cut the wind slots through the sheet so they show sky or the street
// behind it. The reflective border stays yellow even under a viaduct.
function backplate() {
  const rim = outline(.34,.8,.052), plate = outline(.307,.767,.024);
  rim.holes.push(outline(.307,.767,.024));
  const slot = (x,y,w,h) => plate.holes.push(new T.Path().moveTo(x,y).lineTo(x+w,y)
    .lineTo(x+w,y+h).lineTo(x,y+h).closePath());
  for (const k of [-1,1]) {
    for (const x of [-.2,0,.2]) for (let i=0; i<4; i++)
      slot(x-.042,k*(.657+i*.025)-.005,.084,.01);
    for (const y of [-.53,-.32,-.11,.11,.32,.53]) for (let i=0; i<3; i++)
      slot(k*(.234+i*.025)-.005,y-.043,.01,.086);
  }
  return keep(mergeGeometries([
    paint(new T.ShapeGeometry(rim,4),0xfda31d),
    paint(new T.ShapeGeometry(plate,4),0x323039)
  ]).translate(0,0,.089));
}
const plate = backplate();
const housing = keep(mergeGeometries([
  paint(new T.BoxGeometry(.39,.414,.228).translate(0,0,.19),charcoal),
  paint(bezel.clone().scale(.2,.2,.2).translate(0,0,.301),0x17181e),
  paint(hood.clone().scale(.188,.188,.286).translate(0,0,.327),0x262933)
]));

// The origin is on the mast arm. Local +Z faces approaching traffic.
export function roadSignal(b,x,y,z,angle,stop,bothSides=false) {
  const plates = b.layer(sheeting), shells = b.layer(enamel), lights = b.layer(glass);
  for (const face of bothSides ? [angle,angle+PI] : [angle]) {
    plates.add(plate,x,y,z,1,1,1,0xffffff,0,face);
    for (const dy of [-spacing,0,spacing]) shells.add(housing,x,y+dy,z,1,1,1,0xffffff,0,face);
    lights.add(disk,x,y+spacing,z,1,1,1,stop ? red : 0x554045,0,face);
    lights.add(disk,x,y,z,1,1,1,0x544d40,0,face);
    lights.add(disk,x,y-spacing,z,1,1,1,stop ? 0x364e4c : green,0,face);
  }
}
