import { PI, TAU, Parts, glass, group, mix, panel, print, random, stairs, surface } from './gfx.js';
import { bellevueDistrict } from './bellevue-data.js';
import { southBellevueRoads } from './bellevue-roads.js';
import { southBellevueBlocks } from './blocks.js';
import { roadNetwork, stationCover, streetEdge, trackCoordinates } from './district-roads.js';
import { shorelineTransit, terraceFlyer, transferGarage } from './extension-stations.js';
import { northgateBlocks } from './northgate.js';
import { pinehurstParks } from './pinehurst.js';
import { sodoBlocks, valleyBlocks, beachBlocks } from './south-seattle.js';
import { Buildings, fir, parkedBus, parkingRow, tree } from './scenery.js';
import { MID, RAINIER_AVE, SOUTH_BELLEVUE, SPRING, roadCenter, stationCrossings, streetSeam } from './roads.js';
import { asphalt, bridge, glazing, masonry, stationGlass, surfaceFinish } from './surfaces.js';
import { asphalt as paving, paint } from './pavement.js';
import { shrub, stone, verge } from './vegetation.js';
import { parkedExpress, vehicle } from './vehicles.js';
import { lake } from './water.js';
import { signalArm, streetBlade } from './wayside.js';

const steel = 0x405461, pale = 0xe3e2d7, sidewalk = 0xbabdb5, concrete = 0xa9ada8;

function shelter(b, x, z, side) {
  b.box(x,3.02,z,2.92,.16,7.4,0x6499a3,0,0,side*.07);
  b.box(x,2.87,z,2.97,.092,7.5,steel,0,0,side*.07);
  const back = x+side*1.16;
  for (const k of [-1,0,1]) b.box(back,1.52,z+3.35*k,.1,2.97,.12,steel);
  b.layer(glass).box(back,1.49,z,.08,2.63,6.72,0x87bbbe);
  b.box(x+side*.78,.55,z,.51,.13,4.2,steel);
  for (const k of [-1,1]) b.box(x+side*.78,.3,z+1.75*k,.42,.58,.11,steel);
}

// The middle of the turf is open, with fencing and lights outside the oval.
export function playfield(frame, x, z, angle, name) {
  const field = group(frame);
  field.name = name;
  const school = name !== 'Shoreline Stadium';
  const rubber = name === 'Foster High School' ? 0x635797 : 0xa65946;
  field.position.set(x,0,z);
  field.rotation.y = angle;
  const b = new Parts(field,masonry,true), track = b.layer(asphalt);
  b.box(0,-.49,0,45,1.13,78,0x567e4f);
  for (let i=0; i<10; i++)
    b.box(0,.081,4.7*(i-4.5),22,.023,4.7,i%2 ? 0x448557 : 0x558f60);
  for (let i=-5; i<=5; i++) b.box(0,.102,i*4.68,22,.022,.087,pale);
  for (const side of [-1,1]) {
    b.box(11*side,.103,0,.095,.028,47,pale);
    b.cyl(0,1.36,side*24,.069,2.59,pale);
    b.box(0,2.61,side*24,4.44,.101,.11,pale);
    for (const k of [-1,1]) b.cyl(k*2.16,3.97,side*24,.047,2.8,pale);
    for (const [r,w,h,color] of [[16,4.65,.101,rubber],[14,.093,.16,pale],[16,.083,.16,pale],[18,.093,.16,pale]]) {
      track.box(side*r,h,0,w,.069,36.1,color);
      const arc = i => [r*Math.cos(i*PI/20),h,side*(18+r*Math.sin(i*PI/20))];
      for (let i=0; i<20; i++) track.beam(arc(i),arc(i+1),w,.076,color);
    }
    for (const v of [-28,0,28]) {
      b.cyl(20*side,6.11,v,.117,12.4,steel);
      b.box(20*side,12.23,v,.36,1.22,3.62,steel);
      for (const k of [-1,0,1]) b.box(19.78*side,12.21,v+k*1.14,.16,.91,.97,pale);
    }
    for (let i=-36; i<=36; i+=4) b.cyl(22*side,1.08,i,.05,2.14,steel);
    for (const y of [.73,2.11]) b.box(22*side,y,0,.07,.071,72,steel);
  }
  for (const z of [-10,10]) {
    for (let i=0; i<5; i++) {
      b.box(-19.1-i*.55,.48+i*.35,z,.57,.21,12.4,sidewalk);
      b.box(-19.26-i*.55,.71+i*.35,z,.34,.17,12.4,steel);
    }
    if (!school) b.box(-20.4,3.89,z,4.39,.18,13.5,pale,0,0,.12);
    for (const k of [-1,1]) b.box(-21.45,1.89,z+k*5.87,.15,school ? 2.15 : 3.77,.19,steel);
  }
  b.finish();
  return field;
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
  // The walk between the two Rainier sidewalks is north of both tracks.
  // It ends at the level crossing, not in the middle of the island.
  const hall = new Parts(stationCover(frame),bridge,true);
  const west = z-10.36, east = -48.1, mid = (west+east)/2;
  b.box(7.82,.039,mid,3.89,.3,east-west,sidewalk);
  for (const x of [5.94,9.7]) {
    for (let i=0; i<=12; i++) b.box(x,.75,west+i*(east-west)/12,.074,1.18,.077,steel);
    for (const y of [.45,.91,1.32]) b.box(x,y,mid,.079,.065,east-west,steel);
    hall.box(x,4.35,z,.19,.31,21.23,steel);
    for (let j=-5; j<=5; j++) hall.box(x,2.32,z+2*j,.106,4.26,.105,pale);
  }
  hall.box(7.82,4.39,z,4.33,.18,21.45,pale);
  hall.layer(stationGlass).box(5.94,2.65,z,.054,3.19,20,0xb1d1d2);
  for (const k of [-1,1]) {
    b.box(k*26.32,.18,z,.31,.57,21.08,sidewalk);
    b.box(k*26.32,.92,z,.106,.12,21.08,steel);
    for (let i=-10; i<=10; i++) b.cyl(k*26.32,.69,z+i,.047,.73,steel);
    for (const side of [-1,1]) {
      b.cyl(k*11.37,-3.97,z+side*7.94,.61,5.53,sidewalk);
      b.box(k*15.41,-1.4,z+side*7.94,20.75,.68,1.66,concrete);
      b.box(k*26.41,-1.39,z+side*7.94,.36,1.55,2.17,steel);
    }
    const lift = z+k*8.31;
    b.box(8.58,-3.35,lift,2.07,6.64,2.61,0x556d7b);
    b.layer(glazing).box(7.51,-5.45,lift,.1,2.44,2.22,0x567989);
    hall.box(8.58,2.24,lift,2.07,4.11,2.61,0x405966);
    hall.layer(glazing).box(7.51,1.92,lift,.095,3.42,2.51,0x63838d);
    for (let i=-5; i<=5; i++) {
      hall.box(9.65,2.24,lift+i*.239,.125,4.08,.143,i%3 ? 0xaf8751 : 0xdec68a,0,k*.52);
    }
    hall.box(8.58,4.62,lift,2.36,.28,3.07,pale);
    hall.beam([5.94,1.33,z+k*6],[5.94,4.34,z+k*2],.13,.126,steel);
    hall.beam([5.94,1.33,z+k*2],[5.94,4.34,z+k*6],.13,.126,steel);
    b.cyl(k*27.31,2.11,z+9.67,.092,4.32,steel);
    streetBlade(b,'Rainier Ave S',k*27.31,3.7,z+9.77,0);
  }
  hall.finish();
  b.finish();
  return {root:frame,paths,vehicles:traffic(),marker:RAINIER_AVE};
}

