import * as T from 'three';
import { PI, TAU, Parts, faces, group, lit, panel, print, random, surface } from './gfx.js';
import { airportDistrict } from './geography.js';
import { Buildings, fir, parkedBus, parkingRow, tree } from './scenery.js';
import { airportLayout, airportRoads, stationFrame } from './airport-roads.js';
import { SEA_WALK } from './airport-stations.js';
import { playfield } from './station-sites.js';
import { gantry, streetBlade } from './wayside.js';
import { lake } from './water.js';
import { shrub } from './vegetation.js';
import { glazing, masonry } from './surfaces.js';

const white = 0xf1f3f2, gray = 0xb8bebd, steel = 0x586773, dark = 0x293b4a;
const blue = 0x15547d, pavement = 0x747c7e, gold = 0xf0bd50;
// Anchor both sides of the terminal drives to the level-four garage
// entrance. The airside setback leaves room for the two full-width curbs.
const project = ([x,z], airside = false) =>
  [airside ? -29.6+(x-1735)*.28-Math.min(10,Math.max(0,(z-17352)*.16)) : -23.2+(x-1735)*.26,
    (z-17197)*.207];

function sign(parent, text, x, y, z, w, h, angle = 0, bg = '#14466b') {
  const material = print(text, '#ffffff', bg, 768, Math.round(768 * h / w));
  panel(parent, material, x, y, z, w, h, angle);
}

// The terminal garage has two angled arms and eight round ramps. Keep the
// northeast corner at the end of the station's level-four pedestrian bridge.
function parkingGarage(root) {
  const b = new Parts(root), rng = random(784);
  const shape = airportDistrict.garage.map(p=>project(p));
  const pitch = SEA_WALK / 3, top = pitch * 7;
  surface(root, shape, top, 0xb9bdba);
  for (let i = 0; i < shape.length; i++) {
    const [x, z] = shape[i], [u, v] = shape[(i + 1) % shape.length];
    const count = Math.ceil(Math.hypot(x - u, z - v) / 5.5);
    b.beam([x, top / 2, z], [u, top / 2, v], .33, top, dark);
    for (let floor = 0; floor <= 7; floor++) {
      const y = floor * pitch;
      b.beam([x, y, z], [u, y, v], .94, .59, 0xc5c5bf);
      b.beam([x, y + .37, z], [u, y + .37, v], .98, .16, white);
    }
    for (let j = 0; j < count; j++) b.box(x + (u - x) * j / count, top / 2, z + (v - z) * j / count,
      .88, top + 1, .88, gray);
  }
  const rampFaces = [], rampColors = [];
  for (const core of airportDistrict.spirals) {
    const [x, z] = project(core);
    b.cyl(x, top / 2, z, 3.82, top, dark);
    // The exposed edge rises one deck on each circuit, under a level rim.
    const edge = (i, h) => [x + 4.25 * Math.sin(i * TAU / 20), pitch * i / 20 + h, z + 4.25 * Math.cos(i * TAU / 20)];
    for (let i = 0; i < 7 * 20; i++) {
      const a = edge(i,-.36), b = edge(i,.48), c = edge(i+1,.48), d = edge(i+1,-.36);
      rampFaces.push(...a, ...b, ...c, ...a, ...c, ...d);
      rampColors.push(0xd3d3c9,0xd3d3c9);
    }
    b.cyl(x, top + .12, z, 4.27, .88, 0xd3d3c9);
    for (let i = 0; i < 8; i++) b.box(x + Math.sin(i * PI / 4) * 4, top / 2, z + Math.cos(i * PI / 4) * 4,
      .31, top, .31, gray);
    b.cyl(x, top + .6, z, 2.12, .13, 0x53616a);
    for (let i = 0; i < 4; i++) b.box(x, top + .71, z, 4.23, .11, .084, gray, 0, i * PI / 4);
  }
  faces(root, rampFaces, rampColors);
  for (const [x, z, n] of [[-75,14,12],[-84,20,11],[-91,26,10],[-99,32,12],[-105,38,14],
    [-99,44,13],[-92,50,10],[-84,56,10],[-77,62,10],[-69,68,10],[-62,74,11],[-52,81,9]])
    parkingRow(b, x, top, z, n, rng);
  b.box(-59, SEA_WALK, 10.4, 33, .27, 3.32, gray);
  b.box(-59, SEA_WALK + 2.97, 10.4, 33, .23, 3.54, white);
  sign(root, 'SEA  Parking', -62, 13.77, 9.13, 16, 2.15, PI);
  sign(root, '4', -39.74, SEA_WALK + 4.34, 12.5, 1.55, 1.62, PI / 2);
  b.finish();
}

function garageApproach(root) {
  const b = new Parts(root), rng = random(178);
  surface(root, [[-8,-36],[-8,75],[-35,71],[-59,45],[-54,23],[-30,9],[-26,-27]], .045, 0x848988);
  // Pay booths and the striped over-height lot sit inside the garage arms.
  b.box(-40, 4.61, 29, 16.5, .46, 6, white, 0, -.72);
  for (let i = -2; i <= 2; i++) {
    const x = -40 + i * 2.85, z = 29 + i * 2.49;
    b.box(x, .18, z, .85, .28, 6.86, gray, 0, -.72);
    b.box(x, 1.45, z, .73, 2.5, 2.9, white, 0, -.72);
    b.box(x, 1.96, z, .78, 1.01, 2.97, dark, 0, -.72);
    b.cyl(x, 3.41, z, .13, 2.1, steel);
    b.box(x, 4.21, z, 1.16, .38, .47, 0x29ac81, 0, -.72);
  }
  for (const z of [42,49,56]) parkingRow(b, -42, .09, z, 7, rng);
  for (let i = 0; i < 3; i++) parkingRow(b, -36 - 5.4 * i, .09, -7 + 5.6 * i, 4 + i * 2, rng);
  for (let z = -24; z < 74; z += 6) {
    b.box(-9, .58, z, .56, 1.18, 6, gray);
    if (Math.abs(z) > 9 && z < 60) tree(b,-11,0,z,3.8 + 2.2 * rng(),rng() * .56);
  }
  for (const [x,z] of [[-42,-55],[-48,-51],[-53,-46],[-58,-41],[-63,-34],[-60,-24]]) {
    shrub(b,x,1.17,z,3.74,1.74,2.3);
    fir(b,x,0,z,5.5 + rng() * 3,rng());
  }
  for (const x of [-36,-11]) b.cyl(x,4.22,-57,.143,8.51,steel);
  b.box(-23.5,8.48,-57,25.22,.24,.24,steel);
  for (const [x,text] of [[-27,'Departures'],[-17,'Arrivals']]) {
    b.box(x,7.76,-57,7.46,2.01,.23,steel);
    sign(root,text,x,7.76,-57.13,7.32,1.85,PI);
  }
  b.finish();
}

