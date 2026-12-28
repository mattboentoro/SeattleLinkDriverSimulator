import * as T from 'three';
import { PI, TAU, Parts, faces, group, lit, panel, print, random } from './gfx.js';
import { airportDistrict } from './geography.js';
import { Buildings, fir, parkedBus, tree } from './scenery.js';
import { airportLayout, airportRoads, stationFrame } from './airport-roads.js';
import { SEA_WALK } from './airport-stations.js';
import { roadSign } from './wayside.js';

const white = 0xf1f3f2, gray = 0xb8bebd, steel = 0x586773, dark = 0x293b4a;
const blue = 0x15547d, pavement = 0x747c7e, gold = 0xf0bd50;

function surface(parent, points, height, color) {
  const corners = points.map(p => new T.Vector2(...p));
  const indices = T.ShapeUtils.triangulateShape(corners, []);
  const vertices = [];
  for (const tri of indices) for (const i of tri) vertices.push(corners[i].x, height, corners[i].y);
  faces(parent, vertices, indices.map(() => color));
}

function sign(parent, text, x, y, z, w, h, angle = 0, bg = '#14466b') {
  const material = print(text, '#ffffff', bg, 768, Math.round(768 * h / w));
  panel(parent, material, x, y, z, w, h, angle);
}

function parkingRow(b, x, y, z, count, rng) {
  const colors = [0xc3c8ce, 0x355574, 0x913431, 0xecebe7, 0x2d343e, 0x8c989a];
  for (let i = 0; i <= count; i++) {
    const across = x + i * 2.24;
    b.box(across, y + .018, z, .074, .036, 4.2, white);
    if (i === count || rng() < .24) continue;
    const c = colors[Math.floor(rng() * colors.length)];
    b.box(across + 1.12, y + .48, z, 1.6, .69, 3.68, c);
    b.box(across + 1.12, y + .99, z, 1.47, .52, 2.12, dark);
    b.box(across + 1.12, y + 1.28, z, 1.43, .08, 1.89, c);
  }
}

