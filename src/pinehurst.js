import { PI, Parts, panel, random, stairs, surface, unlit } from './gfx.js';
import { stationCover } from './district-roads.js';
import { asphalt, glazing, masonry, paintedSteel, stationGlass } from './surfaces.js';
import { columnHardware, downspout, stripLight } from './station-details.js';
import { shrub, tree, woodland } from './vegetation.js';
import { jacksonPonds } from './extension-data.js';
import { lake } from './water.js';

const blue = 0x138bb8, steel = 0x354957, white = 0xe8edeb, silver = 0xabb8bc;

// The stairs are outside the two side platforms, inside separate sloping
// glass enclosures. Leave the center open from the north to the south plaza.
export function pinehurstStation(frame,h,name,icon) {
  const base = new Parts(frame,masonry,true);
  base.box(0,.018,0,22.14,.14,69.7,0xc1b9af);
  for (let i=-5; i<=5; i++) base.box(0,.094,i*6.18,22,.016,.069,0x8a9093);
  for (const k of [-1,1]) {
    const side = new Parts(stationCover(frame),paintedSteel,true);
    const x = k*7.04;
    side.box(x,h+4.62,0,4.94,.23,76,0xc7d0ce);
    side.box(k*9.48,h+4.44,0,.15,.49,76,white);
    side.box(k*4.64,h+4.44,0,.21,.31,76,steel);
    stripLight(side,k*5.74,h+4.31,0,74);
    downspout(side,k*8.49,h+.523,32,h+4.49);
    for (let i=-6; i<=6; i++) {
      const z = Math.abs(i)===5 ? Math.sign(i)*32 : i*6.28;
      side.box(k*8.66,h+2.37,z,.16,4.48,.17,steel);
      columnHardware(side,k*8.66,h+.523,z,h+3.21);
      side.beam([k*8.66,h+3.21,z],[k*5.12,h+4.53,z],.14,.18,silver);
      side.box(x,h+4.44,z,4.84,.18,.12,steel);
      if (i===6 || Math.abs(z+3.14)>23) continue;
      side.layer(stationGlass).box(k*8.72,h+2.43,z+3.14,.08,3.81,6.2,0x8fb3c1);
      for (let j=1; j<4; j++) side.box(k*8.72,h+2.44,z+j*1.57,.12,3.84,.068,silver);
    }
    side.finish();
    for (const end of [-1,1]) {
      const side = new Parts(stationCover(frame),paintedSteel,true);
      const lift = 9.96*k, z = end*29.67;
      side.box(lift,(h+4.34)/2,z,2.68,h+4.34,4.71,blue);
      side.box(lift,h+4.59,z,3.29,.26,5.26,white);
      side.box(k*8.97,h+.29,z,2.3,.46,4.65,silver);
      side.layer(glazing).box(k*11.34,h*.54,z,.089,h,3.86,0x306079);
      for (let i=-2; i<=2; i++) side.box(k*11.42,h*.54,z+i*.96,.066,h,.058,silver);
      for (let i=1; i<=7; i++) side.box(k*11.42,i*1.33,z,.078,.08,3.96,silver);
      const start = 8.14, length = (h+.43)*1.63;
      stairs(side,lift,end*start,h+.43,2.14,end,.09);
      side.box(k*9.31,h+.3,end*7.18,3.54,.43,2.23,white);
      const cap = (d,u) => [k*(9.96+u),h+4.38-(h+.43)*d,end*(start+length*d)];
      side.beam(cap(0,0),cap(1,0),3.13,.23,white);
      for (let j=0; j<10; j++) {
        const a = j/10, c = (j+1)/10;
        side.beam(cap(a,1.4),cap(c,1.4),.17,.27,silver);
        const [u,y,v] = cap(a,1.32);
        side.box(u,y*.5,v,.13,y,.089,white);
        const high = cap(c,1.32)[1];
        side.layer(stationGlass).box(u,high*.5,v+end*length/20,.083,high,length/10,0x699cb6);
      }
      const wall = end*17.23;
      base.box(k*8.43,2.54,wall,.47,5.2,20.04,0xba9382);
      base.box(k*8.43,5.96,wall,.42,1.74,20.04,steel);
      for (let j=-11; j<=11; j++) base.box(k*8.17,5.97,wall+j*.86,.16,1.8,.13,silver);
      // A repeating geometric tile band, with different colors at each entry.
      const band = end>0 ? 0x16759d : 0x69933d;
      for (let j=-7; j<=7; j++) {
        const v = wall+j*1.3;
        base.box(k*8.14,1.77,v,.14,3,1.28,band);
        const color = [0xe8b64b,0xe87436,0x83c4ad][(j+7)%3];
        base.box(k*8.04,1.9,v,.087,.78,.78,color,PI/4);
        base.box(k*8.05,1.03,v,.09,.79,.17,color);
        base.box(k*8.03,2.64,v,.09,.18,.89,color);
      }
      for (const d of [-1,1]) {
        base.box(k*5.89+d*.57,1.28,end*29.2,1.07,2.39,.83,steel);
        base.layer(unlit).box(k*5.89+d*.57,1.63,end*29.63,.71,.64,.04,0x93c4d6);
      }
      base.box(k*5.89,2.68,end*29.2,2.81,.22,1.44,blue);
      side.finish();
    }
  }
  for (const k of [-1,1]) {
    base.box(0,5.07,k*32,7.93,1.14,.22,steel);
    panel(frame,name,0,5.07,k*32.13,7.74,1.04,k<0 ? PI : 0);
    for (const x of [-2.93,2.93]) base.box(x,6.92,k*32,.1,2.61,.1,steel);
    if (icon) {
      base.box(10.24,3.1,k*33.15,1.79,6.24,.29,steel);
      panel(frame,icon,10.24,5.21,k*33.32,1.49,1.49,k<0 ? PI : 0);
    }
    for (let j=-4; j<=4; j++) base.cyl(j*1.67,.71,k*34.2,.086,1.26,silver);
  }
  base.finish();
}