function springBoulevards(frame,route,b) {
  const at = trackCoordinates(route,frame);
  const { road, paths, traffic } = roadNetwork(frame);
  // Both sides of the cutting share the cross streets' actual endpoints,
  // including where Link turns away from the east-west grid.
  const markers = [7888,7915,7952,8005,8068,8103];
  for (const [name,x,lanes] of [['NE Spring Blvd',24,4],['NE 16th St',-40,2]]) {
    const curb = Math.sign(x)*(roadCenter(1)-MID);
    const startEdge = streetEdge(at,streetSeam(route,SPRING.start),curb,lanes);
    const endEdge = streetEdge(at,streetSeam(route,SPRING.end),curb,lanes);
    const points = markers.map(marker => at(marker,x,.142));
    road(name,[startEdge(0),at(7862,curb,.08),at(7882,x,.142),...points,
      at(8110,x,.142),at(8134,curb,.08),endEdge(0)],lanes,{startEdge,endEdge,speed:9,onSpan(a,c,w) {
      const z = (a(0)[2]+c(0)[2])/2;
      if (points.some((p,i) => i !== 1 && Math.abs(z-p[2]) < 9.75)) return;
      for (const k of [-1,1]) {
        const u = k*(w+.66);
        b.beam(a(u,-.044),c(u,-.044),1.37,.31,sidewalk);
      }
      if (lanes === 4 && z>points[0][2] && z<points.at(-1)[2]) {
        b.beam(a(0,.033),c(0,.033),.88,.1,0x7c8a56);
        if (Math.abs(z+6)>11) shrub(b,...a(0,.28),.33,.34,1.38);
      }
    }});
  }
  road('121st Ave NE',[[-68,.147,-6],[-42,.147,-6],[-24,.147,-6]],2);
  for (const k of [-1,1]) {
    const z = -6+k*6.67, x = -24+k*7.84;
    b.cyl(x,3.09,z,.109,6.06,steel);
    signalArm(b,[x,5.91,z],[x-7.18*k,5.91,z],'121st Ave NE',[4.73,6.68]);
    streetBlade(b,'NE Spring Blvd',x-k*.18,4.93,z-1.72*k,-k*PI/2);
    for (let i=-6; i<=6; i++) b.box(-24+i,.191,z,.48,.028,2.26,pale);
  }
  for (let i=-3; i<=3; i++) b.box(-32.4,.188,-6+i,2.44,.026,.59,i%2 ? pale : 0x4c9663);
  return {root:frame,paths,vehicles:traffic(),marker:8005};
}

function southGarage(frame, route, stop, site) {
  const structure = stationCover(frame), b = new Parts(structure,masonry,true);
  const angle = (route.reverse ? 0 : PI)-route.geo.direction(stop.s,10);
  const c = Math.cos(angle), s = Math.sin(angle);
  const project = ([east,south]) => {
    const x = east-stop.xy[0], z = south-stop.xy[1];
    return [-8+(x*c+z*s)*.55,22.1+(z*c-x*s)*.35];
  };
  const pond = bellevueDistrict.garagePond.map(project);
  lake(frame,pond,.056);
  for (const [x,z] of pond) shrub(site,x,.29,z,1.28,.66,1.37);
  const ring = bellevueDistrict.southGarage.map(project);
  const top = 15.1, ports = [[-18.93,-42,1],[-15.13,-8,1],[-40.52,29,-1]];
  // Orbit hides the upper floors when they block the train. Leave the
  // ground-level aisles connected to all three driveways in that view.
  const floor = surface(frame,ring,.075,paving);
  floor.name = 'South Bellevue Garage';
  surfaceFinish(floor.material,'asphalt');
  surfaceFinish(surface(structure,ring,top,0xbbb5a5).material,'concrete');
  for (let i=0; i<ring.length; i++) {
    const [x,z] = ring[i], [u,v] = ring[(i+1)%ring.length];
    const edge = (y,w,h,tint) => b.beam([x,y,z],[u,y,v],w,h,tint);
    const bays = Math.ceil(Math.hypot(u-x,v-z)/3.7);
    edge(top+.22,.32,.64,0xb0aea0);
    // A green screen follows the bend on the platform side, above the drives.
    if (x>-25 && u>-25 && z-v>4) {
      const count = Math.ceil((z-v)/.51);
      for (let j=0; j<count; j++) {
        const a = mix(x,u,(j+.5)/count)+.28, t = mix(z,v,(j+.5)/count);
        const line = 9.4+1.37*Math.sin(t*.29)+.71*Math.cos(t*.71);
        b.box(a,(line+4)/2,t,.13,line-4,.43,j%3 ? 0x567d6d : 0x769769,0,.19);
        b.box(a,(line+top)/2,t,.13,top-line,.43,j%4 ? 0x96b598 : 0x83a596,0,.19);
      }
    }
    for (let level=1; level<5; level++) {
      const y = 3*level;
      edge(y+.12,.33,.49,0xcac6b8);
      edge(y+1.59,.19,2.98,0x273138);
      edge(y+.66,.23,.77,0x95958b);
    }
    for (let j=0; j<bays; j++) {
      const a = mix(x,u,j/bays), d = mix(z,v,j/bays);
      const p = mix(x,u,(j+1)/bays), q = mix(z,v,(j+1)/bays);
      const door = ports.some(([px,pz]) => Math.abs((a+p)/2-px)<1.9 && Math.abs((d+q)/2-pz)<4.4);
      if (!door) b.beam([a,1.46,d],[p,1.46,q],.24,3.03,0x313a3f);
      const base = door ? 3 : 0;
      b.box(a,(top+base)/2,d,.44,top-base,.44,0xc3bbaa);
    }
  }
  // Parking stripes follow the two wings, not one bounding rectangle.
  for (const k of [-1,1]) {
    const row = (v,u,y=top) => [-25.3+u-v*(k<0 ? .095 : .157),y+.022,v*k-2];
    for (const side of [-1,1]) for (let j=0; j<=14; j++) {
      const v = 2+j*2.53;
      b.beam(row(v,side*3.76),row(v,side*8.2),.08,.035,pale);
      if (!ports.some(([,z,dir]) => dir===side && Math.abs(z-v*k+2)<5))
        site.beam(row(v,side*3.76,.075),row(v,side*8.2,.075),.08,.028,paint);
      const id = 137+j*11+k*7+side;
      if (j<14 && id%5===0) vehicle(b,row(v+1.27,side*6),side*PI/2,id,false,0,.85);
    }
    b.beam(row(2,0),row(37.4,0),.1,.05,0xd5b34b);
  }
  for (const [x,z,side] of ports) {
    b.box(x-3.51*side,1.46,z,.26,2.9,7.66,0x171e21);
    b.box(x+.73*side,2.98,z,2.19,.18,7.62,0x397268);
    for (const k of [-1,1]) {
      b.box(x-1.58*side,1.39,z+3.77*k,4.27,3.08,.26,concrete);
      b.cyl(x+side*.88,.64,z+3.48*k,.089,1.28,0xf4bd35);
    }
  }
  b.finish();
}