// The terminal garage has two angled arms and eight round ramps. Keep the
// northeast corner at the end of the station's level-four pedestrian bridge.
function parkingGarage(root) {
  const b = new Parts(root), rng = random(784);
  const project = ([x, z]) => [-23.2 + (x - 1735) * .26, (z - 17197) * .207];
  const shape = airportDistrict.garage.map(project);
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
  b.box(-43.1, 8.3, 12.5, 6, 16.6, 6.15, 0x507286);
  b.box(-43.1, 16.8, 12.5, 6.44, .51, 6.45, white);
  b.box(-59, SEA_WALK, 10.4, 33, .27, 3.32, gray);
  b.box(-59, SEA_WALK + 2.97, 10.4, 33, .23, 3.54, white);
  sign(root, 'SEA  Parking', -62, 13.77, 9.13, 16, 2.15, PI);
  sign(root, '4', -39.98, SEA_WALK + 1.46, 12.5, 1.55, 1.62, PI / 2);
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
    b.ball(x,1.17,z,3.74,1.74,2.3,0x486e44);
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

function airfield(root) {
  const b = new Parts(root), rng = random(567);
  const runwayX = x => (x - 1735) * .253 - 29;
  b.box(-291, -.37, -28, 369, .61, 753, 0x989962);
  b.box(-143, -.13, -76, 137, .29, 544, 0x999c9b);
  for (const [i, [x, z, u, v]] of airportDistrict.runways.entries()) {
    const cx = runwayX((x + u) / 2), start = (z - 17197) * .169, end = (v - 17197) * .169;
    const mid = (start + end) / 2, d = end - start;
    b.box(cx, .01, mid, 16, .07, d, 0x5b6064);
    b.box(cx + 22, .01, mid, 9, .07, d, 0x84898a);
    b.box(cx + 22, .07, mid, .22, .04, d, gold);
    for (const k of [-1, 1]) {
      b.box(cx + 7.4 * k, .07, mid, .19, .044, d, white);
      for (let j = 0; j < 5; j++)
        b.box(cx + (j + 1) * 1.18 * k, .08, start + 8, .65, .05, 12, white);
    }
    for (let j = start + 23; j < end; j += 15) b.box(cx, .08, j, .31, .05, 8, white);
    for (let j = start + 18; j < end; j += 61) {
      b.beam([cx + 8,.03,j], [cx + 24,.03,j + 13], 7.8, .046, 0x878887);
      b.beam([cx + 8,.068,j], [cx + 24,.068,j + 13], .19, .045, gold);
    }
    panel(root, print(['16L','16C','16R'][i], '#ffffff', '#5b6064', 140, 190), cx, .115, start + 21,
      7, 9, PI, -PI / 2);
  }
  for (let i = 0; i < 94; i++) {
    const x = -199 + 119 * rng(), z = -270 + 436 * rng();
    b.box(x, .04, z, 2 + 4 * rng(), .036, .09, 0xb3b6b2);
  }
  for (let z = -290; z < 172; z += 27) {
    b.box(-199, .074, z, .17, .045, 26.98, gold);
    b.box(-193, .067, z, 11.92, .046, .15, gold);
  }
  b.finish();

  const moving = group(root), plane = new Parts(moving);
  jet(plane, 0, 0, 0, PI, 1.48, 0x155f98);
  plane.finish();
  moving.position.x = runwayX(908);
  return moving;
}

function terminal(root, arrivals) {
  let b = new Parts(root);
  const hall = ([x,z], [u,v], w, h) => {
    const row = (width, y, height, color) => b.beam([x,y,z], [u,y,v], width, height, color);
    row(w, h / 2, h, 0xb6bcbe);
    row(w + .24, h * .56, h * .51, 0x47657a);
    for (const y of [.34, .61, .83]) row(w + .43, y * h, .28, 0xdae2e5);
    row(w + 1.3, h, .53, white);
    row(w * .46, h + .51, .76, 0xb9c4c9);
    const angle = Math.atan2(u - x, v - z), n = Math.ceil(Math.hypot(u - x,v - z) / 4);
    for (let i = 0; i <= n; i++) b.box(x + (u - x) * i / n, h * .52, z + (v - z) * i / n,
      w + .56, h * .93, .24, white, 0, angle);
  };
  hall([-74,-35], [-149,40], 18, 11);
  hall([-149,40], [-68,121], 18, 11);
  hall([-149,39], [-178,11], 15, 8.5);
  hall([-174,5], [-174,-34], 11, 7.2);
  hall([-145,47], [-172,79], 15, 7.6);
  hall([-172,79], [-172,118], 11, 7.6);
  hall([-150,-100], [-102,-60], 19, 8.6);
  hall([-159,149], [-115,140], 17, 8.3);
  for (const [x,z,u,v] of [[-105,1,-82,20],[-120,16,-96,34],[-145,40,-106,40],
    [-135,54,-94,54],[-115,72,-82,51],[-95,92,-75,69]]) {
    b.beam([x,SEA_WALK + 1,z], [u,SEA_WALK + 1,v], 2.8, 2.18, 0x72919c);
    b.beam([x,SEA_WALK + 2.15,z], [u,SEA_WALK + 2.15,v], 3.02, .26, white);
  }
  const paints = [0x25879c, 0x284574, 0xb94832, 0x118663];
  const stands = [[-163,-82,.86],[-143,-65,.83],[-123,-47,.83],[-86,-77,-2.32],[-108,-95,-2.32],
    [-137,-117,-2.32],[-191,-24,PI/2],[-191,-4,PI/2],[-191,75,PI/2],[-191,101,PI/2],
    [-154,128,0],[-132,122,0],[-182,146,1.69],[-110,154,PI],[-96,120,2.46]];
  for (const [i, [x,z,a]] of stands.entries()) {
    const scale = i % 4 === 1 ? 1.18 : .98;
    jet(b, x, .07, z, a, scale, paints[i % paints.length]);
    const end = d => [x + Math.sin(a) * d, 2, z + Math.cos(a) * d];
    b.beam(end(6.76 * scale), end(14.5), 1.31, 1.52, 0x8e999d);
    b.cyl(...end(7.2 * scale), .91, 1.67, white);
  }
  b.finish();
  b = new Parts(arrivals);
  hall([-69,119], [-44,131], 16, 12.3);
  hall([-37,112], [-37,134], 13, 13);
  sign(arrivals, 'International Arrivals', -30.14, 9.8, 123, 21, 2.25, PI / 2);
  // The high glass walkway reaches S Concourse, not the Link platform.
  const from = [-116, 140], to = [-37, 122];
  for (const [y, width, depth, color] of [[18,4.8,1.8,steel],[19.9,4.6,2.8,0x60889c],[21.55,5,.38,white]])
    b.beam([from[0],y,from[1]], [to[0],y,to[1]], width, depth, color);
  for (const [x,z] of [from,to]) b.box(x, 10.2, z, 5.7, 20.4, 6, 0xd4dadb);
  for (let i = 0; i <= 26; i++)
    b.box(-116 + 79 * i / 26, 19.9, 140 - 18 * i / 26, .16, 3.07, 4.89, white, 0, .22);
  b.finish();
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
    [8900,40,21,20,14,'DELTA'], [8902,76,32,20,14,'Maintenance']]) {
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
  b.box(-32, -.05, -12, 55, .12, 79, pavement);
  for (const x of [-31,-51]) {
    for (let z = -39; z < 26; z += 21) city.lot(x, .02, z, 0, rng);
    tree(b, x, 0, -52, 6 + rng() * 3, rng());
  }
  for (let i = -5; i <= 3; i++) {
    b.ball(-20, .54, i * 8, 1.12, .88, 4.15, 0x55774a);
    if (i % 2) tree(b, -20, 0, i * 8, 5.1, rng());
  }
  for (let z = -44; z <= 32; z += 4) {
    b.ball(13, .61, z, 1.77, 1.37, 2.86, 0x507043);
    if (z % 8 === 0) tree(b, 13, 0, z, 7.5 + rng() * 3.4, rng());
  }
  for (const z of [-26,-4,18]) parkedBus(b,-12.8,.09,z,0,z > 0);
  for (const z of [-39,-15,9]) city.lowRise(-90, 0, z, 0, 14, 18, z > 0 ? 3 : 1, false, rng());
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
    surface(root, ring, .096, 0x438caa);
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
  for (let i = 0; i < 50; i++) b.box(125 + 154 * rng(), .126, 273 + 23 * rng(), 1 + rng() * 3,
    .023, .093, 0x8ccee2);
  b.finish();
}

