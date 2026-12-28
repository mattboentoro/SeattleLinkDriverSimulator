import { PI, Parts, ease, faces, group, mix } from './gfx.js';
import { platformAt } from './geography.js';
import { LAKE_BELLEVUE, MID, SOUTH_BELLEVUE, STREET_Y, SURREY_TURN, roadCenter, streetSeam } from './roads.js';
import { roadHalfWidth, roadNetwork, stationFrame, streetEdge, trackCoordinates } from './district-roads.js';
import { CURB, LANE, MOUTH, WALK, asphalt, flared, paint, sidewalk } from './pavement.js';
import { bridge, railSteel, surfaceFinish } from './surfaces.js';
import { shrub, tree } from './vegetation.js';

const concrete = 0xc3c5be, white = 0xf4f1e8, steel = 0x344e5d;
const p = (x, z, y = .06) => [x, y, z];

// Each street stops at the outside of the crosswalk. A single paved
// intersection owns the turns, so no sidewalk or centerline spans a lane.
function stationJunction(frame, x, y, z, west) {
  const vertices = [], colors = [];
  const quad = (a,b,c,d,color) => {
    vertices.push(...a,...b,...c,...a,...c,...d);
    colors.push(color,color);
  };
  const radius = MOUTH-CURB, width = CURB+LANE;
  quad([x-width,y,z-CURB],[x-width,y,z+CURB],[x+width,y,z+CURB],[x+width,y,z-CURB],asphalt);
  const arms = [[1,0,west],[0,1,true],[-1,0,true],[0,-1,true]];
  for (const [i,[dx,dz,open]] of arms.entries()) {
    const w = dx ? CURB : width, start = dx ? width : CURB;
    const at = (u,v) => [x+dx*v-dz*u,y,z+dz*v+dx*u];
    const rect = (a,b,c,d,color) => quad(at(a,start+c),at(b,start+c),at(b,start+d),at(a,start+d),color);
    if (!open) {
      rect(-w-radius,w+radius,0,WALK-CURB,sidewalk);
      continue;
    }
    rect(-w,w,0,.6,asphalt);
    const stripes = 2*Math.round(w*2);
    for (let j=0; j<stripes; j++)
      rect(-w+2*w*j/stripes,-w+2*w*(j+1)/stripes,.6,2.41,j%2 ? paint : asphalt);
    rect(-w,w,2.41,2.78,asphalt);
    rect(-w,.42-w,2.78,3.07,asphalt);
    rect(.42-w,-.17,2.78,3.07,paint);
    rect(-.17,w,2.78,3.07,asphalt);
    rect(-w,w,3.07,radius,asphalt);
    if (!arms[(i+1)%4][2]) continue;
    const arc = (j,r) => at(w+radius-r*Math.cos(j*PI/16),start+radius-r*Math.sin(j*PI/16));
    for (let j=0; j<8; j++) {
      const a = arc(j,radius), c = arc(j+1,radius);
      vertices.push(...at(w,start),...c,...a);
      colors.push(asphalt);
      quad(a,c,arc(j+1,MOUTH-WALK),arc(j,MOUTH-WALK),sidewalk);
    }
  }
  surfaceFinish(faces(frame,vertices,colors).material,'asphalt');
}

