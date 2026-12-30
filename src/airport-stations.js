import { Matrix4 } from 'three';
import { PI, Parts, panel, random, stairs } from './gfx.js';
import { STREET_Y } from './roads.js';
import { stationFrame } from './airport-roads.js';
import { bridge, glazing, paintedSteel, stationGlass } from './surfaces.js';
import { bench, columnHardware, downspout, stripLight } from './station-details.js';

const steel = 0x566972, white = 0xecf0ee, concrete = 0xb9b9af, dark = 0x253946, silver = 0xb9c4c9;
export const SEA_WALK = 6.72;

function walkway(b, windows, x, z, endX, endZ) {
  const length = Math.hypot(endX - x, endZ - z), count = Math.ceil(length / 4);
  b.transform = windows.transform = new Matrix4().makeRotationY(Math.atan2(endX - x, endZ - z))
    .setPosition((x + endX) / 2, SEA_WALK, (z + endZ) / 2);
  b.box(0, -.29, 0, 4.05, .58, length, concrete);
  b.box(0, 3.27, 0, 4.18, .24, length, 0xc2cdd1);
  for (const k of [-1, 1]) {
    const side = 1.88 * k;
    windows.box(side, 1.6, 0, .06, 3.15, length, 0x88aec2);
    b.box(side, .41, 0, .2, .87, length, 0x62727c);
    b.box(side, 1.12, 0, .18, .085, length, steel);
    for (const y of [.04, 3.11]) b.box(side, y, 0, .27, .23, length, white);
    for (let i = 0; i < count; i++) {
      const a = length * (i / count - .5), c = a + length / count;
      b.box(side, 1.57, a, .22, 3.24, .21, white);
      b.beam([side, i % 2 ? .1 : 3.1, a], [side, i % 2 ? 3.1 : .1, c], .16, .18, white);
    }
  }
  b.transform = windows.transform = null;
}

function mezzanine(frame, b, windows, h, width, deck, name) {
  const span = h - deck - 1.38;
  b.box(0, deck - .46, 0, width, .92, 62, concrete);
  b.box(0, h - 1.07, 0, width, .62, 65, concrete);
  b.box(0, deck + span / 2, 0, width - 3.5, span, 54, 0x446475);
  for (const k of [-1, 1]) {
    const x = k * (width / 2 - .18);
    windows.box(x, deck + span / 2, 0, .09, span, 61, 0x89b4cc);
    for (let z = -30; z <= 30; z += 2.5) b.box(x, deck + span / 2, z, .135, span, .087, white);
    for (const y of [.58, 2.86, 3.42, span - .35]) b.box(x, deck + y, 0, .12, .11, 61.1, steel);
    for (const z of [-30, -15, 0, 15, 30]) {
      b.cyl(k * (width / 2 - 1.33), (deck - .85) / 2, z, .79, deck - .71, concrete);
      b.box(x - .34 * k, (h + deck - .74) / 2, z, .73, h - deck - .62, .86, concrete);
    }
    b.box(x, deck + 3.56, 0, 1.91, .16, 61, 0x9ca7a8);
    panel(frame, name, x + .12 * k, deck + 1.94, k * 7, 8.1, 1.65, k * PI / 2);
  }
  for (const z of [-33, 33]) b.box(0, h - 1.84, z, width - 1.2, 1.41, 2.71, concrete);
}