function southBellevue(frame,route,stop,b,ground) {
  southBellevueBlocks(frame,route,stop,ground);
  southGarage(frame,route,stop,b);
  const {entries} = SOUTH_BELLEVUE;
  const [[,south],[,middle],[,north]] = entries;
  for (const [center,z] of entries) for (const k of [-1,1]) {
    // The north entrance has a marked crossing, not a third traffic signal.
    if (z===north) continue;
    const setback = z===south && k>0 ? 8.14 : 8.92;
    const x = center+k*setback, v = z-k*5.62;
    b.cyl(x,3.96,v,.113,7.85,steel);
    const arm = i => [x-k*2.38*(1-Math.cos(i*PI/12)),7.81+2.38*Math.sin(i*PI/12),v];
    for (let i=0; i<6; i++) b.rod(arm(i),arm(i+1),.081,steel);
    b.box(x-k*2.73,10.19,v,.91,.14,.43,pale);
    const through = 5.84, across = 6.42;
    const name = k>0 && z===middle ? '112th Ave SE' : 'South Bellevue Station';
    signalArm(b,[x,through,v],[center-k*2.6,through,v],name,[setback-1.96,setback+1.96]);
    b.rod([x,through-1.05,v],[x-k*3.2,through,v],.063,steel);
    if (z===south && k<0) continue;
    const corner = z+k*5.62;
    b.cyl(x,3.26,corner,.113,6.5,steel);
    signalArm(b,[x,across,corner],[x,across,z-k*4.25],'Bellevue Way SE',[6.98,9.02],{stop:true});
  }
  const at = trackCoordinates(route,frame), trail = roadCenter(1)-MID-1.83;
  for (const u of [trail-1.34,trail+1.34]) b.cyl(...at(SOUTH_BELLEVUE.center+north+7,u,.56),.083,1.14,0xe3ab3a);
  for (let j=-8; j<=8; j++) b.box(-15.1,.107,north+j*.51,2.66,.026,.23,paint);
  b.box(-15.1,.057,42.39,2.83,.127,12.5,sidewalk);
  b.box(-11.22,.057,35.66,10.47,.127,2.76,sidewalk);
  b.box(18.25,.12,12.9,3.72,.21,29,sidewalk);
  for (const z of [5.4,21.4]) {
    shelter(b,18.25,z,1);
    parkedBus(b,14.1,.09,z,PI);
    b.cyl(17.01,1.56,z+4.13,.055,2.94,steel);
    b.box(17.01,2.81,z+4.13,.21,.86,.58,0xf2b838);
    b.box(17.01,2.64,z+4.13,.232,.41,.59,0x245581);
  }
  parkedBus(b,22.4,.09,10,0);
  const lot = b.layer(asphalt);
  lot.box(18.85,.045,-25,5.23,.102,20.6,paving);
  for (let i=0; i<=8; i++) {
    const z = -35+i*2.5;
    lot.box(18.94,.112,z,4.67,.02,.076,paint);
    if (i<8 && i%3) vehicle(b,[18.98,.11,z+1.24],PI/2,144+i,false,0,.91);
  }
  for (const [x,z] of [[10.5,-32],[10.6,-18],[10.42,10],[10.42,24],[26.9,6],[26.2,17],[18.8,38]]) {
    b.box(x,.124,z,1.36,.22,3.85,0x8c9074);
    tree(b,x,.17,z,4.5+.026*Math.abs(z),.53);
    shrub(b,x,.5,z,.91,.74,2.73);
  }
  // The transit island has a marked pedestrian route to the station.
  for (let j=-4; j<=4; j++) {
    lot.box(14.1+j*.465,.132,13.47,.23,.021,2.25,paint);
    lot.box(22.4+j*.465,.132,23.2,.23,.021,2.25,paint);
  }
  b.box(11.32,.1,13.47,1.72,.073,2.25,sidewalk);
  b.box(25,.1,23.2,1.41,.073,2.25,sidewalk);
  b.box(18.25,.233,13.47,3.58,.028,2.25,pale);
  for (const x of [16.78,19.72]) b.box(x,.26,13.47,.46,.036,2.25,0xe9ba4c);
  for (let i=0; i<5; i++) {
    const x = 26.2-i*.77, z = -17.3-i*2.31;
    shrub(b,x,.44,z,1.46,.86,2.19,i%3===0);
    if (i%2===0) tree(b,x,0,z,4.66+i*.26,.49);
  }
  return southBellevueRoads(frame,route);
}