export function southBellevueRoads(frame,route) {
  const {road,paths,traffic} = roadNetwork(frame), at = trackCoordinates(route,frame);
  const {center,entries,end} = SOUTH_BELLEVUE;
  const [[sx,south],[mx,middle],[nx,north]] = entries;
  const trim = new Parts(frame,bridge,true);
  const h = .086, street = (u,v) => [u,h,v];
  for (const [x,z] of entries) stationJunction(frame,x,h,z,z===middle);
  for (let i=1; i<entries.length; i++) {
    const [a,b] = entries[i-1], [x,z] = entries[i];
    const startEdge = u => street(a-u,b+MOUTH), endEdge = u => street(x-u,z-MOUTH);
    const span = z-b-2*MOUTH;
    const sweep = Array.from({length:7},(_,j) => street(mix(a,x,ease(j/6)),b+MOUTH+span*j/6));
    road('Bellevue Way SE',sweep,4,{frontage:true,speed:11,startEdge,endEdge,onSpan(a,c,w) {
      if (a(0)[2]<b+MOUTH+1 || c(0)[2]>z-MOUTH-1) return;
      trim.beam(a(0,.056),c(0,.056),.56,.117,0xb4aa91);
      if (z!==north || Math.abs(a(0)[2]-23.2)<2.5) return;
      // Pedestrian rail on the bus side of the raised sidewalk.
      for (const rise of [.48,1.01]) trim.beam(a(w,rise),c(w,rise),.052,.052,0x99a5aa);
      trim.cyl(...a(w,.51),.046,1.03,steel);
    }});
  }
  // Join the lane samples across the crosswalks. Cars must pass through
  // the 112th signal rather than respawning on the previous block.
  for (const [lane,next] of paths.splice(4).entries()) {
    const first = paths[lane];
    const [a,b] = lane<2 ? [next.line,first.line] : [first.line,next.line];
    const start = a.at(-1);
    const gap = Array.from({length:9},(_,j) => start.map((v,i) => mix(v,b[0][i],(j+1)/10)));
    first.line = a.concat(gap,b);
    first.length += 2*MOUTH+next.length;
  }
  const entry = x => x-MOUTH-LANE;
  road('South garage entrance',[street(entry(sx),south),street(-20,south)],2,{frontage:true});
  road('South Bellevue Station',[street(entry(mx),middle),street(-16,middle)],2,{frontage:true});
  road('North garage entrance',[street(entry(nx),north),street(-14,north),street(-34,north),
    street(-44,51),street(-51,43),street(-51,36),street(-47,30.5),street(-40,29)],2,
    {frontage:true,startEdge:u => street(entry(nx),north-u)});

  // The bus island lies between the arterial and Link. Both halves feed
  // the transit drive, separate from the south short-stay parking court.
  road('South Bellevue bus loop',[[14.1,.127,middle+3.65],street(14.1,2),street(14.1,28),
    street(12.7,36),street(6,42),street(-4,43),street(-9,45),[-10,.127,north-3.65]],1,{marked:false});
  road('South Bellevue bus bays',[[22.4,.127,middle+3.65],street(22.4,3),street(22.4,21),
    street(20.6,30),street(15,37),street(6,42)],1,{marked:false});
  road('Short-term parking',[[14.35,.127,south+3.65],street(14.35,-25),[14.35,.127,middle-3.65]],
    1,{marked:false});

  // Meet the first complete two-meter cell, including the odd return grid.
  const marker = streetSeam(route,end);
  const curb = roadCenter(1)-MID, tie = (u,rise=0) => at(marker,-curb+u,rise);
  road('Bellevue Way SE north',[street(nx,north+MOUTH),street(nx-1,70),street(20,88),
    at(6691,-curb,.052),tie(0)],2,{speed:11,frontage:true,
      startEdge:u => street(nx-flared(u),north+MOUTH),endEdge:tie});
  trim.finish();
  return {root:frame,paths,vehicles:traffic(),marker:center};
}

// East/south frame at the center of Downtown. Only the two outer stations
// need to follow the slightly different playable curves on a return trip.
export function bellevueFrame(parent, route) {
  const root = stationFrame(parent, route, route.stops.find(st => st.code === 58));
  root.name = 'Bellevue corridor';
  root.rotation.y -= PI / 2;
  root.updateMatrix();
  return root;
}

