import { CatmullRomCurve3, Vector3 } from 'three';
import { PI, Parts, faces, group, panel, print, stairs } from './gfx.js';
import { platformAt } from './geography.js';
import { MID, SOUTH_BELLEVUE, STREET_Y, freewayEdge, roadCenter, roadReservation, sr599Edge, streetSeam } from './roads.js';
import { bridgeCover, roadHalfWidth, roadNetwork, trackCoordinates, trackFrame } from './district-roads.js';
import { asphalt, bridge, glazing, railSteel, stationGlass, surfaceFinish } from './surfaces.js';
import { CURB, LANE, MOUTH, asphalt as roadColor, carriageway, flared } from './pavement.js';
import { gantry, streetBlade } from './wayside.js';
import { shrub, tree } from './vegetation.js';

const concrete = 0xb8b9b4, white = 0xe9e9df, steel = 0x485961, paving = 0x696f70, silver = 0xb4bec2;
// Crossing marker, street, lanes, extents of the level span and the
// along-track bend of each approach. All offsets face away from Lynnwood.
// End the approach at street level beyond the last road or freeway lane.
const common = [
  [331,'228th St SW',2,20,51,18],
  [785,'NE 195th St',0,51,12],
  [974,'NE 185th St',4,54,42],
  [1832,'NE 117th St',2,53,-11]
];
const south = [
  [9371,'S 216th St',2,23,58]
];
const interurban = [[7876,-32,.012],[7876,-36,.045],[7880,-40,.082],[7890,-42],[7904,-43],[7928,-45],
  [7942,-51],[7954,-61],[7966,-65],[8002,-65]];
const east = [
  [5322,'23rd Ave S',2,31,31],
  [5959,'77th Ave SE',2,32,32], [6031,'80th Ave SE',4,32,32],
  [6808,'112th Ave SE',4,24,24],
  [7813,'NE 12th St',4,24,24], [7888,'NE Spring Blvd',4,24,40],
  [7952,'120th Ave NE',4,24,40], [8068,'123rd Ave NE',2,24,40],
  [8103,'124th Ave NE',4,24,40],
  [8962,'NE 36th St',4,24,47], [9262,'NE 40th St',4,25,50],
  [9336,'NE 51st St',4,24,50], [9425,'NE 60th St',2,24,49]
];

export function overheadRoads(route) {
  const roads = common.concat(route.line === 1 ? south : east).map(([marker,name,lanes,right,left,bend=0]) => {
    const s = platformAt(route,marker), half = lanes ? roadHalfWidth(lanes) : 1.79;
    const h = Math.max(route.height(s-half),route.height(s),route.height(s+half))-STREET_Y;
    const plaza = marker >= 7888 && marker <= 8103;
    const through = lanes > 0 && (marker < 1450 || marker===9371 || route.line===2 && marker >= 9262);
    const deck = marker === 1832 ? 7.12 : plaza ? Math.max(.15,h+7.12) : Math.max(6.24,h+7.69);
    const run = plaza ? 0 : Math.max(10, deck*3.75);
    const origin = route.geo.track.point(s,MID), heading = route.geo.track.yaw(s)+(route.reverse ? 0 : PI);
    const c = Math.cos(heading), t = Math.sin(heading);
    const occupies = (x,z,r) => {
      const dx = x-origin[0], dz = z-origin[2];
      const along = dx*t+dz*c, across = dx*c-dz*t;
      if (marker === 1832) return across > -88-r && across < -5+r && along > -30-r && along < 56+r;
      if (plaza) return Math.abs(along) < half+2+r && across > -right-5-r && across < left+5+r;
      if (through) return Math.abs(along) < half+2+r+Math.abs(bend) &&
        across > -right-run-7-r && across < left+run+7+r;
      const shoulder = Math.abs(along) < half+2+r+Math.abs(bend) && across > -right-run-7-r && across < left+run+7+r;
      return shoulder || Math.abs(along) < 21+r &&
        (Math.abs(across+right+run+6) < 5+r || Math.abs(across-left-run-6) < 5+r);
    };
    return { name, s, marker, lanes, half, right, left, deck, run, occupies, plaza, bend, through };
  });
  if (route.line === 1) {
    const s = platformAt(route,7860), [x,,z] = route.geo.track.point(s,MID);
    const angle = route.geo.track.yaw(s)+(route.reverse ? 0 : PI);
    const c = Math.cos(angle), t = Math.sin(angle);
    const street = interurban.map(([m,u]) => route.geo.track.point(platformAt(route,streetSeam(route,m)),MID+(route.reverse ? -u : u)));
    const verge = street.slice(1).map(([x,,z],i) => roadReservation(street[i][0],street[i][2],x,z,6));
    roads.push({ name:'E Marginal Way S', marker:7860, s, half:8, extent:306, occupies:(u,v,r) => {
      const a = (u-x)*c-(v-z)*t, b = (u-x)*t+(v-z)*c;
      return a > -300-r && a < 44+r &&
        Math.abs(b-(a < -185 ? 22+(a+185)*.56 : a < -60 ? 22 : 31+a*.18)) < 16+r ||
        a > -26-r && a < 9+r && b > -24-r && b < 62+r ||
        a > 32-r && a < 115+r && verge.some(occupied => occupied(u,v,r));
    }});
  } else {
    const s = platformAt(route,9700), [x,,z] = route.geo.track.point(s,MID);
    const angle = route.geo.track.yaw(s)+(route.reverse ? 0 : PI);
    const c = Math.cos(angle), t = Math.sin(angle);
    roads.push({ name:'SR 520', marker:9700, s, half:12, extent:362, occupies:(u,v,r) => {
      const a = (u-x)*c-(v-z)*t, b = (u-x)*t+(v-z)*c;
      return b >= -r && b <= 341+r && Math.abs(a-(b < 48 ? 42+b*.31 : 57)) < r+16;
    }});
    // The split interstate is defined in track chainage, unlike a station
    // marker. Match its last cross-section exactly as Link turns north.
    const exit = route.geo.outbound(6468), [east,,south] = route.geo.track.point(exit,MID);
    const heading = route.geo.track.yaw(exit)+(route.reverse ? 0 : PI);
    const ux = Math.cos(heading), uz = Math.sin(heading);
    const {center,entries} = SOUTH_BELLEVUE;
    const approach = route.geo.track.point(platformAt(route,center+entries[0][1]-16),MID);
    const reserved = roadReservation(east-25*ux+82*uz,south+25*uz+82*ux,approach[0],approach[2],12);
    const at = platformAt(route,center), [sx,,sz] = route.geo.track.point(at,MID);
    const stationYaw = route.geo.track.yaw(at)+(route.reverse ? 0 : PI);
    const west = Math.cos(stationYaw), north = Math.sin(stationYaw);
    roads.push({ name:'I-90', marker:6468, s:exit, half:8, extent:246, occupies:(x,z,r) => {
      const u = (x-east)*ux-(z-south)*uz, v = (x-east)*uz+(z-south)*ux;
      const left = (x-sx)*west-(z-sz)*north, along = (x-sx)*north+(z-sz)*west;
      if (left>23-r && left<137+r && along>-96-r && along<109+r) return true;
      return u > -184-r && u < 28+r && v > -4-r && v < 67-Math.min(0,u)*.15+r ||
        u > -68-r && u < -19+r && v > 60-r && v < 96+r || reserved(x,z,r);
    }});
  }
  return roads;
}