function airportStation(frame, b, windows, up, h, name) {
  mezzanine(frame, b, windows, h, 14.4, SEA_WALK, name);
  walkway(b, windows, -6.6, -2, -42, 12);
  walkway(b, windows, 6.6, -26, 51, -26);
  // Keep the Level 4 landing with the walkway, even when the camera
  // cuts through the rest of the garage.
  b.box(-43.1,8.3,12.5,6,16.6,6.15,0x507286);
  b.box(-43.1,16.8,12.5,6.44,.51,6.45,white);
  b.layer(glazing).box(-40.06,8.3,12.5,.11,16.3,5.83,0x538297);
  b.box(-40,SEA_WALK-.24,12.5,4.8,.47,5.68,concrete);
  for (const side of [-1,1]) b.box(-39.98,8.29,12.5+side*2.81,.2,16.54,.29,white);
  b.box(-39.87,SEA_WALK+1.52,12.5,.16,2.92,3.31,dark);
  b.box(-39.8,SEA_WALK+3.18,12.5,1.18,.2,4.74,white);
  b.box(51, SEA_WALK / 2, -26, 4.74, SEA_WALK, 4.96, concrete);
  b.box(51, SEA_WALK + 1.53, -26, 4.46, 3.12, 4.96, 0x47677a);
  b.box(51, SEA_WALK + 3.31, -26, 5.53, .3, 5.94, white);
  b.layer(glazing).box(51,SEA_WALK*.5,-23.47,4.35,SEA_WALK,.16,0x597d8d);
  for (const k of [-1,1]) {
    b.box(51+k*2.27,5.12,-23.4,.22,10.39,.24,white);
    b.box(51+k*1.39,.14,-11,.24,.34,3.88,white);
  }
  stairs(b, 51, -23.6, SEA_WALK, 2.68, 1);
  panel(frame, name, 53.42, 4.7, -26, 4.7, 1.04, PI / 2);
  // Open switchback stairs and splayed concrete bents at the two ends.
  for (const k of [-1, 1]) {
    for (const side of [-1, 1]) {
      b.beam([side * 3.9, 0, k * 33], [side * 5.75, h - 1.3, k * 33], 1.1, 1.45, concrete);
      for (const z of [31.8, 38.6]) b.box(side * 1.7, (h - 1.5) / 2, k * z, .16, h - 1.5, .16, dark);
    }
    const rise = SEA_WALK / 2;
    for (let i = 0; i <= 4; i++) {
      const near = i % 2 === 0;
      const y = i * rise;
      b.box(0, y - .09, k * (near ? 31.7 : 38.57), 3.56, .22, 1.61, steel);
      // stairs() starts at the upper landing and descends toward this one.
      const top = near ? 32.4 + rise * 1.63 : 32.4;
      if (i < 4) stairs(b, near ? -.85 : .85, k * top, rise, 1.54, near ? -k : k, y);
      if (!near) for (const height of [.49, .93]) b.box(0, y + height, k * 39.26, 3.46, .068, .066, dark);
    }
  }
  for (const side of [-1, 1]) {
    const x = side * 5.79;
    for (let z = -36; z < 36; z += 3) {
      b.box(x, h + 1.19, z, .09, 2.57, .09, steel);
      windows.box(x, h + 1.18, z + 1.5, .047, 2.49, 2.98, 0x98bfd8);
    }
    b.box(x, h + 2.47, 0, .12, .11, 72, white);
    // Two rising white trusses carry the island roof from the ends,
    // leaving the platform center and both catenaries clear.
    const upper = z => [side * 1.96, h + 5.35 + .135 * Math.abs(z), z];
    const lower = z => [side * 1.96, h + 5, z];
    for (let z = -36; z < 36; z += 4.5) {
      const end = z + 4.5;
      up.beam(upper(z), upper(end), .24, .24, white);
      up.beam(upper(z), lower(z), .15, .15, white);
      up.beam(z < 0 ? lower(z) : upper(z), z < 0 ? upper(end) : lower(end), .14, .14, white);
      up.box(side*1.96,h+5.15,z,.32,.51,.46,steel);
      for (const k of [-1,1]) up.cyl(side*1.96,h+5.24,z+k*.14,.036,.365,white,0,0,PI/2);
    }
    for (const k of [-1, 1]) {
      up.beam(upper(k * 36), lower(k * 32), .25, .21, white);
      up.beam([side * 6.23, h - .13, k * 32], [side * 6.71, h + 7.84, k * 32], .37, .45, white);
      up.beam([side * 6.71, h + 7.84, k * 32], upper(k * 32), .33, .32, white);
    }
    up.box(side * 1.96, h + 4.95, 0, .28, .42, 73, white);
    stripLight(up,side*1.78,h+4.66,0,71);
    downspout(up,side*6.45,h-.13,32,h+7.72);
    bench(b,0,h+.523,side*5.86);
    b.box(0, h + .57, 11 * side, 1.32, .11, 7.4, dark);
    for (let i = 0; i < 13; i++) {
      b.box(0,h+.62,side*(7.63 + i * .56),1.12,.04,.079,0x9caaa7);
    }
    for (const k of [-1, 1]) {
      b.box(k * .62, h + 1, 11 * side, .12, .91, 7.4, steel);
      b.box(k * .62, h + 1.52, 11 * side, .16, .13, 7.4, dark);
    }
  }
  for (const z of [-32, 32]) for (const k of [-1,1])
    up.beam([-1.95 * k,h+9.68,z - 2], [1.95 * k,h+9.68,z + 2], .1, .12, white);
  up.box(0, h + 4.98, 0, 4.16, .25, 73, 0x86999e);
  for (let z = -36; z <= 36; z += 3) up.box(0, h + 4.8, z, 4.19, .16, .12, steel);
}