function jet(b, x, y, z, heading, scale, paint) {
  b.transform = new T.Matrix4().makeRotationY(heading).scale(new T.Vector3(scale, scale, scale)).setPosition(x,y,z);
  b.cyl(0, 1.47, -.5, .97, 12, white, PI / 2);
  b.ball(0, 1.45, 5.3, 1.03, .99, 2.27, white);
  b.ball(0, 1.58, -6.2, 1, .91, 2.29, white);
  b.ball(0, 1.83, 6.58, .83, .32, .51, 0x223b4b);
  b.box(0, 2.86, -6.81, .2, 3.93, 1.69, paint, -.47);
  for (const k of [-1, 1]) {
    b.beam([0, 1.28, .05], [k * 7.57, 1.71, -3.01], 2.05, .21, 0xd6dce0);
    b.beam([0, 1.25, .5], [k * 4.6, 1.52, -.79], 1.81, .24, 0xe0e4e4);
    b.box(7.47 * k, 2.07, -3, .12, .82, 1.08, paint, -.19, 0, -.2 * k);
    b.beam([0, 2.13, -6], [k * 3.1, 2.27, -7.18], 1.11, .14, paint);
    b.cyl(k * 3.06, .85, .46, .55, 1.91, paint, PI / 2);
    b.cyl(k * 3.06, .85, 1.45, .45, .1, dark, PI / 2);
    for (let i = 0; i < 14; i++) b.box(.951 * k, 1.69, -4.9 + i * .75, .084, .17, .27, dark);
    b.cyl(.94 * k, .32, -1.9, .32, .61, dark, 0, 0, PI / 2);
  }
  b.cyl(0, .27, 4.75, .27, .34, dark, 0, 0, PI / 2);
  b.transform = null;
}

export function airfield(root) {
  root.name = 'SEA airfield';
  const b = new Parts(root), rng = random(567);
  const runwayX = x => (x - 1735) * .253 - 29;
  b.box(-291,-.37,-28,369,.61,753,0x989962);
  b.box(-145,-.13,-76,141,.29,544,0x999c9b);
  const lanes = airportDistrict.runways.map(([x,z,u,v],i) => {
    const cx = runwayX((x + u) / 2), start = (z - 17197) * .169, end = (v - 17197) * .169;
    const mid = (start + end) / 2, d = end - start;
    b.box(cx, .01, mid, 16, .07, d, 0x5b6064);
    b.box(cx + 22, .01, mid, 9, .07, d, 0x84898a);
    b.box(cx + 22, .07, mid, .22, .04, d, gold);
    for (const k of [-1, 1]) {
      b.box(cx + 7.4 * k, .07, mid, .19, .044, d, white);
      for (let j = 0; j < 5; j++) {
        b.box(cx + (j + 1) * 1.18 * k, .08, start + 8, .65, .05, 12, white);
        b.box(cx + (j + 1) * 1.18 * k, .08, end - 8, .65, .05, 12, white);
      }
      for (let j=start+2; j<end; j+=12) b.cyl(cx+8.3*k,.18,j,.13,.37,0xd7e5ed);
    }
    for (let j = start + 32; j < end-31; j += 15) b.box(cx, .08, j, .31, .05, 8, white);
    for (let j = start + 18; j < end; j += 61) {
      b.beam([cx + 8,.03,j], [cx + 24,.03,j + 13], 7.8, .046, 0x878887);
      b.beam([cx + 8,.068,j], [cx + 24,.068,j + 13], .19, .045, gold);
    }
    panel(root, print(['16L','16C','16R'][i], '#ffffff', '#5b6064', 140, 190), cx, .115, start + 21,
      7, 9, PI, -PI / 2);
    panel(root, print(['34R','34C','34L'][i], '#ffffff', '#5b6064', 140, 190), cx, .115, end - 21,
      7, 9, 0, -PI / 2);
    return { x:cx, touchdown:end-56, takeoff:end-[156,207,98][i] };
  });
  for (let i = 0; i < 94; i++) {
    const x = -199 + 119 * rng(), z = -270 + 436 * rng();
    b.box(x, .04, z, 2 + 4 * rng(), .036, .09, 0xb3b6b2);
  }
  for (let z = -290; z < 172; z += 27) {
    b.box(-199, .074, z, .17, .045, 26.98, gold);
    b.box(-193, .067, z, 11.92, .046, .15, gold);
  }
  b.finish();

  // Space the runway movements apart. Aircraft returning downwind
  // west of the field stay above the terminal even on a narrow screen.
  const length = 2700;
  const flight = (i,x,heading) => {
    const moving = group(root), plane = new Parts(moving);
    moving.name = 'SEA flight';
    moving.position.x = x;
    jet(plane,0,0,0,heading,[1.56,1.38,1.61][i%3],[blue,0x388c88,0xab4442,0x23568a,0x268c68][i%5]);
    plane.finish();
    return moving;
  };
  const flights = Array.from({length:9},(_,i)=>flight(i,lanes[i%lanes.length].x,PI));
  const downwind = Array.from({length:15},(_,i)=>flight(i,lanes.at(-1).x-38-i%3*14,0));
  return time => {
    const progress = time*19;
    for (const [i,plane] of flights.entries()) {
      const runway = lanes[i%lanes.length];
      const z = length/2-(progress+1430+i*length/flights.length)%length;
      const landing = z-runway.touchdown, climb = runway.takeoff-z;
      plane.position.z = z;
      plane.position.y = .11+Math.max(0,landing)*.126+Math.max(0,climb)*.173;
      plane.rotation.x = landing>0 ? -Math.min(.095,landing/110) : T.MathUtils.clamp((climb+16)/110,0,.16);
    }
    for (const [i,plane] of downwind.entries()) {
      const z = (progress+i*length/downwind.length)%length-length/2;
      plane.position.z = z;
      plane.position.y = 56+8*Math.sin(i*2.71)-.021*z;
      plane.rotation.x = .021;
    }
  };
}