function neighborhood(root, cutaways, layout) {
  const b = new Parts(root), lots = new Buildings(root), rng = random(176);
  const building = (x,z,w,d,n,height,office = true) => {
    const block = group(root), city = new Buildings(block);
    city.lowRise(x,0,z,0,w,d,n,office,rng(),height);
    city.finish();
    if (x < 85) cutaways.push(block);
    return block;
  };
  const { at, angle } = layout;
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
    if (Math.abs(z - 372) < 15 || (x < 112 && z < 425)) continue;
    lots.house(x, 0, z, 0, 4.4 + rng() * 3, rng());
    tree(b, x - 5.1, 0, z + 5, 5 + 4 * rng(), rng());
  }
  for (let i = 0; i < 370; i++) {
    const z = -345 + rng() * 810, x = 94 + 104 * rng();
    if ((z > 64 && z < 343) || Math.abs(z - 372) < 14 || Math.abs(z - 3) < 8 ||
      Math.abs(z + 110) < 10 || Math.abs(z + 224) < 12 || z < -201) continue;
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
    if (z > -452 || (x > 133 && x < 170) || Math.abs(x - 7 - .65 * (z + 459)) < 20) continue;
    fir(b,x,0,z,7 + 10 * rng(),rng());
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
  for (const [x,z] of [[235,-374],[260,-347],[225,-163],[235,-143],[262,-153]]) {
    for (let i = 0; i < 4; i++) {
      const dx = x + i * 14;
      lots.house(dx,0,z,0,4.36 + rng() * 2.5,rng());
      fir(b,dx + 6.4,0,z - 5,8 + 4 * rng(),rng());
    }
  }
  lots.finish();
  b.finish();
}