// The flat platform stays at its original open-cut elevation. The street
// drops away beneath its east end into the 112th / I-405 depression.
function terrain(root, cutaways, sixth, ground) {
  const vertices = [], colors = [];
  const flush = (name, parent = root) => {
    const mesh = faces(parent, vertices, colors);
    ground?.drape(mesh, root);
    if (name) {
      mesh.name = name;
      cutaways.push(mesh);
    }
    vertices.length = colors.length = 0;
  };
  // Sample the displacement field across long slopes instead of stretching
  // one pair of triangles from East Main all the way to Wilburton.
  const strip = ([a,lo], [b,hi], from, to, color, alongZ = false) => {
    const cols = Math.ceil((b-a)/32), rows = Math.ceil((to-from)/32);
    const at = (i, j) => {
      const u = mix(a,b,i/cols), v = mix(from,to,j/rows), h = mix(lo,hi,i/cols);
      return alongZ ? p(v,u,h) : p(u,v,h);
    };
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const start = at(i,j), end = at(i+1,j+1);
      vertices.push(...start, ...at(i+1,j), ...end, ...start, ...end, ...at(i,j+1));
      colors.push(color, color);
    }
  };
  const grass = 0x819d60, bank = 0x62835a, city = 0x999c92;
  strip([-486,-12.34], [475,-12.34], -350, 380, grass);
  strip([144,-12.29], [160,-.14], -315, 345, bank);
  strip([160,-.14], [475,-.14], -308, 345, grass);
  strip([-486,4.4], [-97,4.4], -286, 52, city);
  strip([52,4.4], [111,8.25], -486, -53, city, true);
  strip([111,8.25], [135,8.25], -486, -122, grass, true);
  strip([111,8.25], [135,-.18], -122, -98, bank, true);
  strip([135,8.25], [155,-.13], -486, -157, bank, true);
  strip([-486,-.14], [18,-.14], 166, 345, 0x839761);
  strip([134,-2.2], [166,-.14], -153, -114, 0x839761, true);
  strip([-486,-.14], [-153,-.14], 134, 166, grass);
  strip([-114,-.14], [18,-.14], 134, 166, grass);
  strip([18,-.14], [43,-12.28], 134, 345, bank);
  strip([-54,-5.92], [2,-5.92], -10, 10, 0x75817c);
  strip([2,-5.92], [41,-12.23], -10, 10, 0x80915b);
  flush();
  strip([-97,4.4], [-53,4.4], -286, 52, city);
  flush('110th plaza lid');
  for (const [from, to] of [[-286,-9.5],[9.5,67]]) {
    strip([-53,4.4], [-48,4.4], from, to, city);
    if (from < 0) {
      strip([-48,4.4], [41,-12.22], from, -55, bank);
      strip([-48,4.4], [41,-12.22], -55, to, city);
      flush(null, sixth);
    } else {
      strip([-48,4.4], [41,-12.22], from, to, bank);
      flush('City Hall bank');
    }
  }
}

function eastMainRoads(road, at, route) {
  const side = (m, x = 20, h = .06) => at(m, x, h);
  const curb = roadCenter(1)-MID;
  const arterial = streetEdge(at,streetSeam(route,6856),curb,4);
  // Reach Main at its curb, not at its center after passing under the
  // first two lanes. Stop the approach parapets before the intersection.
  const main = side(7042,27)[0], corner = 114+roadHalfWidth(4);
  const endEdge = (u,h=0) => p(main+u,corner,8.55+h);
  road('112th Ave SE', [arterial(0),side(6867,18.2),side(6884),side(6960),side(7004),
    side(7020,20,1.1),p(main-2,137,4.38),p(main,124.75,8.32),endEdge(0)], 4,
    {speed:11,cover:true,startEdge:arterial,endEdge,deck:p => p.y>.32 && p.z>124});
  const residential = { marked:false };
  const turn = streetEdge(at,streetSeam(route,SURREY_TURN),-curb,2);
  road('SE 9th St approach',[turn(0),side(6846,-17.7),side(6851,-22),side(6854,-29,.09),
    side(6854,-33,.09)],2,{marked:false,startEdge:turn});
  road('111th Ave SE', [side(6854,-33),side(6950,-33),side(7002,-33)], 2, residential);
  road('110th Pl SE', [side(6854,-76),side(6930,-76),side(7003,-76)], 2, residential);
  for (const [name,m] of [['SE 2nd St',6971],['SE 4th St',6922],['SE 9th St',6854]])
    road(name,[side(m,-100,.09),side(m,-76,.09),side(m,-33,.09)],2,residential);
  road('111th Pl SE',[side(6841,-58,.1),side(6844,-51,.1),side(6854,-33,.1)],2,residential);
  road('Main St', [p(-350,114,8.55),p(-140,114,8.55),p(-102,114,8.55),
    p(-52,114,8.55),p(26,114,2),p(95,114,.95),p(155,114,.16),p(321,114,.16)], 4,
    { speed: 11, deck: p => p.x > -51 && p.x < 157 });
}