export function terminal(root, arrivals) {
  const at = p => project(p,true);
  const b = new Parts(root,masonry,true);
  function hall(parent,b,name,ring,height) {
    const outline = ring.map(at);
    const roof = surface(parent,outline,height,white);
    roof.name = name;
    roof.castShadow = true;
    for (let i=0; i<outline.length; i++) {
      const [x,z] = outline[i], [u,v] = outline[(i+1)%outline.length];
      const band = (parts,w,y,h,color) => parts.beam([x,y,z],[u,y,v],w,h,color);
      band(b,.46,height/2-.13,height+.28,gray);
      band(b.layer(glazing),.68,height*.54,height*.62,0x385b6e);
      for (const y of [.23,.5,.83]) band(b,.91,height*y,.25,white);
      band(b,1.25,height,.55,white);
      const n = Math.ceil(Math.hypot(u-x,v-z)/2.89);
      for (let j=0; j<n; j++) b.box(x+(u-x)*j/n,height*.51,z+(v-z)*j/n,.64,height,.64,gray);
    }
  }
  hall(root,b,'SEA Main Terminal',airportDistrict.terminal,10.63);
  hall(root,b,'N gates',airportDistrict.north,9.21);
  hall(root,b,'S gates',airportDistrict.south,8.42);
  // Curved Great Window overlooking the apron, between B and C.
  const window = (a,r,y) => [-158-r*Math.cos(a),y,40+r*Math.sin(a)];
  for (let i=-9; i<9; i++) {
    const a = i*.071, c = a+.071;
    b.layer(glazing).beam(window(a,21,7.1),window(c,21,7.1),.51,12.8,0x527d92);
    b.beam(window(a,21.29,1),window(a,21.29,13.6),.18,.17,white);
    for (const y of [1.4,5.58,9.42,13.62]) b.beam(window(a,21.32,y),window(c,21.32,y),.18,.17,white);
    const rim = window(a,21.9,13.81);
    b.beam(rim,[-148,13.81,rim[2]],1.78,.39,white);
  }
  for (const k of [-1,1]) {
    const edge = window(k*9*.071,21,7.1);
    b.layer(glazing).beam(edge,[-148,7.1,edge[2]],.51,12.8,0x527d92);
    b.beam([edge[0],13.81,edge[2]],[-148,13.81,edge[2]],1.78,.39,white);
  }
  b.box(-144,11.96,40,11,3.95,26,white);
  b.box(-144,14.11,40,7.2,.47,22.5,0x6692a6);
  for (let j=-4; j<=4; j++) b.box(-144,14.41,40+j*2.73,7.7,.17,.21,white);
  // Four stepped floors above C1, with the glass lookout facing the ramp.
  for (let j=0; j<4; j++) {
    const y = 11.97+j*2.73, width = 25.1-j*.96;
    b.layer(glazing).box(-144,y,17,width,2.78,17.12,0x354f60);
    b.box(-144,y+1.33,17,width+1,.25,18.21,0xe1ddd1);
    for (let k=-4; k<=4; k++) b.box(-144+k*2.65,y,17,.12,2.71,17.29,0xb48758);
  }
  b.box(-144,21.63,17,26.8,.41,20.61,white);
  b.box(-144,21.33,17,26.2,.19,20.12,0xbb8957);
  b.layer(glazing).box(-156.6,18.82,17,6.61,4.71,9.5,0x436d7e);
  for (const [x,z,w,d,angle] of [[-102,-2,6,59,-.81],[-109,81,7,63,.84],[-184,85,4.5,31,-.11],
    [-177,-7,5,25,.08],[-148,-75,5,47,1.05],[-151,150,5,33,-1.39]]) {
    const y = z>135 ? 8.7 : z<-50 ? 9.48 : 10.93;
    b.box(x,y,z,w,.27,d,0xa9b3b8,0,angle);
    for (let j=-d/2+3; j<d/2; j+=5.2)
      b.box(x+j*Math.sin(angle),y+.29,z+j*Math.cos(angle),w*.67,.46,2.24,0xd9dedd,0,angle);
  }
  const walk = (x,z,u,v) => {
    b.layer(glazing).beam([x,SEA_WALK+1.53,z],[u,SEA_WALK+1.53,v],2.82,2.11,0x527587);
    for (const h of [.43,2.65]) b.beam([x,SEA_WALK+h,z],[u,SEA_WALK+h,v],3.1,.24,white);
    for (let i=0; i<=10; i++) {
      const a = x+(u-x)*i/10, c = z+(v-z)*i/10;
      b.box(a,SEA_WALK+1.51,c,2.93,2.26,.092,white,0,Math.atan2(u-x,v-z));
    }
  };
  for (const [x,z,u,v] of [[-94,0,-69,16],[-105,11,-86,25],[-123,25,-99,36],[-141,40,-105,40],
    [-133,54,-97,49],[-117,70,-84,60],[-101,86,-66,75]]) walk(x,z,u,v);
  const paints = [0x25879c, 0x284574, 0xb94832, 0x118663];
  const stands = [[-179,-74,-163,-82],[-157,-59,-150,-74],[-137,-45,-130,-63],
    [-119,-93,-130,-72],[-140,-108,-151,-84],[-197,-11,-178,-11],[-192,12,-169,10],
    [-202,76,-180,76],[-201,98,-184,98],[-164,123,-159,151],[-141,119,-147,148],
    [-192,146,-164,150],[-109,156,-130,150],[-98,125,-88,103],[-115,-26,-103,-5],
    [-96,-42,-86,-16],[-124,109,-114,85]];
  for (const [i,[x,z,u,v]] of stands.entries()) {
    const a = Math.atan2(u-x,v-z);
    const scale = i % 4 === 1 ? 1.18 : .98;
    jet(b, x, .07, z, a, scale, paints[i % paints.length]);
    const end = d => [x + Math.sin(a) * d, 2, z + Math.cos(a) * d];
    b.beam(end(6.76 * scale), [u,3.51,v], 1.31, 1.52, 0x8e999d);
    b.cyl(...end(7.2 * scale), .91, 1.67, white);
    b.box(x,.095,z,.14,.025,19,gold,0,a);
    b.box(x,1.34,z-6.25,1.87,1.38,1.1,white);
  }
  // Paired curbs below the white canopy, light poles and numbered doors.
  for (const [x,z,u,v] of [[-73,-17,-102,12],[-102,12,-128,35],[-128,35,-136,42],
      [-136,42,-94,83],[-94,83,-64,112]]) {
    const heading = Math.atan2(u-x,v-z), n = Math.ceil(Math.hypot(u-x,v-z)/7);
    b.beam([x,10.42,z],[u,10.42,v],6.98,.32,white);
    b.beam([x,3.58,z],[u,3.58,v],4.9,.39,gray);
    b.beam([x,.011,z],[u,.011,v],4.81,.1,gray);
    for (let j=0; j<n; j++) {
      const a = x+(u-x)*j/n, c = z+(v-z)*j/n;
      b.cyl(a,5.22,c,.19,10.41,white);
      b.box(a,5.79,c,1.84,.69,.13,blue,0,heading+PI/2);
      for (const k of [-1,1]) b.cyl(a+k*.81*Math.sin(heading),.49,c+k*.81*Math.cos(heading),.084,1.01,steel);
    }
  }
  sign(root,'Seattle-Tacoma International Airport',-94.5,11.62,6.45,32,2.11,PI*.727);
  b.box(-94.6,11.62,6.56,32.56,2.55,.21,blue,0,PI*.727);
  b.finish();
  const iaf = new Parts(arrivals,masonry,true);
  hall(arrivals,iaf,'International Arrivals Facility',airportDistrict.arrivals,13.23);
  iaf.box(-37.91,9.81,131.6,.34,2.57,19.92,blue,0,.017);
  sign(arrivals,'International Arrivals',-37.56,9.81,131.6,19.52,2.12,PI/2+.017);
  // Both end towers share the exact aerial walkway endpoints with the map.
  const [from,to] = airportDistrict.walkway.map(at);
  for (const [y, width, depth, color] of [[18,4.8,1.8,steel],[19.9,4.6,2.8,0x60889c],[21.55,5,.38,white]])
    iaf.beam([from[0],y,from[1]], [to[0],y,to[1]], width, depth, color);
  for (const [x,z] of [from,to]) iaf.box(x,10.2,z,5.7,20.4,6,0xd4dadb);
  const dx = to[0]-from[0], dz = to[1]-from[1];
  for (let i=0; i<=26; i++)
    iaf.box(from[0]+dx*i/26,19.9,from[1]+dz*i/26,.16,3.07,4.89,white,0,Math.atan2(-dz,dx));
  iaf.finish();
}