// SR 599 stays on the south bank of the Duwamish. Projecting it as an
// offset of the sharply curving track squeezed the lanes together and
// put the highway in the river. Both overpasses span the full roadway.
function southBank(root,route,frame,marker) {
  const at = trackCoordinates(route,frame), { road, paths, traffic } = roadNetwork(root);
  const b = new Parts(root,bridge,true);
  const join = sr599Edge(route,at,'north'), [x,,z] = join(0);
  road('SR 599',[[-259,.065,-20],[-234,.065,-5],[-186,.065,18],[-130,.065,22],
    [-72,.065,22],[-32,.065,23],[-12,.065,26],[4,.065,28],[20,.065,29.5],[x-2,.052,z-4],join(0)],
    4,{speed:19,divided:true,endEdge:join,onSpan(a,c,w) {
      b.beam(a(0,-.49),c(0,-.49),w*2+.14,.77,0x848883);
      b.beam(a(0,.44),c(0,.44),.53,.9,concrete);
      for (const k of [-1,1]) {
        const edge = k*(w-.19);
        b.beam(a(edge,.33),c(edge,.33),.33,.68,concrete);
        b.beam(a(edge,.7),c(edge,.7),.22,.079,white);
      }
    }});
  // The two-lane riverside road is fenced off from SR 599, not another
  // motorway lane. It connects the three streets below the guideway.
  // S 116th turns along the bank before SR 599. Begin on the cross
  // street's flat pavement so the outside lane also makes the turn.
  const turn = interurban.map(([m,u,h=.112])=>at(streetSeam(route,m),u,h));
  road('Interurban Ave S',turn,2,{speed:11,onSpan(a,c,w) {
    const z = a(0)[2];
    if (z < 18 || z > 65) return;
    b.beam(a(w+1.08,1.23),c(w+1.08,1.23),.064,.071,steel);
    b.box(...a(w+1.08,.56),.089,1.43,.093,steel);
    shrub(b,...a(-w-2.13,.63),3.14,1.71,4.31);
    tree(b,...a(-w-5.92,-.13),7.92+Math.sin(z)*2.1,.5+.4*Math.cos(z));
  }});
  const curb = roadCenter(1)-MID;
  const tie = m => (u,h=0) => at(streetSeam(route,m),curb+u,h);
  const startEdge = tie(7842), endEdge = tie(7916);
  road('E Marginal Way S',[startEdge(0),at(7845,curb,.09),at(7852,curb,1.52),
    at(7873,curb,6.84),at(7897,curb,6.84),at(7913,curb,.31),endEdge(0)],2,
    {speed:9,frontage:true,startEdge,endEdge,onSpan(a,c,w,raised) {
      if (!raised) return;
      for (const z of [-11,14,43]) {
        if (a(0)[2]>z || c(0)[2]<=z) continue;
        const pier = z===43 ? c : a;
        b.beam(pier(-5.2,-1.33),pier(5.2,-1.33),1.17,.87,concrete);
        for (const k of [-1,1]) {
          const [x,h,v] = pier(k*2.57,-1.31);
          b.cyl(x,(h-1)/2,v,.61,h+1,concrete);
        }
      }
      for (const k of [-1,1]) {
        b.beam(a(k*(w-.12),1.07),c(k*(w-.12),1.07),.081,.088,steel);
        b.box(...a(k*(w-.12),.55),.098,1.12,.098,steel);
      }
    }});
  b.finish();
  return { root, paths, vehicles:traffic(), marker };
}

