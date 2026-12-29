import { PI, Parts, panel, print } from './gfx.js';
import { stationCover } from './district-roads.js';
import { Buildings, parkingRow } from './scenery.js';
import { asphalt, masonry } from './surfaces.js';
import { shrub, tree, woodland } from './vegetation.js';
import { vehicle } from './vehicles.js';

const steel = 0x45505a, white = 0xe6e5dd, pavement = 0x666e72;

function workshop(frame,x,z,w,d,h,label,side,rng) {
  const shell = stationCover(frame), b = new Parts(shell,masonry,true);
  const edge = x+side*w/2, face = side*PI/2;
  b.box(x,h/2-.34,z,w,h+.68,d,0xaaaead);
  b.box(x,h,z,w+.73,.37,d+.73,0xd7d9d5);
  b.box(x,h-1.06,z,w+.11,1.42,d+.12,0x455c69);
  for (let j=5; j<d-2; j+=8) {
    const v = z-d/2+j;
    b.box(edge,1.94,v,.21,3.93,5.22,steel);
    b.box(edge+side*.13,1.75,v,.14,3.51,4.83,0x8999a2);
    for (const k of [-1,1]) b.cyl(edge+side*.67,.49,v+2.44*k,.105,1.13,0xe0ae39);
    b.box(x,h+.31,v,w*.66,.46,1.52,0xa3b1b8);
    if (rng()>.58) b.box(x+w*.32,h+.65,v-2.73,2.48,1.18,3.09,0x78838b);
  }
  if (label) panel(shell,print(label,'#f2f3ee','#365469'),edge+side*.16,h-1,z,
    Math.min(d-1.1,15.72),1.37,face);
  // Original geometric mural panels along the busway and SODO Trail.
  if (Math.abs(x)<60) {
    const wall = x-side*(w/2+.09), colors = [0x276482,0x4f9e91,0xe2b445,0x9e4740,0xce794a];
    const n = Math.ceil(d/2.46);
    for (let i=0; i<n; i++) {
      const v = z-d/2+(i+.5)*d/n;
      b.box(wall,h*.4,v,.14,h*.79,d/n+.01,colors[Math.floor(i/4)%5]);
      const y = h*(.37+.16*Math.sin(i*.73));
      b.box(wall-side*.12,y,v,.07,h*.31,1.11,colors[(i+2)%5],.43);
      b.box(wall-side*.18,y+.54,v,.06,.38,2.46,white,.23*Math.cos(i));
    }
  }
  b.finish();
}

export function sodoBlocks(frame,route,stop,b,rng) {
  const lot = b.layer(asphalt);
  // The simulated Holgate conflict is offset on the return run. Leave
  // the same clear apron on either side of the active grade crossing.
  const holgate = route.legs.find(l=>l.hazard==='traffic' && (l.start===stop.s || l.end===stop.s));
  const crossing = (2*Math.round(holgate.obstacle/2)-(stop.s-24))*(route.reverse ? -1 : 1);
  const apron = (x,z,w,d) => lot.box(x,-.36,z,w,.81,d,pavement);
  for (const [from,to] of [[-259,crossing-12],[crossing+12,-90]]) {
    if (to-from<21) continue;
    const z = (from+to)/2, d = to-from;
    for (const k of [-1,1]) {
      const x = k>0 ? 30 : -41;
      const label = to===-90 ? k>0 ? 'GOODWILL OUTLET' : "CHEF'STORE" : '';
      workshop(frame,x,z,15,d-3,7.28,label,k,rng);
      const aisle = k>0 ? 41 : -53;
      apron(aisle,z,9,d);
      for (const v of [from+3,to-3]) apron(k>0 ? 44 : -59,v,k>0 ? 7 : 14,5.6);
      for (let v=from+8; v<to-4; v+=21)
        vehicle(b,[aisle,.058,v],k<0 ? PI : 0,Math.floor(800+v),true);
    }
  }
  for (const [x,z,w,d,h,name] of [[72,-135,23,21,6.71,'SUPPLY'],[118,-136,27,19,9.4,''],
    [71,-99,27,15,7.93,''],[117,-97,26,13,6.7,''],[78,-40,18,53,7.22,''],
    [116,-42,29,57,8.24,'DISTRIBUTION'],[74,22,27,22,7.27,''],[118,20,27,17,7.42,'']]) {
    workshop(frame,x,z,w,d,h,name,1,rng);
    apron(x+w/2+4.52,z,9.1,d+2);
  }
  if (route.reverse) {
    for (const x of [70,117]) workshop(frame,x,-196,27,48,8.41,'',1,rng);
    apron(117,-162,48,9);
    apron(70,-162,47,9);
  }
  for (let i=0; i<11; i++) {
    const z = -261+i*16;
    if (Math.abs(z-crossing)<15) continue;
    b.cyl(18.01,3.65,z,.079,7.51,steel);
    b.box(16.91,7.25,z,2.33,.15,.54,white);
    shrub(b,20.18,.44,z,1.52,.88,3.72);
  }
}

