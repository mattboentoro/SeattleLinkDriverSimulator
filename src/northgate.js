import { PI, Parts, panel, print } from './gfx.js';
import { stationCover } from './district-roads.js';
import { Buildings, parkingRow } from './scenery.js';
import { asphalt, glazing, masonry, paintedSteel, stationGlass } from './surfaces.js';
import { columnHardware, downspout, stripLight } from './station-details.js';
import { shrub, tree, woodland } from './vegetation.js';
import { lake } from './water.js';

const white = 0xe6e8e1, steel = 0x334958, cedar = 0xae724a;

export function northgateHall(frame,h) {
  // Glass windscreens cantilever outside the railings. The island roof
  // sits below the contact wire; the outer canopy spans above both wires.
  for (const k of [-1,1]) {
    const b = new Parts(stationCover(frame),paintedSteel,true);
    stripLight(b,k*4.42,h+7.35,0,67.7);
    downspout(b,k*6.15,h,-28.25,h+7.43);
    for (let i=-6; i<6; i++) {
      const v = i*5.65;
      b.layer(stationGlass).box(k*5.91,h+3.51,v+2.82,.078,6.63,5.61,0x9dc3c7);
      b.box(k*5.94,h-.55,v+2.82,.28,.89,5.64,i%2 ? 0x99a8af : 0xabb5b9);
      for (const y of [1.18,3.27,5.42,6.68]) b.box(k*5.92,h+y,v+2.82,.154,.094,5.65,steel);
      for (let j=0; j<4; j++) b.box(k*5.91,h+3.63,v+j*1.41,.15,6.72,.091,white);
      b.box(k*5.88,h+3.44,v,.39,7.86,.31,white);
      columnHardware(b,k*5.88,h,v,h+5.14);
      b.beam([k*5.88,h+5.14,v],[k*4.87,h+7.54,v],.17,.21,white);
      b.beam([k*6.83,h+7.42,v],[0,h+8.22,v],.21,.32,white);
      b.box(k*3.38,h+7.99,v+2.82,6.99,.2,5.68,0xb2bec1,0,0,-k*.116);
      b.box(k*6.82,h+7.48,v+2.82,.19,.48,5.68,0x687c87);
      b.beam([k*5.86,h+7.61,v],[k*2.33,h+7.93,v+5.65],.105,.117,steel);
      b.beam([k*5.86,h+7.61,v+5.65],[k*2.33,h+7.93,v],.105,.117,steel);
    }
    b.box(k*5.88,h+3.44,33.9,.39,7.86,.31,white);
    b.finish();
  }
}

function iceplex(frame,b) {
  const hall = stationCover(frame);
  const rink = new Parts(hall,masonry,true), glass = rink.layer(glazing);
  const x = 125, z = -110;
  rink.box(x,6.52,z,33,13.94,40,0x95a4ab);
  rink.box(x,13.51,z,33.88,.33,40.88,white);
  for (let i=-3; i<=3; i++) {
    const u = x+i*4.69;
    rink.box(u,13.73,z,.18,.19,40.28,0xa5adaf);
    if (i%2) rink.box(u,14.19,z-6,2.13,1.16,9.48,0x727f87);
  }
  for (const k of [-1,1]) {
    glass.box(x+k*16.53,4.71,z,.35,9.64,39.94,0x416679);
    for (let j=-11; j<=11; j++) rink.box(x+k*16.8,5.19,z+j*1.76,.67,10.34,.14,steel);
    rink.box(x+k*16.84,9.95,z,1.08,.21,40,steel);
    rink.box(x,9.91,z+k*20.16,33.56,.25,.55,white);
  }
  glass.box(x,4.64,-89.81,33.08,9.29,.37,0x315363);
  for (let i=-9; i<=9; i++) rink.box(x+i*1.79,4.74,-89.36,.18,9.5,.71,steel);
  rink.box(115,11.97,-89.89,14.61,7.34,3.31,cedar);
  for (let i=-11; i<=11; i++) rink.box(115+i*.615,11.97,-88.19,.16,7.33,.18,0x845039);
  rink.box(115,8.17,-88,15,.34,5.01,steel);
  for (const u of [108.2,121.8]) rink.box(u,4.05,-86.52,.35,8.14,.35,steel);
  panel(hall,print('KRAKEN','#eef8fb','#855539'),115,12.96,-88.03,10.49,1.88);
  panel(hall,print('COMMUNITY ICEPLEX','#f7f6ea','#855539',736,64),115,11.17,-88.03,11.83,.99);
  b.box(x,-.26,z,37,.66,47,0xa6a8a5);
  for (let i=0; i<5; i++) {
    b.box(126+3*i,.38,-87,2.91,.62,1.52,white);
    shrub(b,126+3*i,.87,-87,2.12,.69,1.33);
  }
  rink.finish();
}