function controlTower(root, at) {
  const site = group(root);
  site.name = 'SEA control tower';
  site.position.set(...at(8530, 40));
  const b = new Parts(site);
  b.box(0, 2.18, 0, 14.1, 4.36, 13.4, 0xb5b5aa);
  b.box(0, 4.5, 0, 14.6, .36, 13.9, white);
  b.cyl(0, 15.1, 0, 2.88, 29.6, 0xdedbd2);
  for (let j = 0; j < 10; j++) {
    const a = j * TAU / 10;
    b.box(2.78 * Math.sin(a), 15.3, 2.78 * Math.cos(a), .133, 26, .3, gray, 0, a);
  }
  b.add(new T.CylinderGeometry(4.54, 2.85, 7.2, 14), 0, 32.2, 0, 1, 1, 1, 0xebe9df);
  b.cyl(0, 35.74, 0, 4.59, .58, 0x698089);
  b.cyl(0, 36.46, 0, 4.76, .94, 0xd5d6d1);
  b.add(new T.CylinderGeometry(3.88, 3.21, 2.86, 12), 0, 38.18, 0, 1, 1, 1, 0x375365);
  b.cyl(0, 39.77, 0, 4.09, .45, white);
  for (let i = 0; i < 12; i++) {
    const a = i * PI / 6, p = (r,y) => [Math.sin(a) * r, y, Math.cos(a) * r];
    b.rod(p(3.2,36.9), p(3.91,39.7), .066, gray);
    if (i % 2 === 0) b.cyl(...p(2.57,40.85), .044, 2.35, dark);
  }
  b.cyl(0, 41.2, 0, .093, 3.2, steel);
  b.cyl(0, 42.81, 0, .17, .32, 0xee4d36);
  b.finish();
}

function cargo(root, { at, angle }) {
  const b = new Parts(root), rng = random(206);
  for (const [s, u, w, d, h, label] of [[8464,58,24,27,10,'Air Cargo'], [8484,51,24,17,7],
    [8503,50,26,17,9], [8559,48,31,18,9], [8582,54,32,18,9], [8593,79,19,11,8],
    [8906,70,18,12,13,'DELTA'], [8906,92,21,12,13,'Maintenance']]) {
    const p = group(root);
    p.position.set(...at(s,u));
    p.rotation.y = angle(s);
    p.updateMatrix();
    b.transform = p.matrix;
    b.box(0, h / 2, 0, w, h, d, 0xd9d9cf);
    b.box(0, h, 0, w + .75, .46, d + .75, white);
    b.box(0, h - 1.43, 0, w + .19, .9, d + .27, 0x668699);
    for (let z = -d / 2 + 3; z < d / 2 - 2; z += 5) {
      b.box(w / 2, 2.31, z, .34, 4.62, 3.8, steel);
      b.box(w / 2 + .19, 2.18, z, .16, 4.36, 3.36, 0x9ca7a5);
      b.box(0, h + .36, z, w * .65, .27, 1.12, gray);
    }
    if (label) {
      sign(p, label, 0, h - 3.58, d / 2 + .12, w * .66, 2.32);
      sign(p, label, w / 2 + .13, h - 3.58, 0, d * .68, 2.32, PI / 2);
    }
  }
  b.transform = null;
  for (let i = 0; i < 6; i++) jet(b, -144 + i % 2 * 8, .08, -281 + i * 26, PI / 2, 1.23, i % 2 ? blue : 0x457b8c);
  for (let i = 0; i < 8; i++) {
    const x = -123 + i % 4 * 10, z = 195 + Math.floor(i / 4) * 11;
    b.cyl(x, 3.59, z, 4.28, 7.2, 0xc7cbca);
    b.cyl(x, 7.27, z, 4.35, .27, white);
  }
  for (let i = 0; i < 48; i++) {
    const x = -130 + i % 4 * 8, z = 220 + Math.floor(i / 4) * 5;
    if (rng() < .14) continue;
    b.box(x, .94, z, 5.65, 1.94, 1.99, [0xb7c4c7,0x3b6373,white][i % 3]);
  }
  b.finish();
}

function garageDeck(b, w, d, levels, pitch) {
  const h = levels * pitch;
  b.box(0, h / 2, 0, w - .9, h, d - .9, dark);
  for (let i = 0; i <= levels; i++) b.box(0, i * pitch + .19, 0, w, .58, d, 0xc4c4bb);
  for (const k of [-1,1]) {
    for (let i = 0; i <= w; i += 5) b.box(i - w / 2, h / 2, k * d / 2, .58, h + 1, .66, gray);
    for (let i = 0; i < d; i += 5) b.box(k * w / 2, h / 2, i - d / 2, .66, h + 1, .58, gray);
  }
}

function tukwilaLots(root, { at, angle }) {
  const site = group(root), rng = random(154);
  site.position.set(...at(8270));
  site.rotation.y = angle(8270);
  const b = new Parts(site), city = new Buildings(site);
  b.box(-32, -.05, -11, 56, .12, 82, pavement);
  for (const x of [-31,-51]) {
    for (const z of [-36,-15,14]) city.lot(x, .02, z, 0, rng);
    for (const z of [-52,32]) b.box(x,.011,z,6.21,.088,15,pavement);
  }
  // The public lot is broken up by narrow planted islands. Keep the
  // cross aisles between rows and the bus loop east of the islands open.
  for (const z of [-41,-31,-21,-10,9,19]) {
    b.box(-41,.11,z,1.71,.22,7.53,0xbfc2b8);
    b.box(-41,.241,z,1.45,.096,7.15,0x6b7f51);
    tree(b,-41,.29,z,6.26+rng()*3,rng());
    for (const k of [-1,1]) shrub(b,-41,.6,z+k*2,1.08,.75,1.72,k>0);
    if (z===-41 || z===-21 || z===9) {
      b.cyl(-41,4.21,z+3,.081,8.38,steel);
      b.box(-41,8.34,z+3,2.83,.18,.69,white);
    }
  }
  for (let i = -5; i <= 3; i++) {
    if (i===0) continue;
    shrub(b,-20,.54,i*8,1.12,.88,4.15);
    if (i % 2) tree(b, -20, 0, i * 8, 5.1, rng());
  }
  for (let z = -44; z <= 32; z += 4) {
    shrub(b,13,.61,z,1.77,1.37,2.86);
    if (z % 8 === 0) tree(b, 13, 0, z, 7.5 + rng() * 3.4, rng());
  }
  b.box(-41,.059,0,42,.058,3.14,gray);
  b.box(-20,.062,0,3.63,.066,3.14,0xecc555);
  for (let i=0; i<8; i++) b.box(-18.22+i,.107,0,.51,.043,3.14,white);
  for (const [z,bay] of [[-30,3],[-10,2],[17,1]]) {
    parkedBus(b,-12.8,.09,z,0);
    b.cyl(-10.32,1.52,z+6.73,.068,3.05,steel);
    b.box(-10.32,2.71,z+6.73,.13,.81,1.52,blue);
    sign(site,`Bay ${bay}`,-10.4,2.71,z+6.73,1.43,.72,-PI/2);
  }
  sign(site,'P   Tukwila International Blvd',-38,3.41,28.2,14,1.36);
  for (const x of [-42,-34.7]) b.cyl(x,1.69,28,.091,3.4,steel);
  b.finish();
  city.finish();
}

