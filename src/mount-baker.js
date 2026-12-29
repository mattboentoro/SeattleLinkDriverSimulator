import { PI, Parts, panel, stairs, unlit } from './gfx.js';
import { stationCover } from './district-roads.js';
import { INNER } from './roads.js';
import { paintedSteel, stationGlass, stationTile } from './surfaces.js';
import { columnHardware, downspout, stripLight } from './station-details.js';

const steel = 0x252c31, silver = 0xaeb9bb, stone = 0xb7b6af, brick = 0x9b503b;
const plaza = .09;

function median(base,h) {
  const b = base.layer(paintedSteel);
  base.box(0,h-.11,0,1.24,.26,80,0x999b96);
  for (let z=-39; z<=39; z+=1.5) {
    b.box(0,h+.55,z,.075,1.08,.084,steel);
    b.box(0,h+.05,z,.19,.074,.21,steel);
  }
  for (let i=1; i<=9; i++) b.box(0,h+.12*i,0,.051,i===9 ? .069 : .022,78,steel);
  // The center poles carry both contact wires, independently of the roofs.
  for (const z of [-32,0,32]) {
    b.cyl(0,h+3.62,z,.128,7.24,0x45545d);
    b.cyl(0,h+.39,z,.178,.78,steel);
    b.rod([0,h+7.21,z],[0,h+7.86,z-.23],.082,0x55787c);
    b.box(0,h+6.17,z,7.96,.075,.081,silver);
    for (const k of [-1,1]) {
      b.rod([0,h+4.88,z],[k*3.26,h+6.17,z],.047,silver);
      b.rod([k*1.71,h+5.55,z],[k*3.55,h+5.55,z],.026,steel);
      for (const x of [1.83,1.93,2.03]) b.cyl(k*x,h+5.55,z,.066,.043,steel,0,0,PI/2);
    }
  }
}

function glazing(b,x,bottom,top,start,end) {
  const y = (bottom+top)/2, z = (start+end)/2, length = end-start;
  b.layer(stationGlass).box(x,y,z,.05,top-bottom,length,0xb7d6dc);
  const count = Math.round(length/1.35);
  for (let i=0; i<=count; i++) b.box(x,y,start+length*i/count,.093,top-bottom,.053,silver);
  for (let v=bottom; v<top; v+=1.07) b.box(x,v,z,.098,.051,length,silver);
}

function canopy(frame,side,h,k) {
  const b = new Parts(stationCover(frame),paintedSteel,true);
  const x = k*8.86, floor = h+.523, lamps = b.layer(unlit);
  glazing(side,x,floor+.28,h+4.52,-38,-19);
  glazing(side,x,floor+.28,h+4.52,16,38);
  side.box(x,h+4.55,0,.27,.33,76.24,steel);
  b.box(k*8.22,h+4.42,0,.39,.25,76.2,steel);
  stripLight(b,k*8.22,h+4.25,0,76);
  downspout(side,k*8.58,floor,26,h+4.52);

  // The glass sits toward the north end. The exposed cantilevers
  // continue the same row of hooded lights beyond the glazing.
  for (let z=-38; z<=38; z+=4) {
    if (z!==-18) { // Clear the lift doors.
      side.box(x,h+2.55,z,.21,4.19,.25,steel);
      columnHardware(side,x,floor,z,h+4.29);
    }
    b.beam([x,h+4.47,z],[k*4.66,h+5.06,z],.114,.24,steel);
    b.beam([x,h+4.63,z],[k*4.66,h+5.16,z],.245,.069,steel);
    b.beam([x,h+4.28,z],[k*4.66,h+4.97,z],.211,.052,steel);
    b.ball(k*4.53,h+5.03,z,.275,.124,.151,steel);
    lamps.box(k*4.49,h+4.939,z,.32,.051,.213,0xfff2ce);
    if (z < -26 || z >= 14) continue;
    b.layer(stationGlass).box(k*6.84,h+4.96,z+2,4.18,.072,3.99,0xc3e7e7,0,0,-k*.126);
    b.box(k*6.84,h+4.96,z+2,4.21,.093,.069,silver,0,0,-k*.126);
  }
  for (let i=0; i<=4; i++) b.box(k*(4.77+i*1.035),h+5.223-i*.131,-6,.074,.105,40.15,silver);
  // The two hanger rails meet the standard 4.53 m sign mounts.
  for (const u of [6.935-1.04,6.935+1.04]) {
    b.box(k*u,h+4.62,-6,.163,.21,40.15,steel);
    for (let z=-26; z<=14; z+=4) b.box(k*u,h+4.78,z,.099,.31,.112,steel);
  }
  b.finish();
}