function downtownRoads(road, b, cross) {
  const floor = -12.11;
  road('112th Ave NE', [p(52,-269,-11.8),p(52,-95,-11.8),p(52,-19,-11.8),p(52,36,-11.8),
    p(42,71,-11.8),p(4,86,-5),p(-45,105,7.33),p(-55,114,8.55)], 4, { speed: 11, deck: p => p.y > -11.7 });
  for (const [x, name, lanes] of [[-84,'110th',4],[-169,'108th',4],[-249.5,'106th',2],[-332,'Bellevue Way',4]]) {
    road(name, [p(x,-207,4.58),p(x,-19,4.58),p(x,52,4.58),p(x,68,5.83),p(x,112,8.55)], lanes,
      { speed: 9, cover: name === '110th', deck: () => false });
  }
  road('Transit center', [p(-332,-19,4.72),p(-85,-19,4.72)], 4, { deck: () => false });
  // Follow the eased street grade, not the straight slope behind the
  // convention center. Otherwise the curb drops below the carriageway.
  const walk = new Parts(group(b.parent),bridge,true);
  let section = 0;
  const sixth = road('NE 6th St', [p(-85,-19,4.72),p(-48,-19,4.72),
    p(-13,-19,-1.46),p(27,-19,-8.9),p(42,-19,-11.64),p(52,-19,-11.64)], 4,
    { speed: 9, cover: true, deck: () => false, onSpan(a,c,w) {
      const x = a(0)[0];
      if (x < -74 || x > 41) return;
      for (const side of [-1,1]) {
        const edge = side*(w+1.16);
        walk.beam(a(edge,-.44),c(edge,-.44),2.36,1.14,concrete);
        walk.beam(a(side*w,.128),c(side*w,.128),.21,.065,white);
        if (section%4===0) {
          walk.cyl(...a(edge,3.17),.084,6.09,steel);
          walk.box(...a(edge-side*.56,6.24),.35,.17,1.55,white);
        }
      }
      if (x>-42 && x<35 && section%2) {
        walk.box(...a(-8.7,.14),1.61,.125,1.13,0x687951);
        tree(walk,...a(-8.7,.16),4.1+section%3,.54);
        shrub(walk,...a(-8.71,.43),1.43,.78,.84);
      }
      section++;
    }});
  sixth.add(walk.parent);
  walk.finish();
  // Keep the road and the sloping ground below it when only the end of
  // a car is behind the retaining wall.
  sixth.userData.bridge = true;
  road('I-405 South', [p(89,-338,floor),p(90,-112,floor),p(90,45,floor),p(94,174,floor),p(117,315,floor)], 4,
    { speed: 25, oneWay: true });
  road('I-405 North', [p(137,315,floor),p(122,174,floor),p(119,45,floor),p(119,-112,floor),p(118,-338,floor)], 4,
    { speed: 26, oneWay: true });
  road('405 collector', [p(78,-251,floor),p(78,-130,floor),p(77,-20,floor),p(77,73,floor),p(86,202,floor)],
    2, { speed: 19, oneWay: true });
  road('NE 8th exit', [p(130,176,floor),p(132,24,floor),p(132,-34,floor),p(137,-60,-9.4),
    p(149,-79,-4.4),p(153,cross,.09)], 1, { speed: 14, oneWay: true, deck: p => p.y > -11.8 });
  road('NE 8th loop', [p(77,-129,-11.98),p(76,-77,-11.98),p(71,-56,-10.4),p(62,-51,-8.7),
    p(51,-57,-6.1),p(47,-75,-4.3),p(56,cross,-3.4)], 1, { oneWay: true, deck: p => p.y > -11.8 });
  // The direct-access bridge ends at the T above the median. Only Link
  // crosses the northbound carriageway at NE 6th.
  road('HOV ramps', [p(102,-235,floor),p(105,-120,floor),p(105,-76,-9.6),p(105,-27,-5.22),
    p(105,-12,-5.22),p(105,48,-10.67),p(105,98,floor),p(108,210,floor)], 2,
    { speed: 14, deck: p => p.y > -11.9 && Math.abs(p.z+19) > 6 });
  road('NE 6th HOV bridge', [p(52,-19,-11.62),p(60,-19,-11.62),p(72,-19,-8),
    p(83,-19,-5.48),p(94,-19,-5.1),p(105,-19,-5.1)], 2, { speed: 10, deck: p => p.y > -11.6, cover: true });
  for (const [x,z,top] of [[68,-19,-9.1],[82,-19,-5.76],[99,-19,-5.18],[105,-49,-6.86],[105,18,-7.76]]) {
    b.cyl(x,(top-13.25)/2,z,.79,top+11.35,concrete);
    b.box(x,top-1.23,z,2.67,.69,5.7,concrete);
  }
  road('116th Ave NE', [p(176,-297),p(176,cross),p(176,-22),p(177,97),p(181,229)], 4, { speed: 12 });
  for (const [z,name,lanes] of [[cross,'NE 8th St',6],[63,'NE 4th St',4]]) {
    const west = z > 0 ? 5.86 : 4.87;
    road(name, [p(-398,z,west),p(-80,z,west),p(-50,z,west),p(44,z,-3.2),p(75,z,-3.2),
      p(108,z,-2.6),p(151,z,.17),p(176,z,.17),p(246,z,.17),p(425,z,.17)], lanes,
      { speed: 12, deck: point => point.x > 27 && point.x < 154 });
    for (const x of [65,99,138]) {
      const y = x === 138 ? -2.08 : x === 99 ? -4.33 : -4.72;
      b.box(x,(y-12.31)/2,z,1.77,12.31+y,2.15,concrete);
      b.box(x,y,z,1.9,1.27,lanes*3.16,concrete);
    }
  }
  for (const x of [82,127]) {
    for (let z = -224; z < 178; z += 36) {
      if (Math.abs(z - cross) < 13 || Math.abs(z - 63) < 13 || Math.abs(z + 7) < 22) continue;
      b.cyl(x,-7.87,z,.092,8.9,steel);
      for (const k of [-1,1]) {
        b.rod([x,-3.5,z],[x+2.98*k,-2.84,z],.075,steel);
        b.box(x+3*k,-2.89,z,1.24,.15,.39,white);
      }
    }
    b.beam([x,-11.84,-132],[x,-11.84,99],.31,.88,concrete);
  }
  for (const k of [-1,1]) {
    for (const x of [52,176]) {
      const y = x === 52 ? -11.7 : .16;
      b.box(x+k*7.91,y-.1,-23,1.8,.22,122,0xbdbfb7);
      for (let i = 0; i < 14; i++) b.box(x + i - 6.5,y+.15,cross + k*12,.46,.025,3.27,white);
    }
  }
  return sixth;
}