function rentalCenter(root) {
  root.position.set(69, 0, -263);
  root.rotation.y = .92;
  root.scale.set(.74, .88, .74);
  const b = new Parts(root), rng = random(160);
  garageDeck(b, 32, 49, 4, 3.15);
  for (const x of [-15,15]) {
    b.box(x, 8, -11, 4.1, 16, 6.3, 0x557684);
    b.box(x, 16, -11, 4.8, .46, 6.97, white);
    b.box(x, 13.55, 7, 2.4, 1.64, 24, 0xa4bec8);
  }
  for (const z of [-19,-12,0,8,18]) parkingRow(b,-12,13.09,z,10,rng);
  b.box(0, 14.84, 4, 25, .36, 8.5, white);
  for (const x of [-12, 0, 12]) b.cyl(x, 13.8, 4, .14, 2.1, steel);
  sign(root, 'Rental Car Facility', -16.49, 10.9, 3, 26, 2.39, -PI / 2);
  b.finish();
}

function angleGarage(root) {
  root.position.set(-54,0,342);
  const b = new Parts(root, lit, true);
  garageDeck(b, 29, 39, 7, 2.59);
  b.box(0, 1.66, 0, 30, 3.34, 39.9, 0x73534b);
  // The blue screen changes depth in both directions across the facade.
  for (const end of [-1, 0, 1]) {
    const length = end ? 30 : 40;
    for (let i = 0; i <= length * 2; i++) {
      const u = i * .5 - length / 2;
      const fin = j => {
        const d = 1.2 + Math.sin(u * .21 + j * .98);
        const t = u + 1.4 * Math.sin(j * .86 + u * .12);
        return end ? [t, 3.31 + j * 2.51, end * (20 + d)] : [15 + d, 3.31 + j * 2.51, t];
      };
      for (let j = 0; j < 6; j++) b.beam(fin(j), fin(j + 1), .21, .26,
        [0x285dba,0x609de3,0x84b3d7,0x3457ad][(i + j) % 4]);
    }
  }
  b.box(-1.5, 18.71, 0, 12, .31, 35, 0x335273);
  for (let z = -16; z < 17; z += 2) b.box(-1.5,18.88,z,12.05,.05,.095,0xa5bdca);
  for (let x = -14; x < 15; x += .57) b.box(x,1.56,20.04,.18,3.12,.21,0xa78370);
  b.box(21.55, .04, 5, 13.9, .16, 27, 0xbcbab2);
  for (let i = 0; i < 9; i++) {
    const x = 15.4 + i * 1.63;
    b.box(x, 4.05, 14, 1.53, .14, 4.34, 0x2b5274);
    b.box(x, 3.93, 14, 1.66, .12, 4.56, white);
    for (const k of [-1,1]) b.beam([x - .47,0,14 + k * 1.58], [x,3.9,14 + k * 2.1], .14, .18, 0x23529b);
  }
  sign(root, 'P   Angle Lake', 17.35, 7.42, 3, 12, 2.08, PI/2);
  b.finish();
}

function lakes(root) {
  const b = new Parts(root), rng = random(200);
  for (const [points, project] of [
    [airportDistrict.bowLake, ([x,z]) => [31 + (x - 1750) * .27, (z - 17197) * .166]],
    [airportDistrict.angleLake, ([x,z]) => [-24 + (x - 1663) * .29, 379 + (z - 19790) * .146]]
  ]) {
    const ring = points.map(project);
    lake(root,ring,.096);
    for (let i = 0; i < ring.length; i++) {
      const [x,z] = ring[i], [u,v] = ring[(i + 1) % ring.length];
      const n = Math.max(1, Math.round(Math.hypot(u-x,v-z)/5));
      for (let j = 0; j < n; j++) {
        const t = (j + .25) / n, dx = x + (u - x) * t, dz = z + (v - z) * t;
        if (dx < 113 && dz > 280 && dz < 325) continue;
        (i % 2 ? fir : tree)(b, dx, 0, dz, 5 + rng() * 7.6, rng());
      }
    }
  }
  b.box(72, .03, 295, 41, .07, 43, 0x749551);
  for (const z of [289,299]) b.box(84,.31,z,17,.4,1.28,0xc3b399);
  b.box(92, .31, 294, 1.33, .4, 11, 0xc3b399);
  b.finish();
}