function access(base,b,h,k) {
  const floor = h+.523, rise = floor-plaza, head = 11.5, toe = head-rise*1.63;
  const wall = base.layer(stationTile), glass = b.layer(stationGlass);
  // The stair and up escalator run outside the viaduct, not through its slab.
  for (const u of [9.5,10.69]) stairs(base,k*u,head,rise,1.1,-1,plaza);
  base.beam([k*10.1,floor-.27,head],[k*10.1,plaza-.27,toe],2.43,.32,stone);
  for (const u of [8.95,10.05]) {
    base.beam([k*u,floor+.42,head],[k*u,plaza+.42,toe],.13,.76,silver);
    base.beam([k*u,floor+.94,head],[k*u,plaza+.94,toe],.14,.105,steel);
  }
  const course = (rise-.32)/28;
  for (let i=0; i<28; i++) {
    const length = (head-toe)*(1-(i+.5)/28);
    wall.box(k*11.45,plaza+(i+.5)*course,head-length/2,.21,course,length,brick);
  }
  base.beam([k*11.45,floor-.26,head],[k*11.45,plaza-.26,toe],.29,.35,stone);
  wall.box(k*10.17,(floor-.32)/2,13.75,2.77,floor-.32,4.5,brick);
  base.box(k*10.17,floor-.16,13.75,2.78,.32,4.5,stone);
  wall.box(k*9.18,(h+4.52)/2,-35,.49,h+4.52,5.44,brick);
  for (const [a,c] of [[-40,-19],[-16,head],[14,40]]) {
    base.box(k*8.8,floor+.139,(a+c)/2,.21,.28,c-a,stone);
    for (let i=0; i<6; i++) b.box(k*8.81,floor+.38+i*.147,(a+c)/2,.072,.04,c-a,steel);
  }
  for (const z of [-39.85,39.85]) {
    for (let i=1; i<=8; i++) b.box(k*6.96,floor+i*.14,z,3.77,.037,.049,steel);
    for (const u of [5.14,6.46,7.64,8.81]) b.box(k*u,floor+.57,z,.09,1.16,.092,steel);
  }
  glazing(b,k*11.35,plaza,h+4.64,-16,16);
  b.box(k*10.1,h+4.65,0,2.69,.18,32.14,steel);
  for (let z=-16; z<=16; z+=8) b.box(k*11.37,(h+4.65)/2,z,.2,h+4.65,.23,steel);
  glass.box(k*10.1,floor+2.03,16,2.53,4.06,.068,0xafced6);
  for (let i=1; i<5; i++) b.box(k*10.1,floor+i,16,2.53,.056,.093,silver);
  for (const u of [8.86,10.1]) b.box(k*u,floor+2.03,16,.08,4.06,.1,steel);
  if (k<0) {
    // Original colored ribbons across the west stair glass.
    const colors = [0x238977,0xf4c42e,0xd26325,0x793b51];
    for (const [j,color] of colors.entries()) {
      const at = i => [-11.31+j*.009,h+2.57+.81*Math.sin(i*.18+j*.67)+.23*Math.sin(i*.36),i-16];
      for (let i=0; i<32; i++) b.layer(unlit).beam(at(i),at(i+1),.009,.26+.18*Math.cos(i*.29+j),color);
    }
    for (const [i,color] of [0x2559b4,0x1e994c,0xf5cb22].entries())
      b.layer(unlit).box(-10.1,floor+1.38+i*.52,15.955,2.32,.34,.014,color,0,0,(i-1)*.38);
  }
}