// Keep the interstate running beneath the Link curve at the east end
// of the channel. The Bellevue Way connector crosses both carriageways.
function eastChannel(root,route,frame,marker) {
  const {road,paths,traffic} = roadNetwork(root);
  const at = trackCoordinates(route,frame);
  const join = side => freewayEdge(route,at,route.geo.outbound(marker),side,roadHalfWidth(4));
  const east = join(1), west = join(-1);
  const b = new Parts(root,bridge,true);
  const fork = [];
  const pavement = (a,c,w) => {
    b.beam(a(0,-.55),c(0,-.55),2*w+.23,.91,0x828888);
    for (const k of [-1,1]) {
      const [x,,z] = a(k*w);
      if (k>0 && x < -24 && z < 11) {
        if (!fork.length) fork.push(a(w));
        fork.push(c(w));
        continue;
      }
      b.beam(a(k*w,.23),c(k*w,.23),.26,.52,concrete);
      b.beam(a(k*w,.53),c(k*w,.53),.25,.087,white);
    }
  };
  // The outbound rail bend is closer to the station. Keep the westbound
  // lanes beside the eastbound ones, clear of the street under the viaduct.
  const curve = route.reverse ? [[-18,.06,59],[5,.06,50],[15,.06,37],[18.55,.05,23]] :
    [[-38,.06,55],[-18,.06,44.5],[2,.06,31.3],[13.5,.06,20],[17.9,.05,10]];
  road('I-90 West', [[-181,.06,86],[-96,.06,66],[-55,.06,62],...curve,west(0)],
    4,{oneWay:true,speed:23,onSpan:pavement,endEdge:west});
  road('I-90 East',[east(0),[-18.55,.05,13],[-23,.06,25],[-38,.06,37],
    [-68,.06,46],[-98,.06,49],[-181,.06,69]],4,{oneWay:true,speed:23,onSpan:pavement,startEdge:east});
  // Grow the exit out of I-90's sampled shoulder. A separate rectangular
  // start left a triangular hole and a barrier across the first lane.
  const vertices = [], colors = [], half = roadHalfWidth(2);
  const wing = fork.map(([x,y,z],i) => (u,h=0) => {
    const d = (u+half)*i/(fork.length-1);
    return [x-d*.8,y+h,z-d*.6];
  });
  for (let i=1; i<wing.length; i++) {
    const a = wing[i-1], c = wing[i];
    carriageway((l,r,tint) => {
      const p = a(l-LANE), q = a(r-LANE), u = c(r-LANE), v = c(l-LANE);
      vertices.push(...p,...q,...u,...p,...u,...v);
      colors.push(tint,tint);
    },2,false,LANE,half-LANE,half-LANE);
    b.beam(a(half,.28),c(half,.28),.26,.56,concrete);
    b.beam(a(half,.58),c(half,.58),.25,.087,white);
  }
  surfaceFinish(faces(root,vertices,colors).material,'asphalt');
  // Bellevue Way passes under Link *before* reaching the station entrance.
  // Use the straight street's tangent, not the turning rail alignment.
  const [curb,offset] = SOUTH_BELLEVUE.entries[0], south = SOUTH_BELLEVUE.center+offset;
  const [x,,z] = at(south), [u,,v] = at(south+1);
  const approach = (left,along,h=0) => [x+(v-z)*left+(u-x)*along,.086+h,z-(u-x)*left+(v-z)*along];
  const endEdge = (offset,h) => approach(curb-flared(offset),-MOUTH,h);
  const bend = route.reverse ? [approach(-20,-62),approach(-22,-39),approach(-19,-24)] :
    [approach(-37,-11.5),approach(-22,-14)];
  const start = wing.at(-1), foot = [-30,.118,85];
  const angle = Math.atan2(bend[0][0]-foot[0],bend[0][2]-foot[2]);
  const landing = (u,h=0) => [-25-u*Math.cos(angle),.093+h,82+u*Math.sin(angle)];
  road('Bellevue Way SE ramp',[start(0),[-36,.93,16],[-44,4.13,21],[-54,7.67,32],
    [-56,7.77,52],[-54,7.55,75],[-48,5.09,86],[-39,2.33,88],foot,landing(0)],2,
    {oneWay:true,speed:13,startEdge:start,endEdge:(u,h) => landing(u*CURB/half,h),onSpan(a,c,w,raised) {
      if (raised || a(0)[2]>20) return;
      b.beam(a(w,.28),c(w,.28),.26,.56,concrete);
      b.beam(a(w,.58),c(w,.58),.25,.087,white);
    }});
  road('Bellevue Way SE',[landing(0),...bend,approach(-4,-15.8),approach(7,-15.8),
    approach(17,-16.9),approach(24,-15.4),approach(29,-11.5),endEdge(0)],2,
    {speed:10,frontage:true,startEdge:landing,endEdge});
  for (const [x,h,z,angle] of [[-44,4.13,21,-.94],[-54,7.67,32,-.43],[-56,7.77,52,0],
    [-54,7.55,75,.25],[-39,2.33,88,PI/2]]) {
    b.cyl(x,(h-1.78)/2,z,.75,h-.93,concrete);
    b.box(x,h-1.49,z,6.84,.88,1.57,0x959999,0,angle);
  }
  for (let i=0; i<11; i++) {
    const x = -68-i*10, z = 73+i*2.37;
    tree(b,x,-.27,z,7+i%4*1.83,.08*i);
    shrub(b,x,.42,z+1.83,4.56,1.49,3.67);
  }
  for (const [x,z] of [[-8,16],[-9,22],[-12,29],[-14,35],[-21,40],[-26,46],[-32,50]]) {
    if (!route.reverse && z>=35) break;
    shrub(b,x,.52,z,2.68,1.01,2.74);
    if (z >= 29) tree(b,x,0,z,5.21+.047*z,.4);
  }
  for (let i=0; i<12; i++) {
    const x = -76-i*8.2, z = 34+i*.91;
    shrub(b,x,.65,z,3.02,1.6,2.97);
    tree(b,x,-.31,z-3,6.72+i%3*1.84,.43);
  }
  b.finish();
  return {root,paths,vehicles:traffic(),marker};
}