function neighborhood(root, cutaways, layout, streets) {
  const b = new Parts(root), lots = new Buildings(root), rng = random(176);
  const building = (x,z,w,d,n,height,office = true) => {
    const block = group(root), city = new Buildings(block);
    city.lowRise(x,0,z,0,w,d,n,office,rng(),height);
    city.finish();
    if (x < 85) cutaways.push(block);
    return block;
  };
  const { at, angle } = layout;
  const occupied = (x,z,r) => {
    const p = root.localToWorld(new T.Vector3(x,0,z));
    return streets.some(street=>street.occupies(p.x,p.z,r));
  };
  for (const [marker, u] of [[8497,-36],[8524,-36],[8557,-34],[8586,-35]]) {
    const [x,,z] = at(marker,u);
    lots.lot(x,.04,z,angle(marker),rng);
  }
  for (const [x,z] of [[20,-180],[22,-154],[28,-130],[64,-77],[86,-77],[85,-51],[69,-22],[89,-22],
    [60,43],[82,43],[61,108],[62,130],[62,151],[2,194],[22,194],[69,194],[91,194],
    [20,254],[-55,259],[-77,256],[-54,282],[-76,281],[7,332],[6,392],[91,404],
    [-45,395],[-65,395],[-45,417],[-65,417],[-45,439],[-65,439],[-45,461],[-65,461]])
    lots.lot(x, .025, z, 0, rng);
  // The hotel strip is across International Blvd, not in the airfield.
  building(84,-130,17,17,4,11);
  building(68,-95,15,10,2,6.3,false);
  const hotel = building(62,-51,17,23,12,27.6);
  sign(hotel, 'SKYBRIDGE', 53.21,25.9,-51,14,1.84,-PI/2);
  building(65,17,23,12,4,11);
  building(84,22,17,19,4,11);
  building(60,62,17,11,12,28.5);
  building(60,77,17,11,12,28.5);
  building(59,92,17,11,7,17,false);
  building(21,114,16,16,6,15);
  const multi = group(root), parking = new Buildings(multi);
  parking.garage(14,0,142,0,5);
  parking.finish();
  cutaways.push(multi);
  building(12,158,16,8,5,12,false);
  building(88,156,14,12,14,31);
  building(108,154,17,15,4,10,false);
  building(-3,214,15,13,5,14);
  building(18,215,16,14,4,11,false);
  building(-59,217,30,13,3,10.5);
  building(64,216,21,17,4,9.4,false);
  building(8,274,24,12,4,12);
  building(6,300,21,10,4,12,false);
  building(4,316,20,9,4,11);
  building(52,331,16,16,5,12.4,false);
  building(5,357,13,10,1,4.9);
  building(8,413,12,11,2,6.8,false);
  for (let i = 0; i < 18; i++) {
    const x = 116 + (i % 3) * 26, z = [-193,-155,-89,-54,-24,23][Math.floor(i/3)];
    lots.lowRise(x,0,z,0,15,18,2 + i % 3,false,rng());
  }
  for (let i = 0; i < 60; i++) {
    const x = 71 + (i % 10) * 12.5, z = 343 + Math.floor(i/10) * 19;
    if (Math.abs(z - 372) < 15 || (x < 112 && z < 425) || occupied(x,z,9)) continue;
    lots.house(x, 0, z, 0, 4.4 + rng() * 3, rng());
    tree(b, x - 5.1, 0, z + 5, 5 + 4 * rng(), rng());
  }
  for (let i = 0; i < 370; i++) {
    const z = -345 + rng() * 810, x = 94 + 104 * rng();
    if ((z > 64 && z < 343) || Math.abs(z - 372) < 14 || Math.abs(z - 3) < 8 ||
      Math.abs(z + 110) < 10 || Math.abs(z + 224) < 12 || z < -201 || z > 340 && occupied(x,z,4)) continue;
    (i % 3 ? fir : tree)(b, x, 0, z, 6.5 + 9 * rng(), rng());
  }
  for (let i = 0; i < 285; i++) {
    const x = -97 - rng() * 135, z = 282 + rng() * 199;
    if (Math.abs(z - 372) > 11) fir(b, x, 0, z, 6 + rng() * 11, rng());
  }
  for (let i = 0; i < 70; i++) {
    const x = 20 + rng() * 35, z = -214 + rng() * 75;
    if (x < 32 || x > 42 + .24 * (-z - 135)) continue;
    tree(b, x, 0, z, 5 + rng() * 6, rng());
  }
  for (let z = 49; z < 250; z += 18) {
    if ([174,233].some(s => Math.abs(z - s) < 13)) continue;
    for (let x = 127; x < 264; x += 20) {
      if ((x < 154 && z > 80 && z < 160) || (x > 242 && z > 190)) continue;
      const w = x + rng() * 4;
      if (z > 157 && z < 210) lots.lot(w, .03, z, 0, rng);
      else lots.house(w, 0, z, 0, 4 + 3.8 * rng(), rng());
      tree(b,w + 7,0,z,6.8 + 5 * rng(),rng());
      if (x % 40 === 7) fir(b,w - 7,0,z - 3,9 + 5 * rng(),rng());
    }
  }
  // The wooded slopes outside the interchange frame Tukwila. Do not put
  // development on the interchange itself or across the active runways.
  for (let i = 0; i < 290; i++) {
    const x = -112 + rng() * 389, z = -514 + rng() * 120;
    if (z > -452 || x > 0 || Math.abs(x - 7 - .65 * (z + 459)) < 20) continue;
    fir(b,x,0,z,7 + 10 * rng(),rng());
  }
  // Wooded banks separate the I-5 through lanes from the entrance ramps
  // and screen the backs of the warehouse lots on the east side.
  for (const [x,z,dx,dz,n] of [[487,-508,-1.02,6,19],[477,-399,-.58,6,15],
    [467,-310,-.97,6,6],[446,-251,1.03,6,3],[451,-178,1.12,6,28],[407,-131,1.51,6,19],
    [366,-346,-.73,6,9],[375,-334,.97,6,9],[390,-314,.73,6,6]]) {
    for (let i=0; i<n; i++) {
      const u=x+i*dx+rng()*4, v=z+i*dz+rng()*2;
      (i%4 ? fir : tree)(b,u,-.31,v,8.2+10*rng(),rng());
      shrub(b,u,.43,v+1.85,4.11,2.08,4.73);
    }
  }
  for (const z of [-273, -251, -229, -207, -185, -163, -141]) {
    const x = -115;
    lots.warehouse(x,0,z,0,1,7.3 + 2 * rng(),rng);
  }
  for (const [x,z] of [[-53,-386],[-27,-385],[0,-385],[22,-373],[-93,-363],[-93,-338],[-93,-313],
    [40,-205],[62,-205],[55,-177]]) {
    if (x < 32) lots.warehouse(x,0,z,0,1,6.7,rng);
    else lots.lot(x,0,z,0,rng);
  }
  const [east,,south] = at(8170);
  // The purple oval sits north of S 144th between the school buildings.
  playfield(root,170,-402,0,'Foster High School').scale.setScalar(.39);
  building(183,-389,7.2,12.8,2,6.2);
  b.box(157.9,2.01,-403,6.1,4.12,14.8,0xe5e6de);
  b.box(157.9,3.81,-403,6.32,.67,14.99,0x1f5182);
  b.box(157.9,4.27,-403,6.61,.26,15.2,white);
  for (const x of [158,164,172,179,186]) tree(b,x,0,-387+(x-174)*.64,6+rng()*3,rng());
  building(233,-356,11.4,9.1,2,7.3,false);
  building(east+29,south-82,10,14,1,4.76,false);
  for (const [x,z] of [[223,-353],[243,-361],[244,-352],[east+30,south-71]]) {
    tree(b,x,0,z,6.5+rng()*3.4,rng());
    shrub(b,x,.53,z+1,3.2,1.19,2.1);
  }
  for (let z=-340; z<-232; z+=16) {
    if (Math.abs(z+262)<13) continue;
    const x = z < -300 ? 490 : 487;
    lots.house(x,0,z,0,4.7+rng()*2.3,rng());
    b.box(x+9,.016,z,11,.12,3.2,pavement);
    tree(b,x+7,0,z+5,5+rng()*4,rng());
    shrub(b,x-6,.62,z,2.41,1.51,10.3);
  }
  for (const [x,z] of [[225,-163],[235,-143],[262,-153]]) {
    for (let i = 0; i < 4; i++) {
      const dx = x + i * 14;
      if (Math.abs(dx-east)<12) continue;
      lots.house(dx,0,z,0,4.36 + rng() * 2.5,rng());
      fir(b,dx + 6.4,0,z - 5,8 + 4 * rng(),rng());
    }
  }
  for (const z of [-87,-72,-51]) {
    lots.house(east+15,0,south+z,0,4.71+2.14*rng(),rng());
    b.box(east+7,.035,south+z,7.15,.09,3.27,pavement);
    tree(b,east+10,0,south+z+5,6+rng()*4,rng());
  }
  for (let v=-94; v<=-68; v+=2) {
    if (Math.abs(v+87)<3 || Math.abs(v+72)<3) continue;
    b.box(east+5.7,.47,south+v,1,1.08,1.97,0x868582);
    shrub(b,east+7,.83,south+v,2.13,2.01,1.97);
  }
  // The low clinic and motel sit on opposite sides of Southcenter.
  // Keep the taller buildings outside the inside of the rail curve.
  building(east+44,south-44,12,14,2,7.5);
  building(east+51,south+13,32,14,3,10.6,false);
  building(369,-280,13,14,2,7.5);
  lots.lot(east+78,.04,south+18,0,rng);
  lots.lot(351,.04,-280,0,rng);
  b.box(351,.038,-266,6.4,.13,9,pavement);
  for (const x of [east+44,east+56]) {
    b.box(x,.048,south+3,11.93,.12,5.61,pavement);
    parkingRow(b,x-5.6,.12,south+3,5,rng);
  }
  const poles = [-87,-69,-51,-39];
  for (const [i,v] of poles.entries()) {
    b.cyl(east+5.5,4.37,south+v,.16,8.88,0x655342);
    b.box(east+5.5,8.69,south+v,2.82,.15,.17,steel);
    if (i===poles.length-1) continue;
    const span = poles[i+1]-v;
    for (const u of [4.3,5.5,6.7]) {
      b.beam([east+u,8.8,south+v],[east+u,8.41,south+v+span/2],.034,.034,dark);
      b.beam([east+u,8.41,south+v+span/2],[east+u,8.8,south+v+span],.034,.034,dark);
    }
  }
  for (const side of [-1,1]) for (let v=-16; v<=9; v+=3.3) {
    const x = east+side*(8+2*rng());
    shrub(b,x,.61,south+v,2.24,1.44,3.8);
    if (v<-9 || v>6) tree(b,x,.1,south+v,5.2+rng()*3,rng());
  }
  for (const x of [279,293,307,321,335,349]) {
    tree(b,x,0,-174,7.4+4*rng(),rng());
    for (const k of [-1,1]) shrub(b,x+3*k,.75,-173,4.73,1.75,3.52);
  }
  for (let i=0; i<90; i++) {
    const x = east+8+rng()*119, z = south+4+rng()*72;
    if (z > -230 && z < -182 || z > -173 && x < 318 || z < -225 && x > east+26) continue;
    (i%3 ? fir : tree)(b,x,-.11,z,6+rng()*8,rng());
    shrub(b,x,.47,z+1.74,2.61,1.47,2.94);
  }
  lots.finish();
  b.finish();
}