function elevator(b,h,k) {
  const lift = k*10.08, top = h+6.12, floor = h+.523;
  b.layer(stationGlass).box(lift,top/2,-17.5,2.42,top,2.94,0x96bed0);
  for (const z of [-19,-16]) for (const u of [8.87,11.29])
    b.box(k*u,top/2,z,.143,top,.145,steel);
  b.box(k*11.29,top/2,-17.5,.12,top,.09,steel);
  for (const y of [plaza,3.4,6.7,floor,h+3.3,h+4.64,h+5.37,top])
    b.box(lift,y,-17.5,2.61,.138,3.14,steel);
  for (const z of [-18,-17]) b.box(k*8.84,floor+1.18,z,.129,2.36,.98,silver);
  for (const u of [9.58,10.58]) b.box(k*u,plaza+1.18,-19,.98,2.36,.12,silver);
  b.layer(unlit).box(lift,h+5.36,-17.5,2.32,1.46,2.86,0xd5e6eb);
}

export function mountBakerStation(frame,base,h,name,icon) {
  median(base,h);
  base.box(0,plaza-.08,0,2*INNER,.16,78,0xb9b2a7);
  for (let z=-36; z<=36; z+=4) base.box(0,plaza,z,2*INNER,.014,.102,0xeee7da);
  for (const z of [-32,-12,10,32]) {
    base.box(0,h-2.24,z,17.84,.82,1.68,stone);
    for (const k of [-1,1]) {
      base.box(k*6.71,(h-2.62)/2,z,1.15,h-2.62,1.29,stone);
      base.layer(stationTile).box(k*7.31,(h-2.62)/2,z,.43,h-2.62,1.37,brick);
    }
  }
  // Keep the entrance plaza open beneath the guideway.
  base.box(0,h-2.26,-22,16.92,.29,18.36,0xe38542);
  // Only the canopies cut away. The glazed lift and stair enclosure
  // remain visible from the street, even when looking through them.
  const side = base.layer(paintedSteel);
  for (const k of [-1,1]) {
    base.box(k*7.32,h-.934,0,3.2,.49,80,stone);
    base.box(k*8.9,h-.46,0,.13,.55,80,0x969895);
    base.box(k*(INNER+.32),plaza-.08,-1.5,.64,.16,35.4,stone);
    canopy(frame,side,h,k);
    access(base,side,h,k);
    elevator(side,h,k);
    for (const z of [-28,-22,-16]) {
      const x = k*3.34;
      base.cyl(x,h-3.13,z,.063,1.49,steel);
      for (const dx of [-.42,.42]) side.rod([x,h-3.29,z],[x+dx,h-3.91,z],.024,silver);
      base.cyl(x,h-3.91,z,.53,.13,steel);
      base.layer(unlit).cyl(x,h-4.02,z,.45,.116,0xffdf94);
      base.cyl(x,h-4.11,z,.35,.072,steel);
    }
    base.box(k*8.82,3.94,-25.5,4.21,.19,11.77,steel);
    base.box(k*10.54,3.2,-25.5,.17,1.31,7.47,steel);
    panel(frame,name,k*10.64,3.2,-25.5-k*.66,5.86,1.17,k*PI/2);
    if (icon) panel(frame,icon,k*10.64,3.2,-25.5+k*2.95,1.17,1.17,k*PI/2);
    for (const z of [-30.95,-20.05]) base.box(k*9.87,1.97,z,.21,3.94,.21,steel);
    for (const x of [4.35,5.48]) {
      base.box(k*x,1.23,-30.87,1.07,2.34,.79,0x344855);
      base.layer(unlit).box(k*x,1.57,-30.46,.69,.53,.04,0x9ac3d9);
      base.box(k*x,.95,-30.42,.69,.18,.16,silver);
    }
  }
}