// The last two rows of lots before the mapped blocks. +X is the left of
// an outbound train; +Z points away from Lynnwood, even on the return trip.
export function stationSite(frame, route, stop, ground) {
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
  const building = (x,z,w,d,floors,office = false,facade) => {
    const city = new Buildings(stationCover(frame));
    if (Math.abs(x)>65) b.box(x,-.34,z,w+.79,.69,d+.77,0x878b83);
    city.lowRise(x,0,z,0,w,d,floors,office,rng());
    facade?.(city.trim);
    city.finish();
  };
  const homes = (x,z,n,curb = 21.5) => {
    const side = Math.sign(x)*(Math.abs(x)<curb ? -1 : 1);
    const length = Math.abs(Math.abs(x)-curb)-4, setback = Math.abs(x)<curb ? 3 : 0;
    const edge = x-side*(4+length/2);
    for (let i = 0; i < n; i++) {
      const v = z+i*16;
      lots.house(x,0,v,0,5+rng()*3,rng());
      tree(lots.trim,x-7*side,0,v+5,5+rng()*4,rng());
      plaza(edge,v-3.2,length,3.04,paving);
      plaza(edge,v,length,1.08);
      if (length > 9 && i%3 !== 2)
        vehicle(b,[x-side*8.57,.074,v-3.2],side*PI/2,stop.code+i);
      for (const k of [-1,1]) {
        shrub(b,x-side*6.8,.49,v+k*1.56,1.31,.84,.9);
        b.box(edge+side*setback/2,.54,v+7.4*k,length-setback,.98,.146,0x897867);
      }
    }
  };
  const garage = (x,z,w,d,levels) => {
    const structure = stationCover(frame);
    if (Math.abs(x)>65) b.box(x,-.34,z,w+.42,.69,d+.41,concrete);
    structure.position.set(x,0,z);
    const deck = group(structure);
    deck.scale.set(w/20.14,1,d/21.82);
    const city = new Buildings(deck);
    city.garage(0,0,0,0,levels,false);
    const top = levels*2.96+.76, roof = new Parts(structure,masonry,true);
    roof.layer(asphalt).box(0,top-.05,0,w-.39,.1,d-.37,paving);
    const side = -Math.sign(x);
    const color = stop.code === 67 ? 0x937854 : stop.code===41 ? 0xb04b3a : 0x41617b;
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
    for (let v = -d/2+4; v < d/2-2; v+=9)
      parkingRow(roof,-spaces*1.12,top,v,spaces,rng);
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
    if (Math.abs(x) > 28 && Math.abs(x) < 41) for (const k of [-1,1]) {
      const gap = Math.abs(x)-28;
      plaza(x-side*(9+gap/2),z+k*(length/2-2.5),gap,5,paving);
    }
    b.box(x,.112,z,4.5,.18,length-10,sidewalk);
    for (const k of [-1,1]) {
      const end = z+k*(length/2-6);
      b.cyl(x,.56,end,.092,1.11,steel);
      b.box(x,.246,end,3.72,.049,1.39,0xeac548);
      for (let j=-3; j<=3; j++) b.box(x+j*.53,.283,end,.132,.041,1.36,0xc89c3a);
    }
    for (const side of [-1,1]) {
      b.box(x+2.22*side,.218,z,.12,.07,length-10,pale);
      for (let i = 0; i < n; i++) {
        const v = z+(i-(n-1)/2)*15;
        if (side === 1) {
          shelter(b,x,v,side);
          b.cyl(x-1.65,1.65,v+4.16,.056,2.98,steel);
          b.box(x-1.65,2.84,v+4.16,.16,.84,.54,0xf5b526);
          b.box(x-1.65,2.69,v+4.16,.18,.48,.55,0x234a77);
          b.box(x-1.58,.54,v-4.71,.58,.79,.58,0x455967);
        }
        if (i%2 === 0 || side > 0) {
          // North of NE 205th only Sound Transit serves these bays.
          const lane = x+4.18*side, heading = side < 0 ? 0 : PI;
          if (stop.code < 42 || (i === 0 && side > 0))
            parkedExpress(b,lane,.08,v,heading,side < 0);
          else parkedBus(b,lane,.08,v,heading);
        }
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
  const roundabout = (x,z) => {
    b.layer(asphalt).cyl(x,.041,z,9.6,.091,paving);
    b.cyl(x,.13,z,4.31,.19,sidewalk);
    b.cyl(x,.23,z,3.83,.11,0x769448);
    for (let i=0; i<10; i++)
      shrub(b,x+Math.sin(i*TAU/10)*2.42,.64,z+Math.cos(i*TAU/10)*2.42,1.3,.88,1.25);
  };
  const shop = (trim,x,z,label,tint) => {
    const side = -Math.sign(x);
    trim.box(x,3.44,z,.26,.93,9.74,tint);
    trim.box(x+side*.41,2.86,z,1.23,.178,9.93,tint);
    panel(trim.parent,print(label,'#fffdf6',`#${tint.toString(16).padStart(6,'0')}`,512,64),
      x+side*.14,3.45,z,9.62,.89,side*PI/2);
  };
  const bikeParking = (x,z,n) => {
    plaza(x,z,3.2,n*1.22+1);
    for (let i=0; i<n; i++) {
      const v = z+(i-(n-1)/2)*1.22;
      b.box(x,.74,v,2.04,1.42,1.16,0x809099);
      b.box(x,1.48,v,2.13,.09,1.2,steel);
      b.box(x-Math.sign(x)*1.04,.71,v,.087,1.28,1.05,sidewalk);
      b.box(x-Math.sign(x)*1.1,.86,v+.31,.06,.13,.24,steel);
    }
  };
  const post = (x,z,street,intersection) => {
    b.cyl(x,1.97,z,.076,4.07,steel);
    streetBlade(b,street,x,3.69,z+.1,0);
    if (intersection) streetBlade(b,intersection,x+.1,3.09,z,PI/2);
  };
  const court = (x,z,w,d) => {
    b.layer(asphalt).box(x,-.33,z,w,.77,d,paving);
    const cars = Math.floor((w-4)/2.24);
    for (let v=z-d/2+4; v<z+d/2-2.4; v+=10) parkingRow(b,x-cars*1.12,.068,v,cars,rng);
  };

  switch (stop.name) {
    case 'Lynnwood City Center': {
      garage(33,-25,20,39,5);
      busLoop(-33,-24,3);
      busLoop(-55,-24,3);
      plaza(-44,-24,3.92,54);
      for (let z=-46; z<0; z+=9) {
        tree(b,-44,.087,z,5.77,.23);
        shrub(b,-44,.51,z+2,1.41,.89,2.76);
      }
      walk(-24,39,39);
      parking(-37,29,50);
      grove(-51,43,4,25,8);
      grove(29,31,11,25,7);
      bikeParking(24,-13,4);
      greenway(24.3,20,46);
      plaza(-37,38,5.8,56,paving);
      plaza(-39,16,43,6,paving);
      plaza(-37,61,5.8,10,paving);
      plaza(-40,-49,37,5.14,paving);
      plaza(-55,-.3,31,5.5,paving);
      plaza(22,-25,7.5,5.6,paving);
      plaza(33,1,6.52,12,paving);
      for (const k of [-1,1]) {
        b.cyl(33+k*3.07,2.02,-1,.12,4.17,steel);
        b.box(33+k*3.07,3.86,-1,.68,.52,.76,0x39648a);
      }
      b.box(33,4.12,-1,6.74,.36,.55,0xf3b022);
      // The layover apron and the short-stay court share 46th. Keep the
      // entire apron below the street surface but above the outer ground.
      const yard = b.layer(asphalt);
      yard.box(-88,-.32,32,33,.76,35,0x626769);
      yard.box(-86,-.32,14,6,.76,14,paving);
      yard.box(-76,-.32,40,21,.76,6,paving);
      yard.box(-93,-.32,53,6,.76,17,paving);
      for (const z of [26,43]) {
        for (let j=0; j<13; j++) {
          const x = -102+j*2.35;
          yard.box(x,.073,z,.086,.022,4.91,pale);
          if (j<12 && rng()<.77) vehicle(b,[x+1.17,.089,z],z===26 ? 0 : PI,j+z,false,0,.91);
        }
      }
      const lane = group(frame);
      lane.position.set(-120,0,-31);
      lane.rotation.y = -.78;
      const layover = new Parts(lane,masonry,true);
      layover.layer(asphalt).box(0,-.32,0,28,.76,56,paving);
      for (const k of [-1,1]) {
        layover.layer(asphalt).box(k*17,-.32,14*k,12,.77,6.1,paving);
        const long = k < 0;
        for (const z of long ? [-12,12] : [-16,0,16]) {
          parkedExpress(layover,k*7,.07,z,long ? 0 : PI,long);
          layover.box(k*5.12,.095,z,.12,.029,long ? 18 : 12,pale);
        }
      }
      layover.finish();
      grove(-142,-10,8,13,9);
      grove(-87,-62,18,12,11);
      grove(-87,-16,4,9,6);
      grove(-150,55,26,33,22,.68);
      grove(-98,79,51,9,17,.62);
      for (const z of [-46,-35,-24,-13,21,31,50,59]) {
        const x = z<0 ? -61.72 : -56;
        b.cyl(x,3.36,z,.105,6.74,steel);
        b.box(x,6.76,z,1.48,.17,.62,sidewalk);
      }
      post(-75,4,'46th Ave W');
      post(-122,24,'202nd St SW');
      post(-154,-10,'48th Ave W');
      break;
    }
    case 'Mountlake Terrace':
      garage(-20,-10.2,13.8,17.4,4);
      terraceFlyer(frame,route);
      plaza(-11.98,-4,4.6,18,paving);
      plaza(-19,1,12,6,paving);
      parking(36,-17);
      parking(55,-17);
      for (const x of [36,55]) plaza(x,-15,5.69,41,paving);
      plaza(37,-3.78,43,5.4,paving);
      walk(24,-18,22);
      bikeParking(25,22,5);
      building(39,37,22,42,5,false,trim=>shop(trim,27.84,35,'TERRACE STATION',0x9b5040));
      grove(43,-55,35,14,20,.79);
      grove(-30,45,4,24,12,.78);
      plaza(-25,17,22,9);
      shelter(b,-27,17,-1);
      walk(-16,40,36);
      post(59,14,'236th St SW','Van Ry Blvd');
      post(22,-45,'Park-N-Ride');
      building(34,78,15,30,5,false,trim=>shop(trim,26.4,76,'TRAXX',0x425e65));
      for (let i=0; i<6; i++) {
        const x = -138+i*6;
        tree(b,x,-.31,15+i*3,8+rng()*5,rng());
        shrub(b,x,.39,17+i*3,3.5,1.18,3.46);
      }
      post(-105,-3,'Lakeview Dr');
      break;
    case 'Shoreline North/185th':
      shorelineTransit(frame);
      building(53,-33,14,44,7,false,trim=>shop(trim,45.79,-22,'KINECT',0x344f5d));
      plaza(53,0,31,6.31,paving);
      parking(54,16);
      plaza(54,7,5,15,paving);
      bikeParking(47,-4,3);
      walk(62,-30,44);
      grove(-55,-19,6,64,16);
      playfield(frame,-110,-41,.165,'Shoreline Stadium');
      plaza(-90,15,37,7.6,paving);
      parking(-105,19);
      walk(-68,-32,83);
      greenway(-12.22,-53,28);
      plaza(24,-52,24,4.5);
      plaza(12,-47,4,14);
      for (const k of [-1,1]) {
        b.box(k*11.27,1.32,0,.46,2.78,56,0x91968e);
        b.box(k*11.27,2.74,0,.59,.21,56,pale);
        for (let i=-8; i<=8; i++) b.box(k*11.27,1.29,3.36*i,.53,2.67,.16,steel);
      }
      post(60,6,'Garage entrance','8th Ave NE');
      plaza(8.43,-46,5.23,8.19);
      plaza(-9.83,-46,3.38,7.7);
      for (const k of [-1,1]) {
        b.layer(asphalt).box(9.71*k,.047,-50.9,3.21,.15,5.03,paving);
        b.cyl(k*9.71,.64,-51.97,.096,1.12,0xe6b647);
      }
      break;
    case 'Shoreline South/148th': {
      busLoop(32,1,3);
      const screen = new Parts(garage(50,17,16,41,4),masonry,true);
      for (let i=-4; i<=4; i++) {
        screen.box(8.24,6.42,i*4.41,.41,12.47,1.19,0xbcb7ae);
        for (let j=1; j<=3; j++) screen.box(8.51,3.07*j,i*4.41,.21,1.23,4.55,0xafa9a2);
      }
      screen.finish();
      plaza(51,-14,16,22,paving);
      plaza(52,-27,6.4,13,paving);
      plaza(59,-13,10,5.81,paving);
      plaza(41,17,7,5.91,paving);
      plaza(33,34,12,8,paving);
      plaza(32,29,8,9,paving);
      for (const k of [-1,1]) {
        const z = k*25;
        b.box(8.36,1.41,z,2.84,2.84,5.19,0xe9b92d);
        b.box(8.31,3.03,z,4.32,.31,6.92,0xe9e9e6);
        for (const u of [-1,0,1]) b.box(9.81,1.19,z+u*1.46,.13,2.27,1.29,0x43525a);
        for (let j=0; j<7; j++) b.box(13.37+j,.076,z,.57,.028,2.32,pale);
      }
      plaza(31,-36.7,18,4.26,paving);
      shelter(b,31,-43,1);
      parkedBus(b,31,.1,-37,PI/2,432);
      post(26,-40,'Bay 1','NE 148th St');
      post(42,27,'Bay 2','5th Ave NE');
      for (let j=0; j<4; j++) tree(b,57.54,0,3+j*7,3.8+1.5*rng(),rng());
      homes(34,-55,1);
      bikeParking(24,37,6);
      building(-96,14,19,38,7,false,trim=>shop(trim,-86.42,16,'THE LINE',0x436175));
      building(-128,12,21,34,5);
      building(-130,-17,22,15,4);
      building(-99,-22,23,16,2,true);
      court(-113,8,8,34);
      b.layer(asphalt).box(-87,-.31,-10,21,.75,4.88,paving);
      b.layer(asphalt).box(-114,-.31,31,6,.75,28,paving);
      grove(-112,-58,18,11,11);
      post(58,-39,'NE 148th St','5th Ave NE');
      greenway(-13.93,-25,43);
      break;
    }
    case 'Pinehurst':
      pinehurstParks(frame);
      homes(36,-50,3);
      homes(36,19,1);
      homes(-65,-61,6,83);
      building(51,-67,21,15,2,true);
      parking(32,-68);
      plaza(25,-68,12,5,paving);
      plaza(54,-27,5.1,64,paving);
      homes(66,-47,3,56);
      grove(77,-35,5,49,19,.79);
      grove(-52,-31,6,62,16,.81);
      greenway(-12.48,-52,31);
      // 5th Avenue has a pullout and bicycle storage, not a park-and-ride.
      plaza(22,-28,4.68,32,paving);
      for (const k of [-1,1]) plaza(20,-28+14*k,6,5,paving);
      vehicle(b,[22,.077,-38],0,44);
      bikeParking(7,-46,10);
      bikeParking(-7,-46,10);
      for (let j=0; j<14; j++) {
        const z = -48+j*.89;
        for (const k of [-1,1]) b.cyl(k*.81,.49,z,.047,.97,steel);
        b.box(0,.97,z,1.69,.091,.092,steel);
      }
      plaza(0,-47,19,25);
      plaza(10,-60,4.12,24);
      plaza(10,-67,14,3.78);
      for (let j=0; j<7; j++) b.box(13.42+j,.075,-65,.57,.029,2.34,pale);
      post(23,11,'NE 131st Pl','5th Ave NE');
      post(-10,32,'NE 130th St','Pinehurst');
      for (const [x,z] of [[23,34],[23,55],[-12,32],[-12,56]]) {
        b.cyl(x,2.82,z,.092,5.94,steel);
        b.box(x,5.76,z,1.68,.18,.46,pale);
      }
      plaza(6,55,11.42,5.18);
      plaza(27,65,6.45,22,paving);
      plaza(23,65,4.34,19);
      plaza(25,55,10,4.8,paving);
      plaza(24.36,76,11.52,5.9,paving);
      shelter(b,23,66,-1);
      parkedBus(b,27,.079,66,PI,477);
      post(23,59,'77','NE 130th St');
      post(28,31,'Roosevelt Way NE','5th Ave NE');
      for (const x of [39,54]) {
        lots.house(x,0,78,PI/2,5.81+rng()*1.66,rng());
        plaza(x-3,89,3.11,14,paving);
        plaza(x,89,1.15,14);
        tree(b,x+3,0,85.7,5.51+rng()*1.46,rng());
      }
      playfield(frame,-129,-192,.04,'Lakeside School').scale.set(.82,.9,.84);
      building(-94,-226,28,22,2,true,trim=>shop(trim,-79.86,-226,'LAKESIDE',0x215643));
      building(-92,-199,20,16,4);
      building(-95,-172,26,18,2);
      building(-131,-118,26,13,2,true);
      building(-101,-104,12,23,2,true);
      court(-94,-148,23,11);
      b.layer(asphalt).box(-83,-.31,-148,29,.77,5,paving);
      building(-179,97,29,17,2,true,trim=>shop(trim,-164.36,97,'JAMES BALDWIN',0x24647c));
      building(112,164,28,21,6);
      building(116,200,16,21,4,true);
      building(30,155,12,12,3);
      break;
    case 'Northgate':
      northgateBlocks(frame,rng);
      busLoop(34,17,3);
      garage(42,-41,32,29,2);
      garage(80,-40,14,28,4);
      plaza(23,-41,9.26,5.93,paving);
      plaza(70,-40,8.31,5.76,paving);
      // Copperleaf's seven-story courtyard replaced the parking spaces
      // immediately east of the transit island, not the mall garage.
      building(53,6,14.5,23,7,false,trim=>{
        for (let i=0; i<3; i++) trim.box(45.59,11.87,1+7*i,.47,18.74,1.06,0xd29440);
        shop(trim,45.22,6,'COPPERLEAF',0xa46b2d);
      });
      parking(52,35);
      plaza(52,45,5.41,22,paving);
      for (const z of [-11,49]) {
        plaza(34,z,15.36,12.6,paving);
        for (let i=-6; i<=6; i++) b.box(34+i*1.1,.078,z,.54,.028,2.01,pale);
      }
      bikeParking(24,21,8);
      walk(24,37,18);
      walk(24,-32,11);
      walk(24,-51,11);
      plaza(-24,3,4.32,72,paving);
      for (let i=0; i<12; i++) {
        const v = -32+i*5.8;
        if (Math.abs(v+16)<9 || Math.abs(v-24)<6) continue;
        vehicle(b,[-24,.067,v],PI,451+i,false,0,.9);
        b.box(-24,.073,v+2.74,3.04,.021,.094,pale);
      }
      plaza(-21.5,39,8.46,4.63,paving);
      plaza(-21.5,-33,8.46,4.63,paving);
      post(57,-8,'NE 103rd St','3rd Ave NE');
      post(59,49,'NE 100th St','3rd Ave NE');
      post(-11,49,'NE 100th St','1st Ave NE');
      post(107,-86,'Northgate Way','NE 107th St');
      post(142,-24,'NE 103rd St','5th Ave NE');
      post(-172,-108,'Northgate Way','Meridian Ave N');
      post(-159,104,'N 92nd St','College Way N');
      break;
    case 'Stadium':
      plaza(0,-43.7,3.84,7.68);
      for (const k of [-1,1]) b.box(k*1.74,1.01,-42,.088,1.2,5.02,steel);
      bikeParking(11,18,7);
      plaza(11,9,3.44,27);
      post(10,-33,'SODO Trail','Stadium');
      break;
    case 'SODO': {
      sodoBlocks(frame,route,stop,b,rng);
      building(36.5,-44,11,53,2,true);
      building(-51,-46,14,38,2,true,trim=>shop(trim,-43.82,-46,'DOORHOUSE',0x426683));
      building(-51,10,14,48,2,true,trim=>shop(trim,-43.82,10,'POST OFFICE',0x245183));
      for (const v of [-52,-26,-4,25]) {
        plaza(-43,v,7.1,5,paving);
        b.box(-43.8,1.43,v,.16,2.91,4.26,0x4f5d64);
        for (const k of [-1,1]) b.cyl(-42,.59,v+2.44*k,.092,1.17,0xeeb44a);
      }
      for (const z of [-54,-39,-21,18,34]) {
        tree(b,18.87,0,z,4.45+rng(),rng());
        shrub(b,19.28,.44,z+2,1.74,.82,3.04);
      }
      plaza(36,18,13,21,paving);
      plaza(31,18,9,5,paving);
      for (let i=0; i<4; i++) vehicle(b,[31.8+i*2.75,.073,12],PI,50+i,false);
      court(60,-37,13,58);
      b.layer(asphalt).box(55,-.31,-37,12,.79,5,paving);
      shelter(b,-10.4,-12,1);
      shelter(b,-22,14,-1);
      for (let z=-43; z<41; z+=12) b.box(-11,.44,z,.51,.9,11.6,sidewalk);
      // The walk from the south end of both platforms reaches Lander
      // through a steel portal. The busway and trail stay on opposite sides.
      for (const k of [-1,1]) {
        plaza(k*7,44,4.88,9.3);
        b.box(k*10.34,.031,44.53,2.34,.16,8.12,0xb46043);
        b.box(10+k*1.91,3.23,44.53,.48,6.41,.48,0x654535);
        for (let j=0; j<7; j++) b.box(10+k*1.91,.56+j*.86,44.53,.64,.1,.64,0x93654d);
      }
      b.box(10,6.52,44.53,4.69,.67,.54,0x61483b);
      b.box(10,6.99,44.53,4.76,.19,.91,0x986448);
      bikeParking(18,22,8);
      post(21,42,'S Lander St','SODO Trail');
      for (let i=0; i<8; i++) {
        const x=22+i*5.6;
        b.box(x,.028,47,5.52,.053,2.16,0x447e65);
        if (Math.abs(x-26)>6.3 && Math.abs(x-49)>6.3) b.box(x,.143,45.73,4.76,.24,.37,pale);
      }
      break;
    }
    case 'Mount Baker':
      busLoop(36,-28,2);
      building(37,12,19,24,1);
      parking(58,-24,-3,18);
      building(-49,-28,27,31,4);
      walk(-24,-21,48);
      hall(-52,5,2);
      grove(-33,17,11,26,8);
      walk(24.16,15,38);
      plaza(35,31,24,11);
      playfield(frame,115,34,-.756,'Franklin High School');
      walk(69,-1,67);
      for (const side of [-1,1]) {
        b.box(24.3,.412,40+side,3.3,.1,.073,steel);
        for (let i=0; i<4; i++) b.box(23+i*.86,.46,40+side,.068,.92,.07,steel);
      }
      for (let i=0; i<5; i++) b.box(27,.36,25+i*2.54,.91,.71,1.68,0x9f5a42);
      break;
    case 'Columbia City':
      valleyBlocks(frame,b,rng);
      building(39,-80,24,24,4,false,trim=>shop(trim,26.86,-80,'SONATA',0x566672));
      homes(-42,-85,2);
      building(39,-17,24,39,5,false,trim=>shop(trim,26.86,-17,'PLATFORM 31',0x305960));
      homes(47,11,3);
      homes(-38,-33,3);
      building(-40,29,23,32,5,false,trim=>shop(trim,-28.36,26,'COLUMBIA CITY',0x435971));
      for (const z of [-24,24]) {
        building(83,z,19,36,4);
        building(103,z,13,32,4);
        b.layer(asphalt).box(94,-.31,z,4.9,.77,43,paving);
      }
      b.layer(asphalt).box(92,-.31,0,55,.77,5,paving);
      building(145,7,34,51,3,true);
      // The short blocks beyond Edmunds are narrower than two of the
      // usual trackside lots. Leave a full sidewalk at each crossing.
      building(40,72,24,12,3);
      homes(-40,69,1,22);
      homes(39,104,1,19.8);
      homes(-41,99,1,63);
      homes(36,136,1,17.3);
      homes(-43,129,1,66);
      grove(-55,3,4,72,17,.74);
      walk(24,5,76);
      bikeParking(24,36,8);
      shelter(b,-24.5,-18,-1);
      post(24,-44,'S Alaska St','MLK Jr Way S');
      post(-24,45,'S Edmunds St','MLK Jr Way S');
      for (let j=0; j<5; j++) b.box(-27.5,.063,-43+j,7.89,.12,.76,j%2 ? 0xb06c52 : 0xd9b87a);
      b.box(-27,1.69,-43,2.49,3.37,.43,0x786046,0,0,.17);
      b.beam([-27.3,2.81,-43],[-29.5,8.37,-43],.37,.41,0x735a43);
      for (const k of [-1,1]) b.beam([-29.5,8.37,-43],[-30+k,9.79,-43],.22,.23,0x785d44);
      b.box(-30,9.79,-43,2.25,.34,.31,0x886f51);
      break;
    case 'Othello':
      building(39,-70,26,13,6,false,trim=>shop(trim,25.86,-70,'MERCY OTHELLO PLAZA',0x416b73));
      homes(-38,-70,1);
      // King Plaza and the supermarket share the west parking court.
      // The lower shops opposite have a barrel canopy on the sidewalk.
      building(39,-12,24,32,2,true,trim => {
        for (const k of [-1,1]) trim.box(26.16,3.92,-11+k*4.2,.52,7.84,.53,sidewalk);
        for (let i=-5; i<=5; i++) {
          const z = i*.91;
          trim.box(26,8.78-z*z*.052,-11+z,4.46,.16,.96,0x476981,.104*z);
        }
        shop(trim,26.84,-21,'GRAHAM JEWELRY',0x93544a);
      });
      building(40,27,26,37,6,false,trim => {
        for (let i=0; i<6; i++)
          trim.box(26.78,11.5,11+i*5.98,.27,15.1,.95,[0xe3ddd0,0xad532d,0x418686][i%3]);
        shop(trim,26.84,24,'CAFE RED',0x8e4330);
      });
      parking(-33,-35,-14,7,28);
      building(-51,-4,14,77,2,true,trim => {
        shop(trim,-43.8,12,'SAFEWAY',0x8c3032);
        shop(trim,-43.8,-27,'KING PLAZA',0x385b7c);
      });
      for (const k of [-1,1]) plaza(-32,k*44,28,4.72,paving);
      building(87,17,28,52,6,false,trim=>shop(trim,72.88,17,'ASSEMBLY 118',0x31424c));
      building(86,-28,27,21,5);
      building(37,72,22,14,6,false,trim=>shop(trim,25.86,72,'OTHELLO PARK',0x537a72));
      building(-39,64,22,8,2,true);
      building(-45,91,18,10,2,true);
      building(32,109,22,15,2,true);
      building(-98,76,32,20,7,false,trim=>shop(trim,-81.89,76,'OTHELLO SQUARE',0x4d7965));
      building(-98,96,23,10,2,true);
      b.box(105,-.32,84,64,.75,44,0x729357);
      for (let j=0; j<9; j++) {
        tree(b,78+6.61*j,-.23,70,5.61+3.21*rng(),rng());
        b.box(78+6.61*j,.11,80,6.7,.13,2.21,sidewalk);
      }
      b.box(107,.1,83,2.43,.15,47,sidewalk);
      for (const k of [-1,1]) b.box(116+k*3,1.46,91,.24,2.93,.29,0x2269a2);
      b.box(116,2.96,91,6.55,.22,.27,0xe89025);
      walk(24,4,67);
      bikeParking(24,-39,5);
      shelter(b,24.3,36,1);
      post(25,45,'S Othello St','MLK Jr Way S');
      post(-23,-44,'S Myrtle St','MLK Jr Way S');
      for (const k of [-1,1]) for (let i=-8; i<=8; i++)
        shrub(b,k*9.56,.49,4.12*i,1.07,.83,2.48,i%7===1);
      break;
    case 'Rainier Beach': {
      beachBlocks(frame,b,rng);
      homes(-42,-67,1,24.5);
      homes(33,-81,1,18.3);
      building(49,-83,13,20,2,true);
      parking(34,-27,-6,15,36);
      building(51,-15,15,35,2,true,trim=>shop(trim,43.32,-14,'GOLDBERG',0x5c6262));
      building(51,23,13,25,1,true);
      plaza(29,-39,16,5,paving);
      plaza(29,4,16,5,paving);
      homes(-37,-24,3);
      building(-42,30,22,24,4,false,trim=>shop(trim,-30.86,30,'SOUTHEND',0x3b7779));
      building(-45,-40,14,10,2,true);
      grove(-56,-16,4,50,11,.75);
      building(103,-80,38,23,2,true,trim=>shop(trim,83.81,-80,'DUNLAP',0x336367));
      building(103,-29,23,19,3);
      court(79,-27,9,32);
      b.layer(asphalt).box(76,-.31,-35,17,.79,4.33,paving);
      // The north curb of Henderson swings away from the station grid.
      // Follow the actual crosswalk instead of cutting into the traffic lane.
      const at = trackCoordinates(route,frame);
      const henderson = streetSeam(route,route.geo.outbound(stop.s)+cross);
      const path = x => at(henderson-5.25,-x,-.28);
      const curb = x => at(henderson-4,-x,.137);
      const cycle = b.layer(asphalt);
      cycle.beam(path(23),path(63),2.57,.73,0x417c68);
      for (let x=23; x<63; x+=5) b.beam(curb(x),curb(x+4.47),.51,.24,pale);
      cycle.beam(path(63),[101,-.28,-62.7],2.57,.73,0x417c68);
      cycle.beam([101,-.28,-62.7],[153,-.28,-63.07],2.57,.73,0x417c68);
      b.box(99,-.31,-66.46,4.16,.77,9.19,sidewalk);
      post(24,-45,'S Henderson St','MLK Jr Way S');
      shelter(b,23,-40,1);
      bikeParking(-24,40,6);
      walk(-24,4,63);
      greenway(23.44,-42,41);
      break;
    }
    case 'Kent Des Moines':
      garage(35,-23,22,25,4);
      plaza(23,-23,5.68,6.12,paving);
      plaza(29,0,18,9,paving);
      roundabout(37,0);
      building(-37,29,20,26,4);
      plaza(-36,-25,29,33);
      for (const k of [-1,1]) {
        const bays = group(frame);
        bays.position.set(-36,0,k*7.56);
        bays.rotation.y = PI/2;
        const bus = new Parts(bays,masonry,true);
        bus.layer(asphalt).box(0,.03,0,6,.09,26,paving);
        parkedBus(bus,0,.081,1,k>0 ? 0 : PI,661+k);
        shelter(bus,-4.46*k,0,-k);
        bus.finish();
        walk(-49,k*31,28);
      }
      bikeParking(24,-12,5);
      shelter(b,28,-9,1);
      plaza(31,29,16,21);
      walk(40,31,23);
      post(-49,-14,'S 236th St','Pacific Hwy S');
      post(22,8,'S 236th St','30th Ave S');
      greenway(23.19,12,43);
      grove(34,49,12,8,5,.57);
      building(-170,9,29,38,4,true,trim=>shop(trim,-155.36,10,'HIGHLINE COLLEGE',0x375979));
      building(-166,45,24,21,2,true);
      building(-127,-17,22,24,2,true);
      court(-84,-15,29,20);
      court(-88,28,31,38);
      court(-120,33,26,39);
      for (const [x,z,w,d] of [[-102,-16,13,5],[-86,5,6,12],[-111,34,21,6],[-119,54,5,19]])
        b.layer(asphalt).box(x,-.32,z,w,.78,d,paving);
      for (let i=-2; i<=6; i++) {
        const u = -151+i*9;
        tree(b,u,-.29,-37,5.54+rng()*5,rng());
        shrub(b,u,.42,-36,3.14,1.28,2.11);
      }
      post(-69,7,'College Way','Pacific Hwy S');
      break;
    case 'Star Lake': {
      const fins = new Parts(garage(-47,24,30,38,3),masonry,true);
      for (let i=-11; i<=11; i++) {
        const h = 7.42+.99*Math.cos(i*.63);
        fins.box(i*1.29,9.91-h/2,19.17,.38,h,.46,i%3 ? 0xc8c3ae : 0x958873,0,0,.085*Math.sin(i));
      }
      fins.finish();
      busLoop(-33,-30,2);
      parking(-54,-37);
      plaza(-54,-21,5.81,16,paving);
      plaza(-26,24,14,5.41,paving);
      plaza(-26,29,5.64,54,paving);
      bikeParking(-24,9,5);
      plaza(12.51,11,3.57,36);
      b.box(14.17,.118,11,.18,.12,36,pale);
      for (let z=-7; z<29; z+=3) b.box(14.43,.099,z,.13,.018,2.25,0xf3b52d);
      parkedBus(b,16.48,.09,27,PI,670);
      shelter(b,12.47,6,-1);
      grove(61,-5,1,52,15,.22);
      greenway(14,-53,-16);
      post(-59,48,'S 272nd St','26th Ave S');
      post(-61,-23,'S 270th St','28th Ave S');
      break;
    }
    case 'Federal Way Downtown': {
      garage(-49,-41,24,47,4);
      plaza(-39,-41,8,6,paving);
      plaza(-50,-68,8,16,paving);
      building(-52,26,18,32,3,true);
      busLoop(-32,26,2,true);
      busLoop(-28,-39,3,true);
      plaza(-47,51,42,6.36,paving);
      plaza(-34,47,7,11,paving);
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
      for (const z of [-28,-14.5]) parkedBus(b,28.37,.06,z,0);
      bikeParking(-24,56,6);
      shelter(b,32,1,1);
      post(-60,3,'S 319th Pl','21st Ave S');
      post(22,56,'S 320th St','23rd Ave S');
      walk(-45,58,9);
      grove(-58,58,5,3,4);
      // Town Square Park and the performing arts center sit west of
      // the terminal, across 21st. The mall is south of S 320th.
      b.box(-106,-.36,22,59,.78,67,0x719554);
      for (const k of [-1,1]) {
        b.box(-106+k*25,.065,22,2.31,.08,60,sidewalk);
        b.box(-106,.068,22+k*29,51.81,.076,2.25,sidewalk);
        for (let j=-2; j<=2; j++) {
          tree(b,-106+k*28,0,22+j*12.5,6+rng()*3.7,rng());
          shrub(b,-106+k*27,.49,25+j*12.5,1.54,1.13,4.33);
        }
      }
      b.box(-80,-.32,0,29,.82,3.4,sidewalk);
      b.box(-106,.074,22,3,.08,60,sidewalk);
      b.cyl(-106,.146,24,7.81,.15,sidewalk);
      b.cyl(-106,.263,24,6.58,.14,0x79acb2);
      for (let j=0; j<9; j++) b.cyl(-106+4.47*Math.sin(j*.698),.39,24+4.47*Math.cos(j*.698),.26,.09,steel);
      const center = new Parts(stationCover(frame),masonry,true);
      center.box(-109,6.58,-35,46,14.07,30,0x81776d);
      center.box(-109,13.72,-35,46.7,.41,30.7,pale);
      center.layer(glazing).box(-109,3.9,-19.58,45.76,7.86,.93,0x386070);
      for (let j=-9; j<=9; j++) center.box(-109+j*2.44,3.94,-19.07,.15,7.92,.15,pale);
      for (let j=0; j<6; j++) center.box(-109,8.27+j*.9,-19.87,46,.82,.46,
        [0xa49d8a,0x56504a,0x77736a][j%3]);
      center.box(-109,7.71,-16,46,.32,8.8,steel);
      center.finish();
      building(-92,121,76,22,2,true,trim=>{
        trim.box(-92,6.42,109.81,24,2.21,.56,0x73574d);
        panel(trim.parent,print('THE COMMONS','#ffefd7','#73574d'),-92,6.42,109.48,20,1.61,PI);
      });
      court(-89,94,74,20);
      for (const k of [-1,1]) b.layer(asphalt).box(-90+k*42,-.32,94,13,.78,5.1,paving);
      post(-74,60,'S 320th St','21st Ave S');
      break;
    }
    case 'Judkins Park':
      district = rainierEntrance(frame,route,stop);
      walk(31,6,42);
      grove(49,2,26,33,27);
      // The houses face the local street, not the I-90 carriageway.
      homes(-50,-9,3,35.75);
      boulevard(-32,6,47);
      greenway(-28.46,-16,28);
      for (let i=-2; i<=2; i++) {
        b.box(30.6,.12,6*i,3.27,.24,5.9,0x758363);
        shrub(b,30.5,.78,6*i,2.07,1.13,2.91);
      }
      break;
    case 'Mercer Island':
      garage(45,1,19,32,2);
      building(-44,-4,21,39,6);
      for (const side of [-1,1]) {
        // Turn both frontages onto 80th Ave SE at the east end of the station.
        boulevard(side*61.4,-18,94);
        plaza(side*61.4,36,7.5,14,paving);
        b.box(side*65.63,.084,36,1,.18,14,sidewalk);
        b.box(side*63.75,.084,43.5,4.76,.18,1,sidewalk);
        plaza(side*30,-17.5,3.41,92,paving);
        b.box(side*30,.084,29,3.41,.18,1,sidewalk);
        for (let z=-58; z<27; z+=6) b.box(side*30,.079,z,.084,.025,3.6,0xeabe4d);
        grove(side*44,52,19,11,9);
        grove(side*43,-53,18,11,9);
        for (const v of [-19,-10,0,10,19]) {
          tree(b,side*32.58,0,v,5.28+rng()*2,.61);
          shrub(b,side*32.58,.66,v+2.37,1.62,1.36,2.71);
        }
      }
      roundabout(62,-36);
      b.layer(asphalt).box(35,.041,-3,5,.057,5.76,paving);
      b.layer(asphalt).box(56,.041,-3,5.1,.057,5.76,paving);
      break;
    case 'South Bellevue':
      district = southBellevue(frame,route,stop,b,ground);
      grove(52,20,3,40,19,.61);
      grove(43,63,4,39,16,.79);
      grove(31,94,6,20,12,.59);
      grove(-65,-9,10,48,33,.51);
      grove(-66,43,9,22,13,.51);
      grove(-49,-3,8,54,30,.42);
      grove(-70,74,24,46,25,.63);
      grove(-30,76,14,24,18,.41);
      grove(-88,-11,21,70,42,.58);
      grove(42,-69,7,11,14,.58);
      grove(49,-82,6,12,17,.52);
      if (route.reverse) {
        grove(-47,-74,25,36,37,.51);
        grove(31,-79,11,19,21,.54);
      }
      for (let i=0; i<10; i++) {
        const z = -19-i*3.22, x = 51.4-i*1.02;
        shrub(b,x,.72,z,3.16,1.79,4.11,i%3===0);
        (i%3 ? tree : fir)(b,x+1.34,0,z,5.42+rng()*5.11,rng());
      }
      b.beam([52.7,.89,-15.3],[57.2,.89,-24.8],.46,1.86,0xbcbcb3);
      for (const z of [-30,1,13,26,36]) {
        const x = z<0 ? -13.3 : -12.27;
        shrub(b,x,.66,z,1.23,1.14,4.72);
        tree(b,x,0,z,5.04+rng()*2.3,rng());
      }
      break;
    case 'Spring District': {
      district = springBoulevards(frame,route,b);
      plaza(-33,-9,3,75);
      building(-49,-27,28,24,9,true);
      building(-49,22,29,33,8,true);
      building(-50,49,27,13,7,true);
      building(-50,78,28,22,6,true);
      hall(51,76,1);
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
      greenway(23.63,-37,38);
      break;
    case 'Overlake Village':
      building(59.5,-29,17,28,4,true);
      building(-53,0,21,41,6);
      building(-38,-41,25,20,7);
      walk(-38,-4,33);
      plaza(-29,-1,14,41,0xdab890);
      for (let i = -18; i < 21; i+=4) b.box(-29,.065,i,14,.021,1.1,sidewalk);
      for (let z=-42; z<=42; z+=4) b.box(-9.95,.132,z,2.18,.016,1.09,0xdab890);
      for (const z of [-23,-13,-3,7,17,27]) {
        b.box(-10.17,.189,z,1.36,.122,2.43,0x626963);
        tree(b,-10.17,.25,z,4.82+.66*Math.sin(z),.49);
      }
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
      transferGarage(frame,route,stop,rng);
      busLoop(-40,-2,3);
      post(-55,36,'NE 40th St','156th Ave NE');
      bikeParking(-27,-10,8);
      walk(-56,-4,34);
      plaza(-17,41,18,5);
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
      transferGarage(frame,route,stop,rng);
      parking(-37,-9,12,33,54);
      hall(-58,-8,4);
      velodrome(b);
      grove(58,-34,4,22,6);
      greenway(11.51,-51,11);
      walk(-24.68,1,19);
      bikeParking(-25,14,4);
      plaza(-37,25,5.59,105,paving);
      plaza(-45,72,20,6,paving);
      plaza(-41,-16,25,4.9,paving);
      plaza(-45,44,20,5,paving);
      plaza(-37,72,5.59,20,paving);
      plaza(13.7,29,3.08,31);
      plaza(15.46,14,6.62,6.79);
      bikeParking(18.38,14,3);
      plaza(-8.33,1,4.48,80);
      b.box(-8.52,.37,-31,2.57,.72,7.61,concrete);
      tree(b,-8.56,.68,-31,4.99,.23);
      shrub(b,-8.56,.96,-28.62,1.32,.64,1.28);
      post(-21.83,16.7,'NE 70th St');
      break;
    }
    case 'Downtown Redmond':
      garage(49,26,26,35,3);
      plaza(32,26,11,5.4,paving);
      building(46,-27,31,32,3,true);
      building(-41,28,29,37,7,false,trim=>shop(trim,-26.37,28,'EASTLINE',0x425764));
      building(-42,-26,26,28,4);
      building(-94,4,34,42,7,true,trim=>shop(trim,-76.83,9,'HILTON GARDEN INN',0x854e3b));
      building(-95,66,38,55,6,false,trim=>shop(trim,-75.86,65,'REDMOND TRIANGLE',0x3d6056));
      building(-94,-49,43,27,4);
      building(91,-15,28,32,2,true,trim=>shop(trim,76.87,-18,'TOWN CENTER',0x79604c));
      building(92,33,31,38,3,true);
      b.box(-80,-.32,31,39,.79,5,sidewalk);
      b.layer(asphalt).box(91,-.32,7,49,.78,6.42,paving);
      for (const v of [-41,-22,16,35,54,73,92]) {
        const x = v<0 ? -76 : -71;
        tree(b,x,-.31,v,5+rng()*2.37,rng());
        shrub(b,x,.34,v+3,1.64,.89,2.36);
      }
      post(22,-8,'166th Ave NE','NE 76th St');
      post(-21,8,'166th Ave NE','Central Connector');
      plaza(21.19,26,3.79,27,paving);
      parkedBus(b,21.02,.074,24,PI,650);
      shelter(b,24.63,26,1);
      bikeParking(27,43,6);
      for (const side of [-1,1]) {
        const x = side*23.72;
        for (const k of [-1,1]) {
          const v = 25*k;
          if (side>0 && k>0) continue;
          plaza(x,v,3.91,34);
          for (const u of [-12,-3,6,14]) {
            const t = (25+u)*k;
            b.cyl(x,2.61,t,.072,5.22,steel);
            b.box(x,5.16,t,.48,.39,.49,pale);
            b.box(x,5.44,t,.59,.121,.62,steel);
            tree(b,x+side*1.25,.05,t+1,6.87+rng()*2.48,rng());
            shrub(b,x+side*1.25,.55,t-1.2,1.04,1.05,2.3);
          }
        }
      }
      break;
  }
  lots.finish();
  b.finish();
  return district;
}