// Dedicated bents straddle the roads. The two dark teal girders go the
// full width of the freeway rather than ending at the HOV T.
function guideway(root, route, at) {
  const b = new Parts(root, bridge, true);
  const metal = b.layer(railSteel);
  const rail = m => route.height(platformAt(route,m)) - STREET_Y;
  for (const m of [7283,7303,7335,7369,7411,7431,7464,7486,7519,7535,7583,7615,7647]) {
    const y = rail(m) - 2.32, foot = m <= 7411 ? -12.37 : -.28;
    const w = m <= 7303 ? 8.53 : 5.48;
    b.cyl(...at(m,0,(foot+y)/2),1.15,y-foot,concrete);
    b.cyl(...at(m,0,foot+.4),1.47,.87,0x8c968e);
    b.beam(at(m,-w,y),at(m,w,y),2.17,.91,concrete);
    b.beam(at(m,.24-w,y-.49),at(m,w-.24,y-.49),1.94,.12,0x8a9695);
    for (let h = foot+2; h < y-1; h+=3.8)
      b.cyl(...at(m,0,h),1.158,.056,0x818783);
    for (const k of [-1,1]) {
      b.beam(at(m,k*.85,y-2.86),at(m,k*(w-.9),y),1.62,.66,0xb1b8af);
      metal.box(...at(m,k*3.45,y+.56),1.69,.37,1.87,steel);
      metal.beam(at(m-1.017,k*3.45,y+.59),at(m+1.017,k*3.45,y+.59),1.89,.094,0x98a6aa);
    }
  }
  for (let m = 7335; m < 7411; m += 4) {
    for (const k of [-1,1]) {
      const run = (x,h,w,t,c) => metal.beam(at(m,k*x,rail(m)+h),at(m+4,k*x,rail(m+4)+h),w,t,c);
      run(4.97,-1.86,.45,1.78,0x145567);
      run(4.97,-2.69,.77,.18,0x246e78);
      run(3.44,-2.45,3.28,.19,0x184655);
      run(4.97,-1.04,.76,.166,0x2b7377);
      run(5.19,-2.47,.112,.082,0x082d37);
      metal.box(...at(m,5.22*k,rail(m)-1.86),.22,1.62,.16,0x3a8088);
      if ((m-7335)%12===0) {
        metal.box(...at(m,5.225*k,rail(m)-1.84),.137,1.43,.67,0x225461);
        for (let j=0; j<5; j++) for (const offset of [-.23,.23])
          metal.box(...at(m+offset,k*5.314,rail(m)-2.36+j*.26),.108,.068,.068,0x719998);
      }
    }
  }
  b.finish();
}