// As Link turns back toward Redmond, the freeway leaves its side and
// continues over Bear Creek and the railway. Both directions meet the
// last tangent of the streamed 520 pavement beside Marymoor Village.
function bearCreek(root, route, frame, marker) {
  const {road,paths,traffic} = roadNetwork(root);
  const at = trackCoordinates(route,frame);
  const b = new Parts(root,bridge,true);
  const center = [[42,0,0],[45,.12,9],[49,1.18,22],[56,6.91,49],[57,12.22,73],
    [57,16.75,93],[57,17.8,119],[57,17.8,150],[57,14.23,176],[57,9.23,203],
    [57,7.57,232],[57,7.38,247],[57,7.38,274],[57,4.68,294],[57,.16,326],[57,.1,341]];
  for (const side of [-1,1]) {
    const join = freewayEdge(route,at,platformAt(route,marker),-side,roadHalfWidth(3));
    const points = center.map(([x,y,z]) => [x+side*6.05,y,z]);
    points[0] = join(0);
    if (side > 0) points.reverse();
    road('SR 520 '+(side > 0 ? 'West' : 'East'),points,3,
      {speed:21,oneWay:true,startEdge:side<0 && join,endEdge:side>0 && join,onSpan(a,c,w,raised) {
        if (raised) return;
        for (const k of [-1,1]) {
          const edge = k*(w-.16);
          b.beam(a(edge,.33),c(edge,.33),.31,.68,concrete);
          b.beam(a(edge,.67),c(edge,.67),.22,.079,white);
        }
      }});
    for (const [x,y,z] of center.slice(3,-2)) {
      if (z === 119 || z === 150) continue;
      const u = x+side*6.05;
      b.box(u,y-1.28,z,10.66,.84,2.11,0x8b9394);
      for (const offset of [-3.24,3.24]) {
        b.cyl(u+offset,(y-1.98)/2,z,.74,y-1.16,concrete);
        b.cyl(u+offset,-.16,z,1.02,.83,0x787e80);
      }
    }
    for (const u of [-3,0,3]) for (let i=4; i<center.length-2; i++) {
      const at = ([x,y,z]) => [x+side*6.05+u,y-1.58,z];
      b.beam(at(center[i]),at(center[i+1]),.41,1.22,0x717f82);
    }
  }
  b.box(57,-.34,333,23.57,.8,18.6,concrete);
  for (const x of [42,72]) {
    b.cyl(x,4.06,249,.12,8.25,steel);
    b.box(x,8.06,249,4.11,.2,.33,white);
    for (let i = 0; i < 4; i++) {
      const z = 295+i*8;
      tree(b,x,-.17,z,7.46+i*.88,.23);
      shrub(b,x,.59,z+3,2.53,1.17,3.47);
    }
  }
  b.finish();
  return {root, paths, vehicles:traffic(), marker};
}

export function bridgeSigns(crossing,district) {
  const b = new Parts(district.root,railSteel,true);
  if (crossing.marker === 7860) {
    gantry(b,[-104,.05,26.68],-PI/2,7.5,[{shield:599,direction:'SOUTH',lines:['Tukwila']}]);
  } else if (crossing.marker === 6468) {
    gantry(b,[-116,.06,53.05],1.806,13.79,[
      {shield:90,direction:'EAST',lines:['Spokane']},
      {exit:'10B',lines:['Richards Rd','Factoria Blvd']}
    ]);
    gantry(b,[-95,.06,65.93],-1.37,13.79,[
      {shield:90,direction:'WEST',lines:['Seattle']},
      {exit:'9',lines:['Bellevue Way SE']}
    ]);
  } else if (crossing.marker === 9700) {
    gantry(b,[50.95,17.8,139],PI,10.5,[
      {shield:202,lines:['Redmond Way','Sammamish'],turn:1}
    ]);
  } else if (crossing.marker === 1832) {
    b.cyl(-77.3,2.12,-19.71,.079,4.2,steel);
    streetBlade(b,'NE 117th St',-77.3,3.7,-19.61,0);
    streetBlade(b,'1st Ave NE',-77.42,3.01,-19.71,-PI/2);
  } else {
    const {deck,name,half,marker} = crossing;
    if ([5322,5959,6031].includes(marker)) {
      const dir = marker===5959 ? 1 : -1, z = dir*(half+.26);
      const station = marker===5322 ? 'JUDKINS PARK' : 'MERCER ISLAND';
      b.box(0,deck+3.37,z,3.82,.69,.15,steel);
      panel(district.root,print(`${station} STATION`,'#edf4ef','#43505a',768,120),
        0,deck+3.37,z-dir*.081,3.72,.59,dir>0 ? PI : 0);
    }
    for (const k of [-1,1]) {
      const x = k*((k > 0 ? crossing.left : crossing.right)-(crossing.plaza ? 5.5 : 0));
      const y = crossing.plaza ? .15 : deck;
      b.cyl(x,y+2.06,k*(half+.89),.077,4.21,steel);
      const label = marker === 331 && k > 0 ? '230th St SW' : name;
      streetBlade(b,label,x,y+3.68,k*(half+1),k > 0 ? 0 : PI);
      if (marker === 5959 || marker === 6031) {
        const corner = k*55.43;
        b.cyl(corner,2.01,-half-.65,.081,4.06,steel);
        streetBlade(b,k>0 ? 'N Mercer Way' : 'SE 27th St',corner-.15*k,3.41,-half-.65,-k*PI/2);
      }
      if (marker === 9262 && k < 0) {
        const corner = x-crossing.run+1.42;
        b.cyl(corner,2.23,half+1.48,.082,4.5,steel);
        streetBlade(b,'156th Ave NE',corner+.14,3.47,half+1.48,PI/2);
        streetBlade(b,name,corner,4.13,half+1.61,0);
      }
    }
  }
  b.finish();
}

// These streets cross only the cutting. The outer ends are intersections
// on Spring Boulevard and NE 16th, not elevated freeway approaches.
function springStreet(root,{name,lanes,deck,half,right,left,marker}) {
  const { road, paths, traffic } = roadNetwork(root);
  const b = new Parts(root,bridge,true);
  road(name,[[-right,.11,0],[-15,.11,0],[-9,deck,0],[9,deck,0],[22,.11,0],[left,.11,0]],lanes,
    { speed:8, deck:()=>false, onSpan(a,c,w) {
      const x = (a(0)[0]+c(0)[0])/2;
      if (a(0)[0] < -17 || c(0)[0] > left-4) return;
      b.beam(a(0,-.39),c(0,-.39),w*2+.04,.76,concrete);
      for (const k of [-1,1]) {
        const u = k*(w+.78);
        b.beam(a(u,-.31),c(u,-.31),1.61,.88,concrete);
        if (Math.abs(x) > 13) continue;
        b.box(...a(u,.62),.09,1.14,.09,steel);
        for (const h of [.51,1.16]) b.beam(a(u,h),c(u,h),.078,.069,steel);
      }
    }});
  for (const k of [-1,1]) {
    b.box(k*10.11,(deck-8.54)/2,0,1.25,deck+7.19,half*2+2.92,concrete);
    b.box(k*10.11,deck-.83,0,1.71,.37,half*2+3.31,silver);
  }
  b.finish();
  return {root,paths,vehicles:traffic(),marker};
}

