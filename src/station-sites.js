import { PI, TAU, Parts, glass, group, random, stairs } from './gfx.js';
import { roadNetwork, stationCover, trackCoordinates } from './district-roads.js';
import { Buildings, fir, parkedBus, parkingRow, tree } from './scenery.js';
import { MID, RAINIER_AVE, frontage, roadCenter, stationCrossings } from './roads.js';
import { asphalt, bridge, glazing, masonry } from './surfaces.js';
import { shrub, stone, verge } from './vegetation.js';
import { streetBlade } from './wayside.js';

const steel = 0x405461, pale = 0xe3e2d7, sidewalk = 0xbabdb5, paving = 0x60686d, concrete = 0xa9ada8;

function crossing(b, z, side) {
  const x = roadCenter(side)-MID;
  for (let i = -3; i <= 3; i++) {
    b.box(x+i*1.06,.039,z-7,.53,.046,2.25,pale);
    b.box(x+i*1.06,.039,z+7,.53,.046,2.25,pale);
    b.box(x-side*6.97,.039,z+i*1.06,2.21,.046,.56,pale);
  }
}

function shelter(b, x, z, side) {
  b.box(x,3.02,z,2.92,.16,7.4,0x6499a3,0,0,side*.07);
  b.box(x,2.87,z,2.97,.092,7.5,steel,0,0,side*.07);
  const back = x+side*1.16;
  for (const k of [-1,0,1]) b.box(back,1.52,z+3.35*k,.1,2.97,.12,steel);
  b.layer(glass).box(back,1.49,z,.08,2.63,6.72,0x87bbbe);
  b.box(x+side*.78,.55,z,.51,.13,4.2,steel);
  for (const k of [-1,1]) b.box(x+side*.78,.3,z+1.75*k,.42,.58,.11,steel);
}

// The oval just south of the station is the Jerry Baker Memorial
// Velodrome. Its two banked semicircles meet the straights tangentially.
function velodrome(b) {
  const track = b.layer(asphalt);
  const p = (t,r,y,k) => [-50+k*10+r*Math.cos(t),y,-46+r*Math.sin(t)];
  const lane = (a,c,width,color) => track.beam(a,c,width,.08,color);
  b.box(-50,.045,-46,48,.09,28,0x878857);
  for (const [r,y,w,color] of [[9,.119,3.9,0x867c72],[10.76,.163,.12,pale],
    [8.37,.163,.08,0x873c31],[11.89,.148,1.51,0xe6e0d5]]) {
    for (const k of [-1,1]) {
      lane([-60,y,-46+k*r],[-40,y,-46+k*r],w,color);
      for (let i=0; i<25; i++) {
        const curve = j => {
          const angle = PI*(j/25-k*.5);
          return p(angle,r,y+.055*(r-7)*Math.cos(angle)**2,k);
        };
        lane(curve(i),curve(i+1),w,color);
      }
    }
  }
  b.box(-50,.76,-60.5,14,1.34,2.12,sidewalk);
  b.box(-50,2.17,-60.5,14.6,.14,2.95,pale);
  for (const x of [-56,-50,-44]) b.box(x,1.01,-60.5,.14,2.12,.14,steel);
}