function tukwila(frame, b, windows, up, h, name) {
  mezzanine(frame, b, windows, h, 18.2, 7.8, name);
  const gold = 0xe8b544;
  for (const k of [-1, 1]) {
    const x = k * 8.94;
    b.box(k * 4.4, (h - 1.45) / 2, 33, 1.6, h - 1.31, 1.6, concrete);
    b.box(k * 4.4, (h - 1.45) / 2, -33, 1.6, h - 1.31, 1.6, concrete);
    b.box(x, h + .7, 0, .25, 1.14, 77, steel);
    windows.box(x, h + 3.54, 0, .08, 5.88, 67, 0x78b1cd);
    for (let z = -33; z <= 33; z += 3) b.box(x, h + 3.72, z, .14, 6.37, .14, white);
    for (let z = -30; z < 30; z+=6) for (const dir of [-1,1])
      b.beam([x+k*.13,h+1.14,z+3+3*dir],[x+k*.13,h+6.77,z+3-3*dir],.135,.17,gold);
    for (const y of [1.22, 3.99, 6.77]) b.box(x, h + y, 0, .23, .15, 67, white);
    const a = z => [0, h + 7.23, z], tip = z => [k * 11.7, h + 9.42, z];
    up.box(k * 5.85, h + 8.33, 0, 11.91, .24, 67, 0xe5e4d9, 0, 0, k * .185);
    up.box(k * 11.7, h + 9.42, 0, .28, .41, 67.2, white);
    stripLight(up,k*6.75,h+8.19,0,64);
    downspout(up,x+k*.26,h+.523,-24,h+8.79);
    for (const z of [-16,12]) bench(b,k*7.99,h+.523,z);
    for (let z = -32; z <= 32; z += 8) {
      up.beam(a(z), tip(z), .24, .44, steel);
      up.beam([x, h + .25, z], [x, h + 8.9, z], .36, .38, white);
      up.beam([x, h + 5.82, z], [k * 6.34, h + 8.28, z], .19, .2, white);
      up.beam([x, h + 5.82, z], tip(z), .18, .18, white);
      columnHardware(up,x,h+.523,z,h+5.82);
      if (z<32) {
        up.beam([x,h+8.87,z],[k*4.62,h+8.04,z+8],.09,.09,white);
        up.beam([x,h+8.87,z+8],[k*4.62,h+8.04,z],.09,.09,white);
      }
    }
    b.box(k * 6.2, 4.04, 26, 3.42, 8.1, 5.3, 0x527181);
    for (const dx of [-1.7, 1.7]) b.box(k * 6.2 + dx, 4.1, 26, .23, 8.45, 5.76, gold);
    for (let i = -2; i <= 2; i++) b.box(k * 7.98, 4.06, 26 + i * 1.27, .14, 8.16, .1, steel);
    for (let i = 1; i <= 4; i++) b.box(k * 7.98, 1.84 * i, 26, .14, .12, 5.48, white);
    stairs(b, k * 6.2, 23.5, 7.8, 2.3, -1);
  }
  b.box(-8.6, .14, 0, 4.35, .26, 72, 0xc5c4b9);
  for (let z = -23; z <= 18; z += 8) {
    b.cyl(-8.5, 1.85, z, .14, 3.5, dark);
    b.box(-8.7, 3.52, z, 3.85, .13, 6.4, white);
    for (const k of [-1, 1]) b.beam([-8.5, 2.6, z], [-8.5 + 1.86 * k, 3.7, z], .17, .23, gold);
    b.box(-8.4, .73, z, .62, .15, 3.8, steel);
  }
}