// This bridge turns south along the west side of Link. A straight span
// across both rights of way would land in the houses on 3rd Ave NE.
function ne117th(root, crossing) {
  const { road, paths, traffic } = roadNetwork(root);
  const { marker, name, deck } = crossing;
  const b = new Parts(root,bridge,true);
  road(name,[[-86,.09,-15],[-77,.09,-15],[-62,3.76,-13],[-51,6.45,-10],[-39,deck,-6],
    [-25,deck,0],[-15,6.66,9],[-11,5.56,19],[-10,1.94,36],[-10,.1,46],[-10,.1,55]],2,
    { speed:9, onSpan(a,c,half,raised) {
      for (const k of [-1,1]) {
        const u = k*(half+.38);
        b.beam(a(u,-.11),c(u,-.11),.83,.45,concrete);
        if (!raised) continue;
        b.beam(a(u,1.19),c(u,1.19),.095,.09,steel);
        b.box(...a(u,.59),.091,1.2,.092,steel);
      }
    } });
  for (const [x,y,z] of [[-52,6.29,-10],[-13,6.24,13],[-10,2.43,34]]) {
    b.cyl(x,(y-1.41)/2,z,.72,y-.83,concrete);
    b.box(x,y-1.21,z,3.47,.76,3.72,concrete);
  }
  for (const [x,z,w,d] of [[-82,-9,8,43],[-10,49,8,13]]) b.box(x,-.37,z,w,.82,d,concrete);
  b.finish();
  return { root, paths, vehicles:traffic(), marker };
}

function trail195(root,{deck,right,left,half}) {
  const b = new Parts(root,bridge,true);
  const middle = (left-right)/2, length = left+right;
  b.box(middle,deck-.29,0,length,.58,half*2,concrete);
  for (const x of [-right,-10,left]) {
    b.cyl(x,(deck-.9)/2,0,.67,deck-.37,concrete);
    b.box(x,deck-.81,0,1.55,.58,half*2,steel);
  }
  for (const k of [-1,1]) {
    const z = k*half, x = k < 0 ? -right : left;
    for (const y of [.12,1.22,2.23]) b.box(middle,deck+y,z,length,.076,.075,steel);
    for (let u=-right; u<=left; u+=.69) b.box(u,deck+1.13,z,.036,2.24,.051,steel);
    walkway(root,[[x,deck,0],[x+k*9,deck-.92,0],[x+k*23,2.42,0],[x+k*32,.09,0]],half*2);
    b.box(x+k*34,-.37,0,8,.92,5,concrete);
    for (const side of [-1,1]) {
      b.cyl(x+k*33,.66,side*1.27,.096,1.24,0xf1b437);
      shrub(b,x+k*30,.71,side*3.21,2.18,1.53,1.84);
      tree(b,x+k*29,0,side*5.44,9.23,.55);
    }
  }
  b.finish();
  return {root};
}