function streetDetails(root, { at }, paths) {
  const b = new Parts(root), rng = random(170);
  const [east,,south] = at(8170);
  for (const [v,street] of [[-99,'S 144th St'],[-63,'S 151st St'],[-29,'Southcenter Blvd']]) {
    const x = east-5.3, z = south+v+(v===-29 ? 9 : 5.4);
    b.cyl(x,2.18,z,.082,4.35,steel);
    streetBlade(b,street,x,3.89,z+.11,0);
    streetBlade(b,'51st Ave S',x+.13,3.19,z,PI/2);
  }
  // Retaining curb, tall conifers and the pickup plaza at S 176th Street.
  b.box(0,.023,0,16.5,.073,86,0x969791);
  for (const k of [-1,1]) {
    b.box(k * 3.6,.084,0,2.6,.09,85,0xb8b8b1);
    for (let z = -41; z < 43; z += 3) b.box(k * 3.6,.134,z,2.55,.016,.044,0x767d7d);
  }
  b.box(25,1.64,-9, .66,3.42,137,0xaaa9a2);
  b.cyl(25,3.43,-9,.43,137,0x525856,PI/2);
  b.box(28,.49,-9, .45,1.05,137,0x616464);
  b.box(26.5,.38,-9, 3,.81,137,0x557951);
  b.box(29.41,.09,-9,2.45,.23,137,0xb9b7af);
  b.box(8.4,.36,-5, .48,.91,124,gray);
  b.box(5.4,.01,-5, 5.8,.064,124,0x888d8d);
  for (let z = -74; z < 60; z += 4) {
    b.box(25.37,1.78,z,.09,2.79,.059,0x757a7a);
    shrub(b,26.6,1.13,z,1.8,1.25,2.6);
    if (Math.abs(z + 26) > 5 && (z + 74) % 12 === 0) fir(b,26.6,0,z,8 + 5 * rng(),rng());
  }
  for (let z = 103; z < 162; z += 5) {
    shrub(b,31,.69,z,1.51,.99,3.05);
    if (z % 10 === 3) tree(b,31,0,z,7.8 + rng() * 3.2,rng() * .55);
  }
  for (let z = -69; z < -8; z += 7) {
    shrub(b,5,.62,z,2.1,1.28,3.66);
    if (z < -44) tree(b,5,0,z,5.4 + rng() * 2.4,rng() * .56);
  }
  b.box(28.68,1.51,-9,.14,2.73,8.3,0x587584);
  b.box(29.25,2.99,-9,2.26,.17,8.56,white);
  b.box(29.33,.67,-9,.69,.18,6.45,steel);
  for (const z of [-13,-11,-9,-7,-5]) b.cyl(28.85,1.56,z,.074,2.89,steel);
  b.box(53, .065,-19,15,.18,36,0xbcbdb9);
  b.box(49.2,1.72,-10,.27,3.33,7.4,0x66828b);
  b.box(49.3,3.43,-10,2.6,.21,8.47,white);
  parkedBus(b,45.87,.17,-10,0);
  for (const [x,z,w,name] of [[37,3,14,'S 176th St'],[-28,174,19,'S 188th St'],[-32,233,14,'S 192nd St'],
    [-8,372,14,'S 200th St'],[26,372,14,'S 200th St'],[48,-110,14,'S 170th St']]) {
    for (const k of [-1,1]) {
      const sx = x + k * 8.3, sz = z + k * (w / 2 + 1);
      b.cyl(sx,3.12,sz,.116,6.32,steel);
      b.box(sx - 4.45*k,5.98,sz,9,.18,.19,steel);
      for (const d of [5.18,8.11]) {
        b.box(sx-d*k,5.42,sz,.43,1.1,.37,0xb28126);
        b.cyl(sx-d*k,5.72,sz + k*.198,.126,.048,0xe14725,PI/2);
      }
      streetBlade(b,name,sx - k*2.26,5.78,sz - k*.19,k > 0 ? PI : 0);
      if (x !== -8) {
        b.box(sx,5.98,sz-4.45*k,.19,.18,9,steel);
        streetBlade(b,x > 0 ? 'International Blvd' : '28th Ave S',sx-k*.19,5.78,sz-3.02*k,-k*PI/2);
      }
      for (let i = -6; i <= 6; i++) b.box(x+i, .231, sz, .46, .026, 1.44, 0xe0e4dc);
    }
  }
  for (let marker = 8394; marker <= 8601; marker += 4) {
    for (const k of [-1,1]) {
      b.beam(at(marker,k*6.24,.37),at(marker+4,k*6.24,.37),.49,.8,0xaaa99d);
      b.beam(at(marker,k*6.24,.8),at(marker+4,k*6.24,.8),.26,.09,white);
      if (marker > 8426 && marker < 8470) continue;
      if (marker < 8426 || marker > 8582)
        shrub(b,...at(marker,k*7.18,.53),.85,.79,1.76,rng()>.5);
      if (marker % 24 !== 18) continue;
      b.cyl(...at(marker, k*20.5,4.33),.079,8.8,steel);
      b.beam(at(marker,k*20.5,8.71),at(marker,k*18.5,8.91),.15,.13,gray);
    }
  }
  // Follow the center lane through the bend, not the direction of Link.
  const over = (road, lane, fraction, signs) => {
    const { line } = paths.filter(path => path.root.name === road)[lane];
    const i = Math.round((line.length-1)*fraction);
    const [a,,c] = line[i-1], [x,,z] = line[i+1];
    gantry(b,line[i],Math.atan2(a-x,c-z),road==='SR 518' ? 9.48 : 10.28,signs);
  };
  over('SR 518',4,.465,[
    {shield:518,direction:'WEST',lines:['Burien']},
    {shield:'plane',lines:['Sea-Tac','Airport'],only:true,turn:1}
  ]);
  over('SR 518',1,.167,[
    {shield:518,direction:'EAST',lines:['Renton']},
    {shield:99,lines:['International Blvd','S 154th St'],turn:1}
  ]);
  over('SR 518',1,.532,[
    {shield:405,direction:'NORTH',lines:['Renton']},
    {shield:5,lines:['Seattle','Tacoma'],turn:1}
  ]);
  over('Airport Expressway to terminal',1,.34,[
    {airport:true,lines:['Air Cargo Road','Rental Car Return','Cell Phone Lot'],only:true,turn:-1},
    {airport:true,lines:['Arrivals','Parking']},
    {airport:true,lines:['Departures']}
  ]);
  over('Airport Expressway to Seattle',1,.615,[
    {shield:518,direction:'WEST',lines:['Burien']},
    {shield:5,lines:['Seattle','Tacoma'],turn:1}
  ]);
  for (const x of [-41,54]) for (let z = 186; z <= 312; z += 7) {
    if (Math.abs(z-233) > 10 && Math.abs(z-305) > 16) tree(b,x,0,z,5.4 + 3*rng(),rng()*.55);
  }
  // 28th Avenue: the viaduct stands on the east sidewalk, across from
  // the poplars, service lots and a line of utility poles.
  for (let m = 8876; m < 9040; m += 4) {
    if (Math.abs(m - 8921) < 14 || Math.abs(m - 8979) < 11) continue;
    for (const u of [-1.7,2.42]) {
      b.beam(at(m,u,.075),at(m+4,u,.075),2.4,.21,0xb7b7ad);
      b.beam(at(m,u + 1.19,.14),at(m+4,u + 1.19,.14),.24,.21,gray);
    }
    shrub(b,...at(m,-3.72,.64),1.06,.83,2.15);
  }
  for (let z = 190; z <= 290; z += 24) {
    b.cyl(-42,5.1,z,.105,10.2,0x70645a);
    for (const x of [-42.2,-41.8]) {
      b.beam([x,10.1,z],[x,9.78,z+12],.028,.031,dark);
      b.beam([x,9.78,z+12],[x,10.1,z+24],.028,.031,dark);
    }
  }
  for (const z of [209,215,222,246,253,260,267,274]) {
    tree(b,-43,0,z,9.5+1.3*Math.sin(z),.63);
  }
  for (const [x, z] of [[-24,401],[-24,354]]) {
    b.box(x,.045,z,22,.12,34,0xb8b7af);
    b.box(x+6,.19,z,3,.12,33,0xa47762);
    for (const k of [-1,1]) {
      tree(b,x+9,.15,z+k*11,5.25,rng());
      b.box(x+9,.31,z+k*11,2.6,.37,6,0x646e43);
    }
  }
  for (let z = -84; z < 465; z += 22) {
    if ([-26,3,91,174,233,346,372].some(c => Math.abs(z - c) < 10)) continue;
    const x = z < 100 ? 29 : z < 295 ? 32 : 11;
    b.cyl(x,3.75,z,.087,7.5,steel);
    b.rod([x,7.42,z],[x+2.07,7.84,z],.075,steel);
    b.box(x+2.26,7.86,z,1.13,.16,.47,white);
  }
  b.finish();
}