function angleLake(frame,b,windows,up,h,name) {
  for (const k of [-1, 1]) {
    const z = 21 * k;
    b.box(0, h / 2 - .5, z, 6.42, h - .95, 6.68, 0x73665d);
    for (const side of [-1,1]) {
      const x = side*3.32;
      b.layer(glazing).box(x,h/2-.51,z,.18,h-1.03,5.87,0x4b7685);
      for (let j=-2;j<=2;j++) b.box(x+side*.11,h/2-.5,z+j*1.41,.115,h-.99,.11,silver);
      for (const y of [.26,2.56,3.59,5.49,7.39]) b.box(x+side*.12,y,z,.14,.095,5.96,steel);
      b.box(side*4.72,3.74,z,3.03,.18,7.16,steel);
      panel(frame,name,side*3.53,3.04,z,4.85,.91,side*PI/2);
      b.box(side*3.51,1.36,z,.1,2.57,2.91,dark);
      for (const leaf of [-1,1]) {
        b.layer(glazing).box(side*3.58,1.34,z+leaf*.69,.05,2.39,1.28,0x658c9c);
        b.box(side*3.64,1.26,z+leaf*.17,.066,.69,.065,silver);
      }
      windows.box(side*5.87,h+1.19,k*19.72,.06,2.41,39.25,0x97c2d5);
      b.box(side*5.87,h+2.44,k*19.72,.15,.11,39.4,silver);
      for (let j=0;j<=13;j++) b.box(side*5.87,h+1.14,k*(.12+j*3),.14,2.49,.087,steel);
    }
    b.box(3.36,h-2.65,z,.22,2.47,5.81,white);
    for (const dz of [-2.24,2.24]) b.box(5.4,.29,z+dz,3.53,.42,.17,steel);
    for (const dx of [-3.08, 3.08]) b.box(3.32, h / 2 - .5, z + dx, .28, h - .95, .49, concrete);
    const rise = h-2.14;
    for (const x of [-1.39,1.39]) {
      stairs(b,x,24.2*k,rise,2.24,k,.11);
      b.beam([x,rise-.1,24.2*k],[x,-.1,(24.2+rise*1.63)*k],2.42,.35,concrete);
    }
    // Two separate wave canopies with an open bay over S 200th.
    for (const side of [-1,1]) {
      up.box(side*1.46,h+4.35,k*23,.26,.16,32,steel);
      stripLight(up,side*1.46,h+4.212,k*23,31.9);
    }
    for (const v of [10,24.6]) bench(b,0,h+.523,k*v);
    const edge = (j,x) => [x,h+5.01-.32*Math.cos(j*3*PI/16),k*(7+j)];
    for (let i=0;i<32;i+=.5) {
      up.beam(edge(i,0),edge(i+.5,0),4.53,.167,0xd8e0e1);
      for (const x of [-2.23,2.23]) up.beam(edge(i,x),edge(i+.5,x),.14,.235,steel);
      if (i%2===0) {
        const y = edge(i,0)[1], v = k*(7+i);
        up.box(0,y-.12,v,4.52,.128,.086,white);
        for (const x of [-1.46,1.46]) up.box(x,(h+4.35+y)/2,v,.087,y-h-4.31,.083,steel);
      }
      if (i%8===6) {
        const v = k*(7+i);
        up.box(0,h+2.6,v,.25,4.16,.25,steel);
        columnHardware(up,0,h+.523,v,h+3.6);
        if (i===6) downspout(up,.2,h+.523,v,h+4.6);
        for (const x of [-1.91,1.91]) up.beam([0,h+3.6,v],edge(i,x),.14,.12,white);
      }
    }
    for (const x of [-1.04,1.04]) {
      up.box(x,h+5.53,k*23,.081,.109,30.13,silver);
      for (const i of [4,12,20,28]) {
        const [u,y,v] = edge(i,x);
        up.box(u,(h+5.53+y)/2,v,.08,h+5.53-y,.11,silver);
      }
    }
    for (let i=0;i<30;i++) up.box(0,h+5.625,k*(8.5+i),2.53,.085,.953,0x34526d);
    // Curved steel end frames carry the suspended discs above S 200th.
    for (const side of [-1,1]) {
      const arc = t => [side*(.57+t*.92),h+.54+t*5.68,k*(8.48-1.61*t-.82*Math.sin(PI*t))];
      for (let j=0;j<8;j++) up.beam(arc(j/8),arc((j+1)/8),.14,.18,steel);
    }
    for (const z of [10,33]) up.box(0,h+4.35,k*z,3,.11,.11,steel);
    up.box(0,h+4.35,k*4,2.53,.11,.11,steel);
    for (const x of [-1.2,1.2]) up.cyl(x,h+5.235,k*4,.03,1.77,steel);
    up.box(0,h+6.16,k*6.9,3.16,.16,.16,steel);
  }
  const rng = random(118);
  const hues = [0xc32524,0xe85734,0xf39551,0xffdd98,0xfff0d9,0xf9f7f1];
  for (let row=-3;row<=3;row++) {
    const x = row*.4;
    up.box(x,h+6.12,0,.042,.043,13.87,steel);
    for (let i=-20;i<=20;i++) {
      const z = i*.313+row*.043, count = Math.round(6-2.7*(z/6.5)**2-Math.abs(row)*.4+rng());
      up.cyl(x,h+6.11-count*.156,z,.008,count*.312,steel);
      for (let j=0;j<count;j++) {
        const shade = Math.floor((1-j/count)*3.9+rng()*2);
        up.cyl(x,h+5.93-j*.312,z,.118,.017,hues[shade],PI/2,rng()*PI);
      }
    }
  }
}

export function airportPlatform(root, roof, route, stop, name) {
  const frame = stationFrame(root, route, stop), cover = stationFrame(roof, route, stop);
  const b = new Parts(frame,bridge,true), up = new Parts(cover,paintedSteel,true), windows = new Parts(frame,stationGlass);
  const h = route.height(stop.s) - STREET_Y;
  if (stop.code === 63) tukwila(frame, b, windows, up, h, name);
  if (stop.code === 64) airportStation(frame, b, windows, up, h, name);
  if (stop.code === 65) angleLake(frame, b, windows, up, h, name);
  b.finish();
  up.finish();
  windows.finish();
}