export function valleyBlocks(frame,b,rng) {
  const city = new Buildings(stationCover(frame)), lot = b.layer(asphalt);
  const hall = city.trim.parent;
  // Orcas and Graham: the community center faces the MLK sidewalk;
  // the taller housing block and the school are behind it.
  city.lowRise(32,0,186,0,17,21,2,true,.52);
  city.lowRise(47.5,0,180,0,10,20,6,false,.31);
  city.lowRise(33,0,216,0,18,18,2,true,.13);
  panel(hall,print('FILIPINO COMMUNITY CENTER'),23.25,5.6,186,16.7,1.24,-PI/2);
  lot.box(36,-.31,202,38,.75,6.1,pavement);
  lot.box(39,-.31,231,31,.75,8,pavement);
  parkingRow(b,26,.084,231,11,rng);
  city.lowRise(108,-.32,223,0,62,23,2,true,.7);
  lot.box(146,-.31,219,12,.76,57,pavement);
  panel(hall,print('AKI KUROSE'),76.73,4.3,223,16,1.4,-PI/2);
  b.box(104,-.33,186,74,.78,39,0x627f48);
  for (const k of [-1,1]) {
    b.box(104+k*28,.099,186,.11,.061,31,white);
    b.box(104,.099,186+k*15.5,56,.061,.11,white);
    for (const v of [-3,3]) b.cyl(104+k*28,1.27,186+v,.073,2.51,white);
    b.box(104+k*28,2.52,186,.15,.16,6.11,white);
    for (let j=0; j<9; j++) tree(b,73+j*7.8,-.27,186+k*18,5.61+3.51*rng(),rng());
  }
  b.box(104,.101,186,.11,.057,31,white);
  for (let i=0; i<24; i++) b.box(104+5.6*Math.cos(i*PI/12),.104,186+5.6*Math.sin(i*PI/12),
    .12,.053,1.52,white,0,-i*PI/12);
  city.finish();
}

export function beachBlocks(frame,b,rng) {
  // Thistle P-Patch on the west slope, with paths between the beds.
  b.box(-112,-.34,-104,31,.77,22,0x799055);
  for (let j=0; j<5; j++) for (let i=0; i<4; i++) {
    const x = -124+j*5.9, z = -112+i*5.2;
    b.box(x,.18,z,5,.31,3.91,0x8c674f);
    for (let k=0; k<3; k++) shrub(b,x-1.44+k*1.42,.51,z,1.15,.57+rng()*.72,3.18,(j+k)%4===0);
  }
  const trail = [[-89,-109],[-94,-109],[-94,-94],[-87,-81],[-96,-69],[-98,-43],[-93,-36]];
  for (let i=1; i<trail.length; i++) {
    const [u,v] = trail[i-1], [x,z] = trail[i];
    b.layer(asphalt).beam([u,-.26,v],[x,-.26,z],3.58,.76,0x777b77);
  }
  for (let j=0; j<14; j++) {
    const x = 76+j*4.26;
    tree(b,x,-.29,19+2*Math.sin(j),6.1+rng()*3,rng());
    shrub(b,x,.55,21,3.38,.96,1.92);
  }
  for (const [x,z] of [[83,50],[111,52],[84,87]]) workshop(frame,x,z,19,30,7.31,'',1,rng);
  for (const [x,z,w,d] of [[99,37,68,6],[99,68,71,6],[97,81,6,45],[73,103,46,6]])
    b.layer(asphalt).box(x,-.31,z,w,.74,d,pavement);
  for (let i=0; i<90; i++) {
    const x = -197+rng()*64, z = -15+rng()*83;
    woodland(b,x,-.31,z,6.7+rng()*13,rng()>.44,rng());
  }
}