function eastrail(parent, x, z) {
  const b = new Parts(parent, railSteel, true), color = 0x293c42;
  const pos = (u,v,h) => [x + u - v*.065,h,z + v];
  b.beam(pos(0,-24,6.49),pos(0,24,6.49),4.42,.48,concrete);
  for (const k of [-1,1]) {
    const u = k * 2.23;
    b.beam(pos(u,-24,6.49),pos(u,24,6.49),.35,.68,color);
    b.beam(pos(u,-24,7.98),pos(u,24,7.98),.12,.12,color);
    b.beam(pos(u,-20,11.45),pos(u,20,11.45),.36,.43,color);
    for (const h of [7.21,7.58]) b.beam(pos(u,-24,h),pos(u,24,h),.045,.045,0x71868a);
    for (let z=-23;z<24;z++) b.box(...pos(u,z,7.36),.072,1.3,.066,color);
    b.beam(pos(u,-24,6.55),pos(u,-20,11.45),.31,.33,color);
    b.beam(pos(u,24,6.55),pos(u,20,11.45),.31,.33,color);
    for (let v = -20; v <= 20; v += 4) {
      b.beam(pos(u,v,6.63),pos(u,v,11.45),.2,.23,color);
      for (const h of [6.92,11.23]) {
        b.box(...pos(u,v,h),.391,.61,.57,0x364e53);
        for (const dz of [-.18,.18]) b.box(...pos(u,v+dz,h),.423,.077,.066,0x879799);
      }
      if (v < 20) {
        b.beam(pos(u,v,v < 0 ? 11.41 : 6.6),pos(u,v+4,v < 0 ? 6.6 : 11.41),.23,.25,color);
        b.rod(pos(u,v,11.45),pos(-u,v+4,11.45),.066,color);
      }
      if (k > 0) b.beam(pos(-u,v,11.45),pos(u,v,11.45),.24,.24,color);
    }
    for (const v of [-22,22]) b.box(...pos(k*1.29,v,3.02),.96,6.55,1.58,concrete);
  }
  // Drop below the curve between two bents, not through the first cap.
  const ramp = (a, c) => {
    const path = ([u,v,y], shift, rise) => pos(u+shift,v,y+rise);
    b.beam(pos(...a),pos(...c),4.14,.55,concrete);
    for (const k of [-1,1]) b.beam(path(a,k*1.98,.83),path(c,k*1.98,.83),.16,1.34,steel);
  };
  ramp([0,-24,6.44],[0,-72,-.17]);
  ramp([0,24,6.44],[-3,38,4.19]);
  ramp([-3,38,4.19],[-3,49,2.46]);
  ramp([-3,49,2.46],[4,68,-.17]);
  for (const [u,v,h] of [[0,-39,4.29],[-3,38,4.19]]) b.box(...pos(u,v,h/2-.15),2.34,h,1.22,concrete);
  b.beam(pos(0,-72,.05),pos(0,-123,.05),4.18,.13,0x647576);
  b.beam(pos(0,-72,.128),pos(0,-123,.128),.105,.02,0xf5c452);
  b.beam(pos(4,68,.05),pos(6,101,.05),4.18,.13,0x647576);
  b.beam(pos(4,68,.128),pos(6,101,.128),.105,.02,0xf5c452);
  // North ramp branches directly into Wilburton's entrance plaza.
  b.beam(pos(0,-76,.04),pos(9,-76,.04),4.73,.19,concrete);
  for (const [u,v] of [[0,-74],[4,70]]) {
    b.box(...pos(u,v,-.15),4.61,.52,4.56,concrete);
    for (const k of [-1,1]) {
      b.cyl(...pos(u+k*2.15,v,.72),.088,1.29,steel);
      b.cyl(...pos(u+k*2.15,v,1.29),.094,.093,white);
    }
  }
  b.finish();
}