function streetDetails(root, { at, angle }) {
  const b = new Parts(root), rng = random(170);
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
    b.ball(26.6,1.13,z,1.8,1.25,2.6,0x466c43);
    if (Math.abs(z + 26) > 5 && (z + 74) % 12 === 0) fir(b,26.6,0,z,8 + 5 * rng(),rng());
  }
  for (let z = 103; z < 162; z += 5) {
    b.ball(31, .69, z, 1.51, .99, 3.05, 0x4c703d);
    if (z % 10 === 3) tree(b,31,0,z,7.8 + rng() * 3.2,rng() * .55);
  }
  for (let z = -69; z < -8; z += 7) {
    b.ball(5, .62, z, 2.1, 1.28, 3.66, 0x4f7234);
    if (z < -44) tree(b,5,0,z,5.4 + rng() * 2.4,rng() * .56);
  }
  b.box(28.68,1.51,-9,.14,2.73,8.3,0x587584);
  b.box(29.25,2.99,-9,2.26,.17,8.56,white);
  b.box(29.33,.67,-9,.69,.18,6.45,steel);
  for (const z of [-13,-11,-9,-7,-5]) b.cyl(28.85,1.56,z,.074,2.89,steel);
  b.box(53, .065,-19,15,.18,36,0xbcbdb9);
  b.box(48.4,1.72,-10,.27,3.33,7.4,0x66828b);
  b.box(48.5,3.43,-10,2.6,.21,8.47,white);
  parkedBus(b,46.15,.17,-10,0,true);
  for (const [x,z,w,name] of [[37,3,14,'S 176th St'],[-28,174,19,'S 188th St'],[-32,233,14,'S 192nd St'],
    [-8,372,14,'S 200th St'],[26,372,14,'International Blvd'],[48,-110,14,'S 170th St']]) {
    for (const k of [-1,1]) {
      const sx = x + k * 8.3, sz = z + k * (w / 2 + 1);
      b.cyl(sx,3.12,sz,.116,6.32,steel);
      b.box(sx - 4.45*k,5.98,sz,9,.18,.19,steel);
      for (const d of [5.18,8.11]) {
        b.box(sx-d*k,5.42,sz,.43,1.1,.37,0xb28126);
        b.cyl(sx-d*k,5.72,sz + k*.198,.126,.048,0xe14725,PI/2);
      }
      sign(root,name,sx - k*2.26,5.52,sz + k*.19,3.86,.66,k > 0 ? 0 : PI,'#216a51');
      for (let i = -6; i <= 6; i++) b.box(x+i, .231, sz, .46, .026, 1.44, 0xe0e4dc);
    }
  }
  for (let marker = 8394; marker <= 8601; marker += 4) {
    for (const k of [-1,1]) {
      b.beam(at(marker,k*6.24,.37),at(marker+4,k*6.24,.37),.49,.8,0xaaa99d);
      b.beam(at(marker,k*6.24,.8),at(marker+4,k*6.24,.8),.26,.09,white);
      if (marker > 8426 && marker < 8470) continue;
      if (marker < 8426 || marker > 8582)
        b.ball(...at(marker,k*7.18,.53),.85,.79,1.76,rng() > .5 ? 0x637b38 : 0x688649);
      if (marker % 24 !== 18) continue;
      b.cyl(...at(marker, k*20.5,4.33),.079,8.8,steel);
      b.beam(at(marker,k*20.5,8.71),at(marker,k*18.5,8.91),.15,.13,gray);
    }
  }
  for (const [s,k] of [[8494,1],[8538,-1],[8570,1]]) {
    for (const u of [8,19.2]) b.cyl(...at(s,k*u,3.34),.124,6.72,steel);
    b.beam(at(s,k*8,6.48),at(s,k*19.2,6.48),.27,.23,steel);
    const board = group(root);
    board.position.set(...at(s, k*13.6, 5.94));
    board.rotation.y = angle(s) + (k > 0 ? PI : 0);
    b.box(...board.position,7.76,2.13,.19,steel,0,board.rotation.y);
    panel(board,roadSign('SEA',k < 0),0,0,.11,7.64,2.06);
  }
  for (const [z, x, label] of [[-354,110,'SR 518'],[-250,88,'International Blvd'],[-233,135,'S 160th St']]) {
    b.cyl(x,3.34,z,.091,6.92,steel);
    const board = group(root);
    board.position.set(x,6.22,z);
    b.box(x,6.22,z,7.9,1.78,.19,steel);
    panel(board, print(label,'#ffffff','#246650',512,113),0,0,.11,7.79,1.69);
  }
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
    b.ball(...at(m,-3.72,.64),1.06,.83,2.15,0x547242);
  }
  for (let z = 190; z <= 290; z += 24) {
    b.cyl(-42,5.1,z,.105,10.2,0x70645a);
    for (const x of [-42.2,-41.8]) {
      b.beam([x,10.1,z],[x,9.78,z+12],.028,.031,dark);
      b.beam([x,9.78,z+12],[x,10.1,z+24],.028,.031,dark);
    }
  }
  for (const z of [209,215,222,246,253,260,267,274]) {
    b.cyl(-43,2.9,z,.16,5.8,0x665544);
    b.ball(-43,6.24,z,1.78,4.52,1.86,0x84994c);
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

export function buildAirport(parent, route) {
  const root = stationFrame(parent, route, route.stops.find(st => st.code === 64));
  root.name = 'SeaTac corridor';
  const layout = airportLayout(route, root), { paths, bridges } = airportRoads(root, layout);
  const cutaways = [...bridges];
  const plot = name => {
    const part = group(root);
    part.name = name;
    cutaways.push(part);
    return part;
  };
  const ground = new Parts(root);
  ground.box(-3,-.74,40,735,.8,1010,0x8a9a6a);
  ground.box(-57,-.46,-56,130,.55,478,0x929891);
  ground.finish();
  const plane = airfield(group(root));
  terminal(group(root), plot('International Arrivals'));
  parkingGarage(plot('SEA parking garage'));
  garageApproach(group(root));
  controlTower(root, layout.at);
  cargo(plot('Cargo hangars'), layout);
  tukwilaLots(group(root), layout);
  rentalCenter(plot('Rental car facility'));
  angleGarage(plot('Angle Lake garage'));
  lakes(group(root));
  neighborhood(group(root),cutaways,layout);
  streetDetails(group(root),layout);
  root.updateMatrixWorld(true);
  const count = paths.reduce((n,p) => n + p.cars, 0);
  return { root, paths, cutaways, plane, vehicles: new Parts(root,lit,true,count * 8) };
}
