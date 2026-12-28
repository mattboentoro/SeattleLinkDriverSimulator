import { PI, Parts, faces, group, mix } from './gfx.js';
import { platformAt } from './geography.js';
import { STREET_Y } from './roads.js';
import { roadNetwork, stationFrame, trackCoordinates } from './district-roads.js';
import { bridge, railSteel } from './surfaces.js';

const concrete = 0xc3c5be, white = 0xf4f1e8, steel = 0x344e5d;
const p = (x, z, y = .06) => [x, y, z];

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
    strip([-48,4.4], [41,-12.22], from, to, bank);
    if (from < 0) flush(null, sixth);
    else flush('City Hall bank');
  }
}

function eastMainRoads(road, at) {
  const side = (m, x = 20, h = .06) => at(m, x, h);
  road('112th Ave SE', [side(6852),side(6900),side(6960),side(7004),side(7026,21,1.1),
    side(7042,24,5.33),p(side(7042,27)[0],114,8.55)], 4, { speed: 11, cover: true });
  road('111th Ave SE', [side(6856,-33),side(6950,-33),side(7002,-33)], 2);
  road('110th Pl SE', [side(6856,-76),side(6930,-76),side(7003,-76)], 2);
  road('SE 2nd St', [side(6971,-100),side(6971,-76),side(6971,-33)], 2);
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
  const sixth = road('NE 6th St', [p(-85,-19,4.72),p(-48,-19,4.72),
    p(-13,-19,-1.46),p(27,-19,-8.9),p(42,-19,-11.64),p(52,-19,-11.64)], 4,
    { speed: 9, cover: true, deck: () => false });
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
  eastMainRoads(road, at);
  const sixth = downtownRoads(road, b, cross);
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