function college(frame,b,rng) {
  // Bartonwood and the campus paths on the opposite side of I-5.
  const floors = new Buildings(stationCover(frame));
  floors.lowRise(-174,0,75,0,28,19,3,true,.49);
  floors.lowRise(-163,0,93,0,36,13,2,true,.21);
  floors.lowRise(-164,0,128,0,44,22,3,true,.53);
  floors.lowRise(-108,0,90,0,26,22,2,true,.41);
  floors.finish();
  const path = (x,z,u,v) => b.beam([x,-.29,z],[u,-.29,v],3.51,.78,0xb2aea3);
  path(-137,46,-162,46);
  path(-162,46,-182,63);
  path(-182,63,-205,63);
  path(-137,59,-134,93);
  path(-134,93,-134,110);
  path(-134,93,-120,93);
  path(-134,93,-148,93);
  b.box(-155,1.09,54,12.18,2.31,.46,steel);
  panel(frame,print('North Seattle College'),-155,1.15,54.245,11.97,1.79);
  for (let i=0; i<123; i++) {
    const x = -171+rng()*90, z = -41+rng()*76;
    if (x>-115 && z>11 || x<-166 && z>31) continue;
    woodland(b,x,-.39,z,7+rng()*13,rng()<.65,rng());
    if (i%3===0) shrub(b,x,.26,z,3,1.58,3.34);
  }
  for (const x of [-170,-148,-126,-104]) {
    const city = new Buildings(stationCover(frame));
    city.lowRise(x,-.36,-79,0,16,32,x===-170 ? 5 : 3,true,rng());
    city.finish();
    b.layer(asphalt).box(x,-.31,-60,12,.72,9,0x656769);
    b.layer(asphalt).box(x,-.31,-55,5.44,.74,10,0x656769);
  }
}

export function northgateBlocks(frame,rng) {
  const b = new Parts(frame,masonry,true), lot = b.layer(asphalt);
  college(frame,b,rng);
  iceplex(frame,b);
  const mall = new Buildings(stationCover(frame));
  mall.lowRise(57,0,-117,0,10,37,6,true,.62);
  mall.lowRise(82,0,-123,0,28,27,2,true,.33);
  mall.lowRise(82,0,-100,0,28,15,2,false,.49);
  mall.lowRise(102,-.34,-36,0,25,24,2,false,.26);
  mall.lowRise(133,-.34,-33,.07,21,17,2,true,.52);
  mall.finish();
  const shops = new Buildings(stationCover(frame));
  shops.lowRise(115,-.34,6,0,21,26,2,true,.18);
  shops.lowRise(136,-.34,4,0,15,21,6,false,.74);
  shops.lowRise(115,-.34,39,0,17,12,3,false,.22);
  shops.lowRise(138,-.34,43,0,12,14,4,false,.81);
  shops.lowRise(121,-.34,87,0,27,31,4,true,.12);
  shops.lowRise(78,-.34,88,0,15,32,6,false,.43);
  shops.lowRise(34,0,92,0,18,41,6,true,.44);
  shops.lowRise(34,0,141,0,21,26,4,false,.45);
  const marquee = shops.trim;
  marquee.box(104.34,5.81,6,.83,2.26,16,0xa54335);
  panel(marquee.parent,print('REGAL','#fff5dc','#903932'),103.89,5.91,6,14,1.81,-PI/2);
  marquee.box(43.11,3.62,93,.61,.31,10.6,steel);
  panel(marquee.parent,print('NORTHGATE PLAZA'),43.27,5.19,93,13.39,1.43,PI/2);
  shops.finish();
  lot.box(40,-.31,121,30,.74,6.54,0x686f70);
  b.box(46.7,-.28,138,2.42,.78,37,0xb9b7ae);
  for (const v of [128,136,144,152]) {
    tree(b,49.01,0,v,5+rng()*2,rng());
    shrub(b,49.01,.54,v+2,1.81,.95,2.14);
  }
  for (const [x,z,w,d] of [[85,14,15,51],[90,90,7,53],[50,90,8,53]]) {
    lot.box(x,-.31,z,w,.74,d,0x686f70);
    for (let v=z-d/2+4; v<z+d/2-2; v+=10) parkingRow(b,x-w*.43,.071,v,Math.floor(w/2.42),rng);
  }
  const creek = [[143,15],[137,21],[122,24],[109,25],[105,29],[124,29],[138,26],[144,20]];
  lake(frame,creek,-.24);
  for (const [x,z] of creek) shrub(b,x,-.11,z,2.07,.89,1.74);
  b.beam([128,-.21,17],[128,-.21,36],2.77,.53,0xa58c6e);
  for (const k of [-1,1]) b.box(128+k*1.21,.79,26.5,.081,.12,19.01,steel);
  for (let i=0; i<11; i++) {
    const z = -54+i*9.83;
    if (Math.abs(z+12)<11) continue;
    tree(b,171,-.36,z,5+rng()*5,rng());
    if (i%2===0) continue;
    const house = new Buildings(stationCover(frame));
    house.house(164,-.32,z,0,6+rng()*2,rng());
    house.finish();
    lot.box(155,-.32,z,9,.72,3.17,0x62676a);
  }
  for (const [x,z] of [[93,2],[93,20],[93,39],[135,50],[112,50],[130,31],[142,20],
    [109,-69],[117,-68],[127,-66],[135,-65],[33,67],[44,66]]) {
    tree(b,x,-.33,z,5.5+rng()*3.74,rng());
    shrub(b,x,.26,z+1.63,1.82,.84,2.61);
  }
  b.finish();
}