// A single group owns both approaches, bearings, joints, parapets and
// traffic. Cutting away just the bridge span leaves ramps hanging in air.
export function roadBridge(parent, route, crossing) {
  const { s, name, lanes, half, right, left, deck, run, marker, bend } = crossing;
  const frame = trackFrame(parent,route,s), root = bridgeCover(frame);
  if (marker === 7860) return southBank(root,route,frame,marker);
  if (marker === 6468) return eastChannel(root,route,frame,marker);
  if (marker === 9700) return bearCreek(root,route,frame,marker);
  if (marker === 1832) return ne117th(root,crossing);
  if (marker === 785) return trail195(root,crossing);
  if (crossing.plaza) return springStreet(root,crossing);
  const b = new Parts(root,bridge,true), metal = b.layer(railSteel);
  const {road, paths, traffic} = roadNetwork(root);
  const end = .095, rise = deck-end;
  const entry = [974,5322,5959,6031].includes(marker);
  const dir = marker === 5959 ? 1 : -1;
  const approach = (x,k) => {
    const points = [[x,deck,0],[x+k*run*.46,deck-rise*.44,k*bend*.38],[x+k*run,end,k*bend]];
    // Traffic reaches the yield line, not the landscaped center island.
    if (marker !== 5959 || k < 0) points.push([x+k*(run+6),end,k*bend]);
    return points;
  };
  const points = [...approach(-right,-1).reverse(),[-9,deck,0],[9,deck,0],...approach(left,1)];
  const cheeks = [];
  // Sample the actual road edges. Straight beams spanning an entire
  // approach leave daylight under the eased crest and across bends.
  // Leave the bus entrance and the turns onto 80th clear of raised curbs.
  const opening = (x,k) => k<0 && (marker===974 && x>17 && x<37 || marker===6031 && Math.abs(x)>57.65);
  road(name,points,lanes,{speed:10,opening:(a,c,k)=>opening((a.x+c.x)/2,k),onSpan(a,c,half,raised) {
    const x = (a(0)[0]+c(0)[0])/2;
    const ramp = x < -right || x > left;
    for (const k of [-1,1]) {
      if (opening(x,k)) continue;
      const u = k*(half+.65);
      b.beam(a(u,-.26),c(u,-.26),1.41,.78,concrete);
      if (ramp) {
        const [x,y,z] = a(u,-.57), [p,q,r] = c(u,-.57);
        cheeks.push(x,-.74,z, p,-.74,r, x,y,z, x,y,z, p,-.74,r, p,q,r);
      }
      if (!raised || entry && k === dir && Math.abs(Math.abs(x)-(marker === 974 ? 7 : 0)) < 2.2) continue;
      metal.beam(a(u,1.11),c(u,1.11),.078,.091,steel);
      metal.box(...a(u,.58),.072,1.08,.074,steel);
      if (marker === 331) {
        metal.beam(a(u,2.27),c(u,2.27),.1,.1,steel);
        metal.box(...a(u,1.71),.072,1.21,.074,steel);
      }
    }
  }});
  for (const k of [-1,1]) {
    const head = k < 0 ? -right : left, foot = head+k*run;
    b.box(foot+k*3,-.26,k*bend,6,.58,half*2,concrete);
    const corner = foot+6*k;
    if (crossing.through) {
      for (let i=-half+1; i<half; i+=1.45)
        b.box(foot-.36*k,end+.12,k*bend+i,2.16,.022,.59,white);
    } else if (marker === 5959 || marker === 6031) {
      // The station district owns N Mercer Way and the SE 27th St
      // frontage, including the roundabout at the north end of 77th.
      b.layer(asphalt).box(corner-1.64*k,.03,0,5.7,.106,half*2+.63,roadColor);
      for (let i=-half+1; i<half; i+=1.17)
        b.box(foot+1.16*k,.157,i,1.91,.023,.54,white);
    } else {
      road(`${name} approach`,[[corner,.105,-20],[corner,.108,0],[corner,.105,20]],2);
      b.box(corner,-.35,0,7.66,.86,40,concrete);
      for (const side of [-1,1]) {
        b.box(corner+4.5*k,-.33,side*10,1.43,1.01,20,concrete);
        for (const i of [11,17]) {
          shrub(b,corner+5.46*k,.39,side*i,1.24,.94,2.39);
          if (i === 17) tree(b,corner+5.59*k,0,side*i,6.52,.34);
        }
      }
      for (let i = -half+1; i < half; i+=1.45)
        b.box(foot+2.32*k,end+.037,i,2.16,.022,.59,white);
    }
    b.box(head,deck/2-.44,0,1.56,deck-.42,half*2,concrete);
    metal.box(head,deck-.95,0,1.62,.31,half*2+.08,steel);
    if (marker===331) continue;
    const base = Math.min(0, route.height(s)-STREET_Y-.27);
    const pier = k*9.38;
    b.box(pier,(base+deck-1.2)/2,0,1.15,deck-1.2-base,half*1.69,concrete);
    b.box(pier,deck-1.27,0,1.84,.79,half*1.95,0x9b9f9f);
    b.box(pier,base+.28,0,1.71,.68,half*1.84,0x91968f);
  }
  for (const k of [-1,1]) {
    const z = k*(half+.65);
    for (let x = 8-right; x < left; x+=23) {
      if (opening(x,k) || entry && marker!==974 && k===dir && Math.abs(x)<2.2) continue;
      metal.cyl(x,deck+3.86,z,.082,7.62,steel);
      metal.beam([x,deck+7.61,z],[x,deck+8,z-k*1.69],.12,.11,steel);
      metal.box(x,deck+7.92,z-1.79*k,.39,.103,.86,white);
    }
  }
  for (let i = -half+1; i < half; i+=2.33) {
    b.box((left-right)/2,deck-1.07,i,left+right,.34,.46,0x878e8c);
    metal.box((left-right)/2,deck-1.26,i,left+right,.087,.66,0x657476);
  }
  if (marker===974) streetEntry(b,route.height(s)-STREET_Y,0,dir,0xb75d3a,deck,half+.42);
  else if (entry) medianHall(b,route.height(s)-STREET_Y,dir,deck,half,marker);
  const walls = faces(root,cheeks,Array(cheeks.length/9).fill(0x969a92));
  surfaceFinish(walls.material,'bridge');
  b.finish();
  return {root, paths, vehicles:traffic(), marker:crossing.marker};
}

// Build the elevator, headhouse and stairs with the same batch as the
// crossing so the landing cannot disappear independently of the span.
export function streetEntry(b,h,z,dir,accent,deck,edge) {
  for (const k of [-1,1]) {
    const x = k*7, pos = z+dir*(edge+2.34);
    b.box(x,deck-.16,pos,3.66,.57,4.96,concrete);
    b.layer(glazing).box(x+.74,(h+.56+deck+3.67)/2,pos,1.21,deck+3.11-h,3.75,0x597d8a);
    for (const edge of [-1,1]) b.box(x+.74+edge*.62,(h+.56+deck+3.67)/2,pos,.14,deck+3.11-h,3.87,accent);
    for (let y = h+1; y < deck+3.65; y += 1.23) b.box(x+.74,y,pos,1.36,.103,3.92,silver);
    b.box(x,deck+3.76,pos,3.54,.24,5.72,silver,0,0,.13);
    for (const end of [-1,1]) b.box(x-1.6,deck+1.94,pos+end*2.07,.13,3.75,.14,steel);
    stairs(b,x-.73,pos+dir*2.44,deck+.11-h-.54,1.41,dir,h+.54);
  }
}