function rainierEntrance(frame,route,stop) {
  const { road, paths, traffic } = roadNetwork(frame);
  const b = new Parts(frame,bridge,true);
  const z = RAINIER_AVE-route.geo.outbound(stop.s);
  const depth = 6.67;
  road('Rainier Ave S',[[-72,.09,z],[-64,.08,z],[-32,-depth,z],[-20,-depth,z],
    [20,-depth,z],[32,-depth,z],[64,.08,z],[72,.09,z]],4,
    {speed:10,onSpan(a,c,w) {
      b.beam(a(0,-.26),c(0,-.26),2*w+.24,.48,concrete);
      for (const k of [-1,1]) {
        const u = k*(w+1.17);
        b.beam(a(u,-.16),c(u,-.16),2.44,.57,sidewalk);
        const [x,y,t] = a(k*(w+2.03));
        if (y > -.35) continue;
        const top = Math.abs(x) < 30 ? -1.21 : .35;
        b.box(x,(y+top-.84)/2,t,6.92,top-y+.84,1.58,sidewalk);
        if (Math.abs(x)>28) shrub(b,x,.48,t,2.94,1.42,1.76);
      }
    }});
  b.box(0,-.6,z,52.56,1.15,20.82,sidewalk);
  for (const k of [-1,1]) {
    b.box(k*26.32,.18,z,.31,.57,21.08,sidewalk);
    b.box(k*26.32,.92,z,.106,.12,21.08,steel);
    for (let i=-10; i<=10; i++) b.cyl(k*26.32,.69,z+i,.047,.73,steel);
    for (const side of [-1,1]) {
      b.cyl(k*11.37,-3.97,z+side*7.94,.61,5.53,sidewalk);
      b.box(k*15.41,-1.4,z+side*7.94,20.75,.68,1.66,concrete);
      b.box(k*26.41,-1.39,z+side*7.94,.36,1.55,2.17,steel);
    }
    b.box(0,-3.61,z+k*8.31,3.61,6.21,2.67,0x556d7b);
    b.box(0,1.84,z+k*8.31,2.51,3.96,2.67,0x405966);
    b.box(0,3.92,z+k*8.31,2.88,.24,3.25,pale);
    b.layer(glazing).box(0,1.98,z+k*6.93,2.32,2.99,.13,0x668b95);
    for (const dx of [-1,1]) {
      b.layer(glazing).box(dx*1.26,2.17,z+k*8.31,.095,2.9,2.39,0x607c88);
      b.box(dx*1.24,2.17,z+k*8.31,.12,3.09,.14,pale);
    }
    b.cyl(k*27.31,2.11,z+9.67,.092,4.32,steel);
    streetBlade(b,'Rainier Ave S',k*27.31,3.7,z+9.77,0);
  }
  b.finish();
  return {root:frame,paths,vehicles:traffic(),marker:RAINIER_AVE};
}

function springBoulevards(frame,route,b) {
  const at = trackCoordinates(route,frame);
  const { road, paths, traffic } = roadNetwork(frame);
  // Both sides of the cutting share the cross streets' actual endpoints,
  // including where Link turns away from the east-west grid.
  const markers = [7888,7915,7952,8005,8068,8103,8122];
  for (const [name,x,lanes] of [['NE Spring Blvd',24,4],['NE 16th St',-40,2]]) {
    const points = markers.map(marker => at(marker,x,.142));
    road(name,points,lanes,{speed:9,onSpan(a,c,w) {
      const z = (a(0)[2]+c(0)[2])/2;
      if (points.some((p,i) => i !== 1 && Math.abs(z-p[2]) < 7.6)) return;
      for (const k of [-1,1]) {
        const u = k*(w+.66);
        b.beam(a(u,-.044),c(u,-.044),1.37,.31,sidewalk);
      }
      if (lanes === 4) {
        b.beam(a(0,.033),c(0,.033),.88,.1,0x7c8a56);
        if (Math.abs(z+6)>11) shrub(b,...a(0,.28),.33,.34,1.38);
      }
    }});
  }
  road('121st Ave NE',[[-68,.147,-6],[-42,.147,-6],[-24,.147,-6]],2);
  for (const k of [-1,1]) {
    const z = -6+k*6.67, x = -24-k*7.84;
    b.cyl(x,3.09,z,.109,6.06,steel);
    b.box(x+3.56*k,5.91,z,7.18,.17,.18,steel);
    streetBlade(b,'121st Ave NE',x+2.28*k,5.89,z+k*.17,k>0 ? 0 : PI);
    streetBlade(b,'NE Spring Blvd',x-k*.18,4.93,z-1.72*k,-k*PI/2);
    for (const u of [4.14,6.68]) {
      b.box(x+u*k,5.42,z,.48,1.29,.39,0x232929);
      for (let i=0; i<3; i++)
        b.cyl(x+u*k,5.84-i*.4,z+.23*k,.14,.08,i === 2 ? 0x3cad78 : 0x3c3832,PI/2);
    }
    for (let i=-6; i<=6; i++) b.box(-24+i,.191,z,.48,.028,2.26,pale);
  }
  for (let i=-3; i<=3; i++) b.box(-32.4,.188,-6+i,2.44,.026,.59,i%2 ? pale : 0x4c9663);
  return {root:frame,paths,vehicles:traffic(),marker:8005};
}