function jacksonPark(frame,b,rng) {
  const turf = 0x638545, sand = 0xd3c692;
  surface(frame,[[25,-263],[202,-283],[247,-254],[247,-154],[187,-146],
    [174,-101],[30,-99],[25,-122]],.018,0x527943);
  const path = [[11,-65],[12,-81],[14.6,-88],[14.6,-98]];
  for (let i=1; i<path.length; i++) {
    const [x,z] = path[i-1], [u,v] = path[i];
    b.beam([x,-.25,z],[u,-.25,v],3.16,.64,0xa59979);
  }
  for (const [x,z,w,d,a] of [[44,-218,17,83,.09],[77,-220,22,88,-.11],
    [112,-211,22,96,.08],[151,-213,24,81,-.16],[195,-218,25,86,.12],
    [43,-142,16,54,.18],[88,-135,15,50,-.52],[144,-130,17,43,.62]]) {
    const k = x%2 ? 1 : -1, end = z+k*d*.45;
    b.box(x,.037,z,w,.031,d,turf,0,a);
    const u = x+k*d*.45*Math.sin(a);
    b.cyl(u,.064,end,w*.56,.057,0x8fa759);
    b.cyl(u,.99,end,.052,1.89,white);
    b.box(u+.51,1.77,end,1.04,.53,.063,k>0 ? 0xd3462e : white);
    b.cyl(u+w*.53,.058,end-k*6.9,3.71,.067,sand);
    for (let i=0; i<10; i++) {
      const v = z+d*(rng()-.5);
      woodland(b,x-w*.69+(v-z)*Math.sin(a),0,v,6+rng()*10,rng()>.38,rng());
    }
  }
  for (const ring of jacksonPonds) {
    const edge = ring.map(([x,z])=>[25+(x+255)*.265,-263+(z+14894)*.16]);
    lake(frame,edge,.11);
    for (const [x,z] of edge) shrub(b,x,.34,z,1.51,.86,1.82);
  }
  for (let i=0; i<156; i++) {
    const x = 31+rng()*205, z = -269+rng()*164;
    if (x>35 && x<210 && z>-255 && z<-114 || z>-152 && x>176) continue;
    woodland(b,x,0,z,7.3+12*rng(),rng()>.26,rng());
  }
}

export function pinehurstParks(frame) {
  const b = new Parts(frame,masonry), rng = random(130);
  jacksonPark(frame,b,rng);
  // Two ball diamonds along the freeway edge of Northacres Park.
  b.box(-115,-.38,80,51,.84,51,0x5e864b);
  for (const [x,z,angle] of [[-100,67,.36],[-107,91,1.53]]) {
    b.cyl(x,.056,z,10.13,.05,0x77994e);
    b.box(x,.091,z,9.62,.04,9.62,0xaa7750,0,angle);
    b.box(x,.12,z,7.3,.023,7.3,0x799751,0,angle);
    for (const a of [-1,1]) for (const c of [-1,1]) {
      const u = x+4.11*(a*Math.cos(angle)+c*Math.sin(angle));
      const v = z+4.11*(c*Math.cos(angle)-a*Math.sin(angle));
      b.box(u,.151,v,.64,.05,.64,white,0,angle);
    }
  }
  for (let i=0; i<75; i++) woodland(b,-138+rng()*19,0,58+rng()*40,8+rng()*13,rng()>.28,rng());
  b.beam([-123,-.27,54],[-122,-.27,106],2.86,.73,0xb9ad93);
  b.beam([-148,-.27,76],[-106,-.27,76],2.86,.73,0xb9ad93);
  // Hubbard Homestead, just north of the mall: skate apron and ball court.
  b.box(54,-.33,161,37,.77,15,0x729751);
  b.layer(asphalt).box(65,.077,161,11,.054,11,0x5b8280);
  for (const k of [-1,1]) {
    b.box(65+k*5.22,1.51,161,.13,3,.14,steel);
    b.box(65+k*5.14,3,161,.13,.87,1.73,white);
    b.box(44+k*4,.58,161,3.85,.49,7.5,silver,0,0,.24*k);
  }
  b.box(44,.099,161,11,.12,8.14,0xb6b4ae);
  for (let i=0; i<5; i++) tree(b,50+i*2.16,0,155,5+3*rng(),rng());
  b.finish();
}