function medianHall(b,h,dir,deck,half,marker) {
  const park = marker===5322, glass = b.layer(stationGlass), metal = b.layer(railSteel);
  const lift = dir*(half+2.76), head = lift+dir*2.44, floor = h+.523;
  const rise = deck+.11-floor, run = rise*1.63, roof = deck+4.16;
  const at = t => head+dir*run*t, start = lift-dir*2.48;
  const length = run+4.92, mid = (start+at(1))/2;
  b.box(0,deck-.16,lift,3.66,.54,4.96,concrete);
  // Keep the view of the under-bridge monitor past the two 23rd Ave lifts.
  for (const v of park ? [lift-.87,lift+.87] : [lift]) {
    const x = park ? .4 : 0, depth = park ? 1.66 : 3.31, trim = park ? 0xab824d : white;
    b.layer(glazing).box(x,(floor+roof)/2,v,1.02,roof-floor,depth,0x536f7c);
    for (const k of [-1,1]) {
      for (const dz of [-.48,0,.48]) metal.box(x+k*.52,(floor+roof)/2,v+depth*dz,.084,roof-floor,.098,trim);
      for (let y=floor+.3; y<roof; y+=1.17) metal.box(x+k*.52,y,v,.1,.084,depth,trim);
      for (const y of [floor,deck+.11]) {
        metal.box(x,y+1.19,v+k*depth/2,1.03,2.36,.069,steel);
        for (const side of [-1,1]) metal.box(x+side*.225,y+1.11,v+k*(depth/2+.04),.432,2.21,.048,silver);
      }
    }
  }
  stairs(b,0,head,rise,1.44,dir,floor);
  b.beam([0,deck-.13,head],[0,floor-.24,at(1)],1.56,.36,concrete);
  const bays = Math.round(run/2.4), sill = floor+2.77;
  for (const k of [-1,1]) {
    const x = k*1.64;
    metal.box(k*1.31,roof,mid,1.39,.22,length+.62,white);
    metal.box(x,roof-.14,mid,.23,.29,length+.76,steel);
    glass.box(x,deck+2.12,lift,.057,4.03,4.92,0xa0cdd7);
    for (const z of [start,lift]) metal.box(x,deck+2.1,z,.135,4.03,.139,white);
    metal.box(k*.76,(floor+roof)/2,at(1),.12,roof-floor,.17,white);
    glass.box(x,(sill+roof)/2,at(.5),.064,roof-sill,run,0xaccdd4);
    for (const y of [sill,deck,roof-.44]) metal.box(x,y,at(.5),.138,.104,run,white);
    metal.box(x,(sill+roof)/2,at(1),.129,roof-sill,.14,white);
    for (let i=0; i<bays; i++) {
      const a = i/bays, c = (i+1)/bays;
      metal.box(x,(sill+roof)/2,at(a),.129,roof-sill,.14,white);
      metal.beam([x,sill,at(i%2 ? c : a)],[x,roof-.19,at(i%2 ? a : c)],.111,.136,steel);
      if (k>0) metal.box(0,roof-.14,at(c),3.44,.18,.132,white);
    }
  }
  metal.box(0,sill,at(1),3.42,.18,.19,silver);
  glass.box(0,roof,mid,1.26,.095,length+.62,0x9ac6ce);
  if (park) return;
  // Suspended lake motifs in the glass stair halls: amber paddles
  // above the west stair, a blue ribbed hull above the east stair.
  const z = at(.53), y = deck+1.36;
  metal.rod([0,y,z-3],[0,y,z+3],.059,steel);
  for (const k of [-1,1]) metal.rod([0,y,z+2.61*k],[0,roof,at(k<0 ? .33 : .67)],.028,steel);
  for (let i=-6; i<=6; i++) {
    const v = z+i*.43;
    if (marker===5959) {
      const k = i%2 ? -1 : 1;
      metal.rod([-.94*k,y+1.12,v],[.94*k,y-1.12,v],.043,0x945332);
      metal.ball(.97*k,y-1.19,v,.165,.51,.105,0xe29332,0,0,k*.68);
    } else {
      const w = 1.07-.019*i*i;
      for (const k of [-1,1]) {
        metal.rod([0,y,v],[w*.74*k,y+.32,v],.071,0x22459a);
        metal.rod([w*.74*k,y+.32,v],[w*k,y+1,v],.071,0x2c62b4);
      }
    }
  }
}

// A shared centerline gives each landing, rail and walking surface the
// same end coordinates, including on a bend or a change of grade.
export function walkway(parent, points, width, cycle = false) {
  const curve = new CatmullRomCurve3(points.map(p => new Vector3(...p)));
  const steps = Math.ceil(curve.getLength()/1.85);
  const b = new Parts(parent,bridge,true), rail = b.layer(railSteel);
  const vertices = [], colors = [];
  let prev;
  for (let i=0; i<=steps; i++) {
    const t = i/steps, p = curve.getPointAt(t), v = curve.getTangentAt(t);
    const norm = Math.hypot(v.x,v.z);
    const at = (u,h) => [p.x+v.z*u/norm,p.y+h,p.z-v.x*u/norm];
    if (prev) {
      const ribbon = (u,h,w,y,color) => {
        vertices.push(...prev(u,h),...prev(w,y),...at(w,y),...prev(u,h),...at(w,y),...at(u,h));
        colors.push(color,color);
      };
      ribbon(-width/2,0,width/2,0,cycle ? paving : 0xc2bdb2);
      ribbon(-width/2,-.36,width/2,-.36,concrete);
      for (const k of [-1,1]) ribbon(k*width/2,-.36,k*width/2,0,concrete);
      if (cycle) ribbon(-.062,.018,.062,.018,i%3 ? 0xe8bf59 : paving);
    }
    if (p.y >= .46) for (const k of [-1,1]) {
      const u = k*(width/2-.06);
      rail.box(...at(u,.59),.077,1.23,.083,steel);
      if (!prev) continue;
      for (const h of [.11,.59,1.18]) rail.beam(prev(u,h),at(u,h),.085,h > .2 ? .072 : .22,steel);
    }
    if (i%7 === 0 && p.y > .9) {
      b.cyl(p.x,(p.y-.48)/2,p.z,.44,p.y-.13,concrete);
      b.beam(at(-width*.46,-.51),at(width*.46,-.51),1.3,.46,silver);
    }
    prev = at;
  }
  const deck = faces(parent,vertices,colors);
  surfaceFinish(deck.material,cycle ? 'asphalt' : 'bridge');
  deck.castShadow = true;
  b.finish();
}