// The last two rows of lots before the mapped blocks. +X is the left of
// an outbound train; +Z points away from Lynnwood, even on the return trip.
export function stationSite(frame, route, stop) {
  const rng = random(stop.xy[0]*117 + stop.xy[1]);
  const b = new Parts(frame,masonry,true), lots = new Buildings(stationCover(frame));
  let district;
  const cross = stationCrossings[stop.name]?.[0];
  const plaza = (x,z,w,d,color = sidewalk) =>
    (color === paving ? b.layer(asphalt) : b).box(x,.02,z,w,.071,d,color);
  const grove = (x,z,w,d,count,conifers = .33) => {
    for (let i = 0; i < count; i++) {
      const u = x + (rng()-.5)*w, v = z + (rng()-.5)*d;
      const tall = rng() < conifers;
      (tall ? fir : tree)(b,u,0,v,5+rng()*(tall ? 13 : 5),rng());
      if (i%2) shrub(b,u,.46,v,1.76,1.18,1.84,i%5 === 1);
      if (i%3 === 0) stone(b,u+.5,.01,v+.92,.57+rng()*.62,rng());
      verge(b,u-.7,.04,v+.84,rng());
    }
  };
  const walk = (x,z,length) => {
    plaza(x,z,3.12,length);
    for (let i = -length/2+4; i < length/2; i += 9) {
      b.box(x,.13,z+i,2.62,.25,3.6,0x8c9898);
      b.box(x,.28,z+i,2.36,.12,3.38,0x627544);
      tree(b,x,.28,z+i,4+rng()*2.6,rng());
      for (const k of [-1,1]) shrub(b,x,.54,z+i+k*.81,1.08,.46,.83,k > 0);
    }
  };
  const greenway = (x,start,end) => {
    const side = Math.sign(x);
    const fence = x-side*1.66;
    b.box(fence,.24,(start+end)/2,.31,.52,end-start,concrete);
    for (const y of [.77,1.09,1.46]) b.box(fence,y,(start+end)/2,.061,.054,end-start,steel);
    for (let z=start; z<=end; z+=2.4) {
      b.box(fence,.97,z,.068,1.11,.077,steel);
      if (rng() < .68) shrub(b,x,.53,z,1.61,.91+rng()*.54,2.08,rng()<.19);
      verge(b,x+side*1.08,.03,z,.42+rng()*.55);
      if (rng()<.29) stone(b,x+.47*side,.08,z+1.23,.48+rng()*.32,rng());
    }
  };
  const building = (x,z,w,d,floors,office = false) => {
    const city = new Buildings(stationCover(frame));
    city.lowRise(x,0,z,0,w,d,floors,office,rng());
    city.finish();
  };
  const homes = (x,z,n) => {
    for (let i = 0; i < n; i++) {
      const v = z+i*16;
      lots.house(x,0,v,0,5+rng()*3,rng());
      tree(lots.trim,x-7*Math.sign(x),0,v+5,5+rng()*4,rng());
      plaza(x-7*Math.sign(x),v-2,6,2.5);
    }
  };
  const garage = (x,z,w,d,levels,solar = false) => {
    const structure = stationCover(frame);
    structure.position.set(x,0,z);
    const deck = group(structure);
    deck.scale.set(w/20.14,1,d/21.82);
    const city = new Buildings(deck);
    city.garage(0,0,0,0,levels,false);
    const top = levels*2.96+.76, roof = new Parts(structure,masonry,true);
    roof.box(0,top-.05,0,w-.39,.1,d-.37,0x777e81);
    const side = -Math.sign(x);
    const color = solar ? 0xb65b38 : stop.code === 42 ? 0xbb6138 : stop.code === 67 ? 0x937854 : 0x41617b;
    const door = side*(w/2+.12);
    for (let i=0; i<levels; i++) {
      const y = i*2.96;
      for (const k of [-1,1]) {
        roof.box(k*(w/2+.11),y+.75,0,.14,.15,d-.35,0x899593);
        roof.box(0,y+1.82,k*(d/2-.04),w-.48,1.29,.08,0x263338);
        for (let u=1; u<w-1; u+=3.8) roof.box(u-w/2,y+1.81,k*d/2,.28,2.01,.15,sidewalk);
      }
    }
    for (const k of [-1,1]) roof.box(door,top*.49,k*d*.39,.23,top,1.68,color);
    roof.box(door,1.37,0,.41,2.71,5.42,0x151c23);
    roof.box(door+side*.36,2.81,0,1.29,.21,6.17,color);
    for (const k of [-1,1]) roof.cyl(door+side*.4,.56,k*2.46,.081,1.14,0xf0b43c);
    const spaces = Math.floor((w-3)/2.24);
    for (let v = -d/2+4; v < d/2-2; v+=9) {
      parkingRow(roof,-spaces*1.12,top,v,spaces,rng);
      if (!solar) continue;
      for (const u of [-w*.36,0,w*.36]) roof.box(u,top+1.03,v,.17,2.1,.17,steel);
      roof.box(0,top+2.17,v,w-2,.15,5.8,0x32516f,.08);
      for (let i = 1; i < spaces; i++) roof.box((i-spaces/2)*2.24,top+2.26,v,.044,.04,5.81,pale,.08);
    }
    roof.finish();
    for (const end of [-1,1]) {
      const face = end*10.15;
      for (let i = -8; i <= 8; i+=2)
        city.trim.box(face,top*.48,i,.18,top*.95,.34,i%4 ? 0xa5b8bb : 0x67869a);
    }
    city.finish();
    return structure;
  };
  const busLoop = (x,z,n,red = false) => {
    const length = 15*n+9;
    plaza(x,z,18,length,red ? 0x964f43 : paving);
    const side = Math.sign(x);
    if (Math.abs(x) < 41) for (const k of [-1,1]) {
      const gap = Math.abs(x)-28;
      plaza(x-side*(9+gap/2),z+k*(length/2-2.5),gap,5,paving);
    }
    b.box(x,.112,z,4.5,.18,length-10,sidewalk);
    for (const side of [-1,1]) {
      b.box(x+2.22*side,.218,z,.12,.07,length-10,pale);
      for (let i = 0; i < n; i++) {
        const v = z+(i-(n-1)/2)*15;
        if (side === 1) shelter(b,x,v,side);
        if (i%2 === 0 || side > 0) parkedBus(b,x+4.18*side,.08,v,side < 0 ? PI : 0,i%2);
        b.box(x+6.4*side,.074,v,.12,.029,7,pale);
      }
    }
  };
  const parking = (x,...rows) => {
    for (const z of rows) lots.lot(x,0,z,0,rng);
  };
  const hall = (x,z,n) => {
    for (let i = 0; i < n; i++) lots.warehouse(x,0,z+22*i,0,Math.sign(x),6+rng()*4,rng);
  };
  const boulevard = (x,z,length) => {
    plaza(x,z,7.5,length,paving);
    b.box(x,.067,z,.14,.018,length,0xdca94e);
    for (const k of [-1,1]) b.box(x+k*4.23,.084,z,1,.18,length,sidewalk);
  };

  switch (stop.name) {
    case 'Lynnwood City Center':
      garage(33,-25,20,39,5);
      busLoop(-33,-24,3);
      busLoop(-55,-24,3);
      walk(-24,34,32);
      parking(-37,29,50);
      grove(-57,38,13,39,14);
      grove(29,31,11,25,7);
      walk(25,-24,32);
      greenway(24.3,20,46);
      break;
    case 'Mountlake Terrace':
      garage(43,-14,25,25,4);
      parking(34,25,46);
      parking(56,25,46);
      walk(25,32,35);
      grove(55,-44,15,23,13);
      grove(-32,-6,12,18,9,.72);
      break;
    case 'Shoreline North/185th':
      garage(36,-10,23,39,4);
      building(57,-32,15,35,7);
      busLoop(55,9,2);
      parking(35,-46);
      grove(-58,-13,11,77,22);
      greenway(-12.22,-53,28);
      walk(23,-7,49);
      plaza(8.43,-46,5.23,8.19);
      plaza(-9.83,-46,3.38,7.7);
      for (const k of [-1,1]) {
        b.box(9.71*k,.047,-50.9,3.21,.15,5.03,paving);
        b.cyl(k*9.71,.64,-51.97,.096,1.12,0xe6b647);
      }
      break;
    case 'Shoreline South/148th':
      busLoop(33,-4,3);
      garage(55,-12,21,42,5);
      walk(45,11,66);
      building(34,-49,18,24,7);
      homes(56,22,2);
      grove(-59,3,9,58,21,.76);
      greenway(-13.93,-25,43);
      break;
    case 'Pinehurst':
      homes(36,-53,4);
      homes(55,-52,4);
      grove(45,42,34,28,17,.7);
      grove(-57,-33,14,44,23,.76);
      grove(-54,51,12,14,11,.76);
      greenway(-12.42,-46,10);
      greenway(-12.47,28,51);
      walk(24,-19,44);
      break;
    case 'Northgate':
      busLoop(34,17,3);
      garage(38,-39,27,25,4);
      building(57,-41,10,30,7);
      parking(56,1,22,42);
      walk(45,18,48);
      grove(-64,-27,4,38,9);
      walk(-24,-38,23);
      grove(-111,34,26,16,19,.64);
      grove(-86,59,8,7,7,.54);
      break;
    case 'SODO':
      hall(37,-44,3);
      parking(57,-46,-25,-4,17);
      hall(-53,-42,4);
      shelter(b,-10.4,-12,1);
      shelter(b,-22.83,14,-1);
      for (let z = -49; z < 46; z+=12) b.box(-11,.44,z,.51,.9,11.6,sidewalk);
      break;
    case 'Mount Baker':
      building(37,6,23,47,4);
      parking(58,-22,-1,20);
      busLoop(-34,-24,2);
      hall(-52,5,2);
      grove(-33,17,11,26,8);
      walk(24.16,0,74);
      plaza(31,-27,16,14);
      for (let i=0; i<5; i++) b.box(27,.36,-32+i*2.54,.91,.71,1.68,0x9f5a42);
      break;
    case 'Columbia City':
      building(38,-15,24,39,5);
      homes(51,12,3);
      homes(-39,-32,5);
      grove(-58,3,11,76,25,.75);
      walk(24,5,76);
      break;
    case 'Othello':
      building(39,4,24,55,6);
      parking(-34,-35,-14,7,28);
      building(-56,-6,17,78,2,true);
      walk(24,4,67);
      break;
    case 'Rainier Beach':
      parking(34,-29,-8,13,34);
      hall(55,-22,3);
      homes(-37,-28,5);
      grove(-55,1,16,77,22,.75);
      break;
    case 'Kent Des Moines':
      garage(35,25,21,30,4);
      building(-38,26,22,33,5);
      busLoop(-36,-31,2);
      walk(-54,-27,35);
      walk(-54,26,32);
      break;
    case 'Star Lake':
      garage(-51,22,25,39,3);
      busLoop(-33,-23,3);
      parking(-55,-18,-39);
      grove(60,-1,4,84,18,.69);
      greenway(14,-53,41);
      grove(15.21,-17,2,53,8,.64);
      break;
    case 'Federal Way Downtown':
      garage(-52,-33,22,39,4);
      garage(-52,26,22,40,4);
      busLoop(-32,26,2,true);
      busLoop(-32,-33,2,true);
      parking(33,19,40);
      plaza(27.04,-22,10.6,25,paving);
      plaza(29,-9,15,9,paving);
      plaza(24,-36,7,7,paving);
      b.box(30.89,.14,-21.84,1.41,.16,25,sidewalk);
      grove(45,22,3,45,8);
      for (const z of [-33,-22,-11]) {
        b.box(27.47,.07,z,4.63,.027,.14,pale);
        b.cyl(31.5,2.54,z,.078,5.11,steel);
        b.box(30.85,5.01,z,1.43,.12,.34,pale);
      }
      for (const z of [-27.5,-16.5]) parkedBus(b,28.37,.06,z,0,z===-16.5);
      break;
    case 'Judkins Park':
      district = rainierEntrance(frame,route,stop);
      walk(31,6,42);
      grove(49,2,26,33,27);
      homes(-45,-9,3);
      boulevard(-32,5,42);
      break;
    case 'Mercer Island':
      garage(45,1,19,32,2);
      building(-44,-4,21,39,6);
      for (const side of [-1,1]) {
        boulevard(side*61.4,0,130);
        plaza(side*30,0,3.41,127,paving);
        for (let z=-58; z<61; z+=6) b.box(side*30,.079,z,.084,.025,3.6,0xeabe4d);
        grove(side*44,52,19,11,9);
        grove(side*43,-53,18,11,9);
        for (const v of [-19,-10,0,10,19]) {
          tree(b,side*32.58,0,v,5.28+rng()*2,.61);
          shrub(b,side*32.58,.66,v+2.37,1.62,1.36,2.71);
        }
      }
      plaza(62,-36,19.6,19.6,paving);
      b.cyl(62,.112,-36,10,.073,paving);
      b.cyl(62,.171,-36,4.51,.14,sidewalk);
      b.cyl(62,.25,-36,3.99,.11,0x769448);
      for (let i=0; i<10; i++) shrub(b,62+Math.sin(i*TAU/10)*2.45,.64,-36+Math.cos(i*TAU/10)*2.45,1.3,.88,1.25);
      b.box(35,.041,-3,5,.057,5.76,paving);
      b.box(56,.041,-3,5.1,.057,5.76,paving);
      break;
    case 'South Bellevue':
      garage(-46,-4,29,67,5);
      walk(-25,0,72);
      shelter(b,-22.88,9,-1);
      homes(36,-48,7);
      grove(54,-3,18,102,29,.7);
      break;
    case 'Spring District': {
      district = springBoulevards(frame,route,b);
      plaza(-33,-9,3,75);
      building(-49,-27,28,24,9,true);
      building(-49,22,29,33,8,true);
      building(-50,49,27,13,7,true);
      building(-50,78,28,22,6,true);
      hall(51,72,2);
      hall(52,-88,2);
      plaza(-13.79,-6,6.71,78);
      const pavilion = stationCover(frame), shop = new Parts(pavilion,masonry,true);
      shop.box(-13.54,3.84,-28,5.27,7.43,12.55,0x333f4b);
      for (const y of [1.64,5.74]) {
        shop.layer(glazing).box(-13.54,y,-28,5.39,2.37,12.69,0x426376);
        for (let i=-5; i<=5; i++) shop.box(-16.28,y,-28+i,.12,2.45,.089,steel);
      }
      shop.box(-13.51,7.65,-28,5.97,.28,13.14,pale);
      shop.box(-14.54,3.96,-21.28,3.42,.28,2.32,steel);
      stairs(shop,-14.52,-20.33,3.94,1.73,1,.16);
      shop.finish();
      walk(-14.88,27,25);
      for (let i=0; i<5; i++) {
        const z = 14+i*1.16;
        b.box(-12.96,.79,z,1.12,.08,.09,steel);
        for (const k of [-1,1]) b.box(-12.96+k*.52,.42,z,.08,.81,.09,steel);
      }
      for (const x of [-39,-13,12]) {
        grove(x,78,5,14,5);
        grove(x,-77,5,12,6);
      }
      for (const x of [-34,14]) for (const z of [-35,-22,17,30,44]) {
        b.box(x,.18,z,1.7,.29,4.12,0x999889);
        tree(b,x,.24,z,4.62,.32);
        shrub(b,x,.51,z+1.23,1.04,.51,.97);
      }
      b.box(-12.43,.72,-5.2,.88,1.21,1.56,0x3f6692);
      for (const k of [-1,1]) b.box(-12.9,.76,-5.2+k*.35,.078,.24,1.04,k<0 ? pale : 0xe25c3a,k*.62);
      parking(26,-31,-10,11,32);
      hall(53,-31,4);
      for (let i = 0; i < 4; i++) {
        const z = i*22-31;
        b.layer(glazing).box(46.19,4.59,z,.15,1.62,20.8,0x405874);
      }
      break;
    }
    case 'BelRed':
      parking(34,-37,-16,5,26);
      parking(55,-37,-16,5,26);
      building(-40,16,27,42,8,true);
      hall(-34,-41,2);
      walk(-25,5,65);
      break;
    case 'Overlake Village':
      building(59.5,-29,17,28,4,true);
      building(-53,0,21,41,6);
      building(-38,-41,25,20,7);
      walk(-38,-4,33);
      plaza(-29,-1,14,41,0xdab890);
      for (let i = -18; i < 21; i+=4) b.box(-29,.065,i,14,.021,1.1,sidewalk);
      greenway(12.67,-44,21);
      grove(-52,42,17,29,16,.64);
      grove(51,51,4,24,12,.6);
      walk(-24,-33,20);
      plaza(-27,23,11,8,0xdab890);
      b.box(-34,.069,23,2.8,.14,12,sidewalk);
      b.cyl(-22,2.09,12,.082,4.28,steel);
      streetBlade(b,'152nd Ave NE',-21.87,3.66,12,PI/2);
      streetBlade(b,'Da Vinci Ave NE',-22,2.99,12.12,0);
      b.cyl(61,2.07,7,.083,4.23,steel);
      streetBlade(b,'520 Bike Trail',61,3.64,6.89,PI);
      streetBlade(b,'NE 31st Cir',60.88,2.97,7,-PI/2);
      b.cyl(50,1.22,-8,.062,2.42,steel);
      b.box(50,2.17,-8,.74,.74,.12,0xe1d64b,0,0,PI/4);
      for (let z=-5; z<=5; z++) b.box(52,.085,z,3.51,.023,.45,pale);
      break;
    case 'Redmond Technology':
      garage(-46,2,30,54,4);
      walk(-25,2,50);
      shelter(b,-22.89,-18,-1);
      grove(57,32,8,13,5);
      greenway(15.18,-33,39);
      for (let z=-40; z<40; z+=5) {
        const u = 18.12+.57*Math.sin(z*.24);
        if (z%10) shrub(b,u,.58,z,2.18,1.12,4.45);
        else tree(b,u,0,z,4.53+rng()*2.12,rng());
      }
      for (const z of [-25,-13,6,19,33]) tree(b,12.32,0,z,5.41+rng()*1.8,rng());
      break;
    case 'Marymoor Village': {
      const facade = new Parts(garage(30.34,40.5,15.32,37,6,true),masonry,true);
      facade.box(-5.16,9.81,-20.09,4.22,19.62,3.25,0xb35832);
      facade.box(-2.93,9.81,-21.57,.29,19.63,.26,0x98b54b);
      facade.layer(glazing).box(-.43,8.7,-18.79,4.39,16.81,.18,0x558093);
      facade.box(-3.47,19.76,-20.03,8.38,.27,4.18,pale);
      for (let z=-16.5; z<17.5; z+=2.3) facade.box(-7.76,10.45,z,.16,14.73,.17,steel);
      facade.finish();
      parking(-34,-21,0,21,42);
      hall(-55,-19,4);
      velodrome(b);
      grove(59,-28,9,25,14);
      greenway(11.51,-51,-11);
      greenway(24.18,-10,14);
      walk(-23.68,10,57);
      plaza(13,-4,14,9);
      plaza(16.46,-5.52,8.14,14.11,paving);
      b.cyl(16.46,.021,-12.51,4.07,.08,paving);
      for (const k of [-1,1]) b.box(16.46+k*4.13,.083,-5.31,.21,.17,12.96,sidewalk);
      plaza(21.33,7,2.27,32);
      plaza(24.18,16,8.25,3.61);
      plaza(-8.33,1,4.48,80);
      for (const k of [-1,1]) {
        b.box(-8.52,.37,31*k,2.57,.72,7.61,concrete);
        tree(b,-8.56,.68,31*k,4.99,.23);
        shrub(b,-8.56,.96,31*k+2.38,1.32,.64,1.28);
      }
      for (let i=0; i<6; i++) b.box(17.4,.082,-7.7+1.35*i,5.98,.028,.63,pale);
      b.cyl(-21.83,2.16,16.7,.092,4.39,steel);
      streetBlade(b,'NE 70th St',-21.83,3.83,16.81,0);
      for (const k of [-1,1]) b.cyl(12,.57,-4+k*3.54,.105,1.01,steel);
      break;
    }
    case 'Downtown Redmond':
      garage(49,26,26,35,3);
      building(46,-27,31,32,3,true);
      building(-42,28,32,37,7);
      building(-44,-26,28,28,4);
      walk(26,24,32);
      walk(-25,-24,31);
      break;
  }
  if (cross !== undefined) for (const side of [-1,1]) {
    const sign = route.reverse ? -1 : 1;
    const road = frontage(route,stop.s-24+sign*cross,-sign*side);
    if (road !== 'freeway' && road !== 'trail') crossing(b,cross,side);
  }
  lots.finish();
  b.finish();
  return district;
}