export function buildAirport(parent, route, ground) {
  const root = stationFrame(parent, route, route.stops.find(st => st.code === 64));
  root.name = 'SeaTac corridor';
  const layout = airportLayout(route, root), { paths, bridges, vehicles } = airportRoads(root, layout);
  const cutaways = [...bridges];
  const plot = name => {
    const part = group(root);
    part.name = name;
    cutaways.push(part);
    return part;
  };
  const terrain = new T.Mesh(new T.BoxGeometry(735,.8,1010,24,1,32).toNonIndexed().translate(-3,-.74,40),
    new T.MeshLambertMaterial({ color: 0x8a9a6a }));
  terrain.receiveShadow = true;
  ground.drape(terrain, root);
  root.add(terrain);
  const apron = new Parts(root);
  apron.box(-57,-.46,-56,130,.55,478,0x929891);
  apron.finish();
  const moveFlights = airfield(group(root));
  terminal(plot('SEA terminal'),plot('International Arrivals'));
  parkingGarage(plot('SEA parking garage'));
  garageApproach(group(root));
  controlTower(root, layout.at);
  cargo(plot('Cargo hangars'), layout);
  tukwilaLots(group(root), layout);
  rentalCenter(plot('Rental car facility'));
  angleGarage(plot('Angle Lake garage'));
  lakes(group(root));
  neighborhood(group(root),cutaways,layout,ground.blocks.streets.filter(s=>s.marker>8700 && s.marker<9500));
  streetDetails(group(root),layout,paths);
  root.updateMatrixWorld(true);
  return { root, paths, cutaways, moveFlights, vehicles };
}