export function trailBridge(frame, stop) {
  const root = bridgeCover(frame);
  const north = stop.name === 'Northgate', arch = stop.name === 'Shoreline South/148th';
  const span = arch ? group(root) : root;
  if (arch) {
    // The steelwork is staged parallel to I-5 on the west side.
    // Shoreline delayed the lift across the freeway until 2027.
    span.position.set(-61,0,-10);
    span.rotation.y = PI/2;
  }
  const b = new Parts(span,bridge,true), metal = b.layer(railSteel);
  const z = north ? 24 : arch ? 0 : 30;
  const a = north ? -71 : arch ? -24 : -23, end = north ? -9 : arch ? 24 : 48;
  const h = north ? 6.41 : arch ? 1.41 : 7.86, length = end-a, mid = (a+end)/2;
  const width = 4.12, color = north ? 0x9aa7ac : arch ? 0xc6c5bf : 0x365456;
  b.box(mid,h-.26,z,length,.52,width,concrete);
  b.box(mid,h+.01,z,length,.024,.085,0xdab952);
  for (const x of [a+1.14,end-1.14]) {
    for (const k of [-1,1]) b.beam([x,-.4,z],[x+1.36*k,h-.54,z],1.31,.93,concrete);
    b.box(x,h-.76,z,3.7,.51,3.86,concrete);
  }
  for (const side of [-1,1]) {
    const edge = z+side*width/2;
    const top = t => h+(arch ? 1.27+10*Math.sin(t*PI) : north ? 2.16+2.45*Math.sin(t*PI) : 3.62);
    metal.box(mid,h+1.22,edge,length,.109,.124,color);
    metal.box(mid,h-.09,edge,length,.61,.24,steel);
    for (let i = 0; i <= 24; i++) {
      const x = a+i*length/24, y = top(i/24), u = x+length/24, v = top((i+1)/24);
      metal.box(x,(h+y)/2,edge,arch ? .057 : .12,y-h,.134,color);
      if (i === 24) continue;
      metal.beam([x,y,edge],[u,v,edge],arch ? .42 : .19,arch ? .63 : .23,color);
      if (!arch) {
        metal.beam([x,h+.14,edge],[u,v,edge],.08,.091,color);
        const slats = north ? 5 : 10;
        for (let j = 1; j < slats; j++) {
          const topY = y+(v-y)*j/slats, pos = x+(u-x)*j/slats;
          if (north) metal.box(pos,(h+topY)/2,edge,.036,topY-h,.12,color);
          else {
            // Overlake's green fins change from dark to bright as the
            // camera turns past the SR 520 trail bridge.
            const band = 1.45+.47*Math.sin(pos*.64)+.56*Math.cos(pos*1.92);
            metal.box(pos,(h+topY)/2,edge,.082,topY-h,.29,0x203d4e,0,side*.48);
            metal.box(pos,h+band/2,edge,.107,band,.25,j%3 ? 0x276543 : 0x509648,0,side*.48);
            metal.box(pos,(h+band+topY)/2,edge,.108,topY-h-band,.25,
              j%4 ? 0xaccb39 : 0x679c44,0,side*.48);
          }
        }
      }
    }
  }
  const pad = (x,v,w,d) => b.box(x,-.32,v,w,.9,d,0xbfbdb4);
  if (north) {
    // College approach over the wetlands and the separate 100th St spur.
    walkway(root,[[a,h,z],[-79,5.8,27],[-89,4.1,43],[-98,2.33,57],[-120,.12,59]],width,true);
    pad(-123,59,9,8);
    b.box(-130,-.32,59,14,.9,4.31,paving);
    b.box(-137,-.32,53,4.31,.9,16,paving);
    b.box(-6.47,h-.23,z,5.34,.46,5.76,concrete);
    b.layer(glazing).box(-4.71,h+.58,z,.19,1.28,3.91,0x476678);
    for (const k of [-1,1]) metal.box(-6.47,h+.54,z+2.79*k,5.34,1.06,.1,steel);
    walkway(root,[[end,h,z],[-7.8,5.31,31],[-8.55,2.74,40],[-9,.11,48]],3.34,true);
    pad(-9,49,4.7,4.2);
  } else if (arch) {
    pad(0,0,56,14);
    pad(-16,-12,6,11.5);
    for (const x of [-21,-7,7,21]) {
      b.box(x,.54,0,1.21,.93,5.04,0xcb8e39);
      for (const side of [-1,1]) {
        b.box(x,5.33,side*3.17,.27,10.67,.26,0xe0a044);
        metal.beam([x,4,side*3.17],[x+3,.21,side*3.17],.16,.19,0xbe7830);
      }
      b.box(x,10.69,0,.33,.28,6.76,0xe5ab4e);
    }
    for (const k of [-1,1]) for (let i=-26; i<=26; i+=4) {
      if (k<0 && Math.abs(i+16)<4) continue;
      b.box(i,.52,k*6.6,3.97,.92,.44,(i+26)%8 ? white : 0xdb692e);
    }
    const landing = new Parts(root,bridge,true);
    walkway(root,[[-10.48,6.13,-37],[-10.48,5.88,-31],[-10.45,3.28,-14],[-9.4,.13,-2]],3.37,true);
    landing.box(-8.71,-.29,0,6,.88,10,concrete);
    landing.box(-10.48,5.81,-38,4.02,.61,2.84,concrete);
    landing.box(-10.48,3,-38,1.76,5.87,3.03,concrete);
    landing.box(-10.48,6.64,-39.28,3.96,1.03,.21,steel);
    for (let j=-2; j<=2; j++) landing.box(-10.48+j*.74,6.79,-39.14,.37,.59,.09,0xe88a2d,0,0,.42);
    landing.finish();
  } else {
    // 152nd Ave: the stairs and bike loop share the southeast landing.
    b.box(mid,h+3.63,z,length,.18,width+.43,0xbac5c3);
    for (let x = a+1; x < end; x+=.75) metal.box(x,h+3.49,z,.103,.12,width,white);
    b.box(a-2,h-.21,z,4.18,.42,5.02,concrete);
    stairs(b,a-2,z-2.5,h-.12,2.7,-1,.12);
    pad(a-2,z-16,6,5.77);
    walkway(root,[[a,h,z],[a-5,h,30],[-35,6.69,37],[-32,5.02,44],[-24,3.73,41],[-23,2,31],[-22,.12,21]],3.1,true);
    pad(-23,20,4,5);
    walkway(root,[[end,h,z],[52,7.1,30],[54,5.44,21],[55,2.56,7],[56,.12,-5]],width,true);
    pad(56,-6,8,6);
    b.box(55,.052,-11,4.08,.146,5.7,paving);
    b.box(54,.053,-7,21,.14,3.96,paving);
    b.box(64,.053,17,3.97,.14,50,paving);
    b.box(64,.137,17,.091,.024,49.9,0xe8bf59);
    walkway(root,[[64,.12,41],[63,.12,56],[58,.12,70],[48,.12,81],[45,.12,88]],3.45,true);
    for (const i of [-1,0,1,2,3]) {
      tree(b,59,.06,3+i*9,6.1+.69*i,.48);
      shrub(b,60.5,.68,3+i*9,1.45,1.04,3.62);
    }
  }
  b.finish();
}