export function bellevueRoads(root, route) {
  const at = trackCoordinates(route, root);
  const { road, paths, bridges, traffic } = roadNetwork(root);
  const b = new Parts(root,bridge,true), cross = at(7560)[2];
  eastMainRoads(road, at, route);
  const sixth = downtownRoads(road, b, cross);
  // The drives on the two sides of Eastrail are separate. One returns
  // to 116th through the medical lots; the other skirts Lake Bellevue.
  const [x,,z] = at(7615), curb = roadCenter(1)-MID;
  const marker = streetSeam(route,LAKE_BELLEVUE);
  const drive = side => (u,h=0) => at(marker,side*curb+u,h);
  const west = drive(-1), east = drive(1), [u,,v] = east(0);
  road('116th access',[p(181,z-121,.11),p(208,z-121,.11),p(x-15,z-121,.11),
    p(x-6,z-125,.11),at(7750,-curb,.1),west(0)],2,{frontage:true,endEdge:west});
  road('Lake Bellevue Dr',[p(x+108,-129,.076),p(x+128,z+7,.076),p(x+133,z-19,.076),
    p(x+133,z-94,.076),p(x+120,z-125,.076),p(x+87,z-141,.076),
    p(u+20,z-141,.076),p(u+6,v+4,.076),east(0)],2,{frontage:true,endEdge:east});
  b.finish();
  return { paths, bridges, vehicles: traffic(), sixth };
}

export function bellevueStructures(root, route, ground) {
  const { paths, bridges: cutaways, vehicles, sixth } = bellevueRoads(root, route);
  const at = trackCoordinates(route, root);
  terrain(root, cutaways, sixth, ground);
  guideway(root, route, at);
  const trail = group(root);
  trail.name = 'Eastrail';
  trail.userData.bridge = true;
  cutaways.push(trail);
  eastrail(trail, at(7560,-15)[0], at(7560)[2]);
  return { paths, cutaways, vehicles, sixth, trail };
}
