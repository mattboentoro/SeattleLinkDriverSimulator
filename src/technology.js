import * as T from 'three';
import { PI, Parts, faces, groundPoint, group, mix, point, random, stairs, yaw } from './gfx.js';
import { MID, STREET_Y, roadCenter, trail520 } from './roads.js';
import { fir, shrub, tree, verge } from './vegetation.js';
import { bridge, glazing, paintedSteel, stationGlass, surfaceFinish } from './surfaces.js';
import { columnHardware, downspout, stripLight } from './station-details.js';
import { asphalt } from './pavement.js';
import { bridgeCover, roadHalfWidth, roadNetwork, stationCover, trackCoordinates } from './district-roads.js';
import { Buildings } from './scenery.js';
import { walkway as trail } from './overpasses.js';

// Redmond Technology: the campus span runs NW to SE, with an uncovered
// connector on the freeway side of the tracks. All offsets use that frame.
const CROSSING = 9124, SKEW = Math.atan(.52), DECK = 9.05, EDGE = 6.8;
const OPENING = -16, HALF_RAMP = 1.68, WEST_APRON = 6;
const white = 0xe9eeeb, silver = 0x9dabb1, concrete = 0xb6b9b8;
const lift = ([x, y, z], h) => [x, y + h, z];

export function technologyShelter(frame, h) {
  const b = new Parts(stationCover(frame), paintedSteel, true), glass = b.layer(stationGlass);
  const center = 16, half = 21, length = 2 * half, sill = h + 4.79;
  // The two deep, rounded gutters taper up to thin tips over the train doors.
  const section = new T.Shape();
  section.moveTo(.55, 4.37);
  section.quadraticCurveTo(.55, 4.2, .7, 4.235);
  section.lineTo(1.34, 4.39);
  section.quadraticCurveTo(2.12, 4.57, 2.68, 4.95);
  section.lineTo(2.68, 4.99);
  section.lineTo(2.29, 4.99);
  section.lineTo(.69, 4.76);
  section.quadraticCurveTo(.55, 4.74, .55, 4.62);
  section.closePath();
  const wing = new T.ExtrudeGeometry(section, { depth: length, bevelEnabled: false, curveSegments: 5 });
  wing.translate(0, 0, -half);

  // Each half of the skylight rolls from flat to a pitched end, with
  // the high edge against the garage at NE 40th and the freeway at the ramp.
  const ridge = (k, i) => {
    const a = i * PI / (3 * half);
    return [-k * .8 * Math.cos(a), sill + .8 * Math.sin(a), center + k * i];
  };
  b.box(0, sill, center, 1.6, .12, .074, white);
  for (const k of [-1, 1]) {
    b.add(wing, 0, h, center, 1, 1, 1, white, 0, k < 0 ? PI : 0);
    b.box(k * .55, h + 4.48, center, .018, .025, length - .12, 0x53616a);
    b.box(k * .8, sill, center, .13, .09, length, silver);
    b.box(k * 2.29, h + 4.99, center, .043, .046, length, silver);
    stripLight(b, k * 1.9, h + 4.49, center, length - .3);
    const anchor = k * 1.21;
    b.box(anchor, h + 5.02, center, .018, .018, length - 1.5, silver);
    for (let z = center - half + .75; z < center + half; z += 1.5) {
      b.cyl(anchor, h + 4.92, z, .039, .21, silver);
      b.box(anchor, h + 4.84, z, .15, .036, .14, 0x768991);
    }
    for (let z = center - half + .5; z < center + half; z += .5) {
      b.beam([k * .84, h + 4.78, z], [k * 2.29, h + 4.99, z], .026, .033, silver);
      b.beam([k * .95, h + 4.295, z], [k * 1.77, h + 4.5, z], .043, .032, silver);
    }
    for (let i = 1; i <= half; i++) {
      const peak = ridge(k, i), pane = ridge(k, i - .5);
      glass.beam([k * .8, sill, pane[2]], pane, 1, .038, 0x8fc6d3);
      b.beam([-k * .8, sill, pane[2]], pane, 1, .056, 0xc9d6dc);
      for (const side of [-1, 1]) b.beam([side * .8, sill, peak[2]], peak, .074, .12, white);
      b.beam(ridge(k, i - 1), peak, .076, .082, silver);
    }
  }

  // Cantilever over the bottom of the ramp. The other portal frames
  // line up with the hanging cases instead of crossing their sightlines.
  for (const z of [1, 7, 16, 26, 36]) {
    b.box(0, h + 4.07, z, 1.52, .22, .19, silver);
    for (const k of [-1, 1]) {
      const x = k * .68;
      b.box(x, h + 2.4, z, .154, 3.76, .144, white);
      columnHardware(b, x, h + .523, z, h + 4.02);
      if (z === 1) downspout(b, x, h + .523, z - .16, h + 4.27);
    }
  }
  b.finish();
}

export function belowTechnologyBridge(route, s, offset, radius) {
  if (route.line !== 2 || Math.abs(route.geo.outbound(s) - CROSSING) > 155) return false;
  const [x,,z] = route.geo.track.point(s,MID+offset);
  return campusFootprint(route)(x,z,radius);
}

export function campusFootprint(route) {
  const at = route.geo.outbound(CROSSING), angle = route.geo.track.yaw(at) - SKEW + (route.reverse ? PI : 0);
  const [cx,,cz] = route.geo.track.point(at,MID), c = Math.cos(angle), s = Math.sin(angle);
  return (x,z,radius) => {
    const u = (x-cx)*c-(z-cz)*s, v = (x-cx)*s+(z-cz)*c;
    const margin = radius*1.42;
    const street = u > -10-margin && u < 85+margin && v > -48-margin && v < 44+margin;
    return street || Math.abs(u) < 141+margin && Math.abs(v) < (Math.abs(u) < 39 ? EDGE+2 : 48)+margin;
  };
}

function guard(b, p, q, curb = .23) {
  b.beam(lift(p, curb / 2), lift(q, curb / 2), .135, curb, white);
  for (const h of [.72, 1.13]) b.rod(lift(p, h), lift(q, h), .04, h > 1 ? white : silver);
  const n = Math.ceil(Math.hypot(q[0] - p[0], q[2] - p[2]) / 2.1);
  for (let i = 0; i <= n; i++) {
    const a = p.map((v, j) => mix(v, q[j], i / n));
    b.rod(lift(a, curb), lift(a, 1.15), .041, white);
  }
}

// Stretch a circular collar out to four scalloped edges. Neighbouring
// fabric bays meet at the same low seams, not at a row of flat pyramids.
function canopy() {
  const roof = new T.RingGeometry(.1, 1, 48, 12);
  const p = roof.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = -p.getY(i), r = Math.hypot(x, z);
    const m = Math.max(Math.abs(x), Math.abs(z)), u = x / m, v = z / m;
    const t = (r - .1) / .9;
    const hem = 3.32 + .59 * (2 - u * u - v * v);
    const height = mix(hem, 7.08, (1 - t) ** 2 / (1 + 1.85 * t));
    p.setXYZ(i, mix(.78 * x / r, 10 * u, t), height, mix(.78 * z / r, v * (EDGE - .66 * (1 - u * u)), t));
  }
  roof.computeVertexNormals();
  return roof;
}

function campusEnds(frame,parent,route) {
  const base = STREET_Y-DECK;
  // Keep the street and buildings when Orbit looks through the bridge.
  const ground = group(parent);
  ground.position.copy(frame.position).y = STREET_Y;
  ground.quaternion.copy(frame.quaternion);
  const b = new Parts(ground,bridge,true);
  for (const k of [-1,1]) {
    const end = group(frame);
    end.position.set(k*70,base,0);
    end.rotation.y = k*PI/2;
    const site = group(ground);
    site.position.x = k*70;
    site.rotation.y = k*PI/2;
    const plaza = new Parts(site,bridge,true);
    const steps = new Parts(end,bridge,true);
    // The west end descends to the mixer plaza. On the east campus the
    // planted terrace continues straight into the pedestrian avenue.
    const west = k < 0, h = -base, z = west ? WEST_APRON : 17;
    steps.box(0,h-.38,z/2,13.69,.76,z,0xbfc1bd);
    for (const side of [-1,1]) {
      steps.box(6.61*side,h/2-.39,z/2,.43,h+.78,z,concrete);
      guard(steps,[side*6.59,h,0],[side*6.59,h,z]);
      for (let i = 1; i < z; i+=3) shrub(steps,5.67*side,h+.54,i,.9,.76,1.42);
    }
    // Leave a separate bike exit alongside the stairs, opposite the lift.
    stairs(steps,west ? -1.7 : 0,z,h,west ? 5.48 : 9.72,1);
    const foot = z+h*1.63;
    plaza.box(0,-.39,foot+6.64,23,.91,15,0xccc6b8);
    for (let i=-5; i<=5; i++) plaza.box(i*1.95,.074,foot+6.64,.044,.02,15,0x888681);
    plaza.box(0,-.33,foot+20,5.3,.82,14,0x838b87);
    for (const side of [-1,1]) {
      plaza.box(side*8,.29,foot+7,3.88,.57,10.14,0x9b8670);
      for (const v of [4,10]) {
        tree(plaza,side*8,.57,foot+v,5.3+side*.6,v*.076);
        shrub(plaza,side*8,1,foot+v,1.53,.84,1.82);
      }
    }
    if (west) {
      steps.layer(glazing).box(-6.71,h*.5+1.4,10,3.43,h+2.8,4.13,0x658a93);
      steps.box(-6.71,h+2.93,10,3.94,.26,4.75,white);
      steps.box(-6.71,h-.23,7.76,4.33,.46,4.2,silver);
      for (const x of [-5.03,-8.4]) for (const v of [7.96,12.04])
        steps.box(x,h*.5+1.4,v,.16,h+2.89,.16,white);
      steps.box(-6.71,-.3,16,3.67,.76,10,0xbcbcb8);
    }
    // The studio buildings flank the west mixer and the two bright
    // office wings line the east continuation of the pedestrian avenue.
    const city = new Buildings(stationCover(site));
    const sides = west ? [-1] : [-1,1];
    for (const side of sides) {
      const x = side*(west ? 20 : 24), z = west ? 45 : 35;
      const row = side*(west ? 10.36 : 14.12);
      plaza.box(x,-.34,z,19.7,.75,35,0xabaeaa);
      plaza.box(x+side*8.18,-.34,z+19,29.6,.77,10.18,0xabaeaa,0,.12*side);
      city.lowRise(x,0,z,0,16,32,west ? 4 : 5,true,.24);
      city.lowRise(x+side*8.18,0,z+19,.12*side,28,8,4,true,.3);
      for (let i=0; i<4; i++) {
        const v = z-13+7*i;
        tree(plaza,row,0,v,6.76+i*.62,.22+i*.15);
        shrub(plaza,row,.7,v+2,1.72,.92,3.89);
      }
    }
    city.finish();
    plaza.finish();
    steps.finish();
  }
  // The cycle path leaves the covered deck before the west stairs. Its
  // curved lower end meets the 520 Trail, not the freeway shoulder.
  const landing = group(frame);
  landing.position.y = base;
  trail(landing,[[-70-WEST_APRON+.12,-base+.046,3.41],[-78,8.94,3.41],[-80,8.46,4.42],[-86,7.1,9.69],[-89,6.01,17.6],
    [-84,4.75,24.86],[-74,3.21,26.7],[-67,1.54,22.3],[-66,.13,14]],3.61,true);
  b.box(-65.71,-.32,14,5.9,.9,4.74,0xa0a39e);
  const s = route.geo.outbound(CROSSING+14);
  const join = ground.worldToLocal(new T.Vector3(...groundPoint(s,MID+trail520(route,s),STREET_Y+.095)));
  trail(ground,[[-66,.12,14],[-60,.12,14],join.toArray()],3.49,true);
  const district = campusStreets(ground,b,route);
  b.finish();
  return district;
}

// Bisect the turn where the campus grid meets the station grid. A face
// perpendicular to either grid folds the opposite outside lane.
const campusNorth = (u,h=0) => [59-u*Math.cos(SKEW/2),.10+h,-41+u*Math.sin(SKEW/2)];
export function campusEntrance(route) {
  const s = route.geo.outbound(CROSSING), a = route.geo.track.yaw(s)+(route.reverse ? PI : 0)-SKEW;
  const [x,,z] = route.geo.track.point(s,MID), c = Math.cos(a), t = Math.sin(a);
  return (offset,h=0) => {
    const [u,y,v] = campusNorth(-offset,h);
    return [x+u*c+v*t,STREET_Y+y,z-u*t+v*c];
  };
}

function campusStreets(ground,b,route) {
  // The road beside the tracks curves differently on the return run.
  // Fit each side of the driveway to the painted edge, not the lane center.
  const at = trackCoordinates(route,ground), curb = [];
  for (let marker=9040; marker<=9200; marker+=2)
    curb.push(at(marker,roadCenter(1)-MID+3.66));
  const edgeAt = z => {
    const i = curb.findIndex(p => p[2] <= z), a = curb[i-1], c = curb[i];
    return mix(a[0],c[0],(z-a[2])/(c[2]-a[2]));
  };
  const { road, paths, traffic } = roadNetwork(ground);
  road('156th Ave NE',[campusNorth(0),[52,.10,-18],[50,.10,0],[49,.10,16],[50,.10,37]],4,
    { speed:12, startEdge:campusNorth, onSpan(a,c,w) {
      if (a(0)[2] < -35 || c(0)[2] > 31) return;
      b.beam(a(0,.09),c(0,.09),.47,.18,concrete);
      for (const k of [-1,1]) b.beam(a(k*(w+.87),-.14),c(k*(w+.87),-.14),1.83,.53,concrete);
    } });
  for (const [z,center] of [[-41,59],[37,50]]) {
    const k = Math.sign(z), w = roadHalfWidth(2);
    const a = [edgeAt(z-4.5),.019,z-4.5], d = [edgeAt(z+4.5),.019,z+4.5];
    const x = Math.max(a[0],d[0])+2.1, p = [x,.14,z-w], q = [x,.14,z+w];
    const drive = road('Campus access',[[x,.14,z],[83,.14,z]],2);
    const apron = faces(drive,[...a,...p,...q,...a,...q,...d],[asphalt,asphalt]);
    surfaceFinish(apron.material,'asphalt');
    b.box(82,-.31,z,5.1,.91,11.9,concrete);
    // Turn around the retaining walls to meet the foot of the east stairs.
    b.box(82,-.31,(z+k*10)/2,3.69,.8,Math.abs(z)-10,0xaba69b);
    b.box(92,-.31,k*10,24,.81,3.69,0xaba69b);
    for (let i=-6; i<=6; i++) b.box(center+i,.136,z-k*5.04,.49,.019,2.18,white);
  }
  const rng = random(CROSSING);
  for (const z of [-31,-23,-15,14,22,29]) {
    tree(b,65-z*.17,0,z,6.45+rng()*2.35,rng());
    shrub(b,65-z*.17,.63,z+1.2,1.94,1.02,3.17);
    for (let x=edgeAt(z)+5.1; x<40; x+=8) {
      const tall = x > 19 && z < 0 && rng() < .62;
      (tall ? fir : tree)(b,x,0,z,5.8+rng()*(tall ? 8 : 2.24),rng());
      shrub(b,x,.58,z+1.78,1.77,1.1,2.23);
      verge(b,x-1.5,0,z-1.24,rng());
    }
  }
  // Continue the planted track fence under the crossing and up to the island.
  for (const k of [-1,1]) for (let m=9066; m<9174; m+=6) {
    const p = (d,h) => at(m+d,k*7.18,h);
    b.beam(p(0,.04),p(6,.04),.23,.42,concrete);
    for (const y of [.63,1.23]) b.beam(p(0,y),p(6,y),.062,.062,0x485961);
    for (const d of [0,3]) b.cyl(...p(d,.68),.047,1.2,0x485961);
    if (rng() < .73) shrub(b,...at(m+2,k*8.64,.43),1.23,.63+rng()*.64,2.01,rng()<.14);
    verge(b,...at(m+5,k*8.34,0),rng());
  }
  return { root:ground, paths, vehicles:traffic(), marker:CROSSING };
}

function span(root, route) {
  const s = route.geo.outbound(CROSSING);
  const frame = group(root);
  frame.position.set(...groundPoint(s, MID, DECK));
  frame.rotation.y = yaw(s) + (route.reverse ? PI : 0) - SKEW;
  frame.updateMatrix();
  const b = new Parts(frame, bridge, true);
  b.box(0, -.23, 0, 140, .46, EDGE * 2, 0xdedcd1);
  b.box(-WEST_APRON/2, .013, 3.41, 140+WEST_APRON, .03, 4.23, 0x808a92);
  for (const z of [1.34, 3.41, 5.48]) b.box(-WEST_APRON/2, .034, z, 140+WEST_APRON, .018, .072, white);
  for (const z of [-5.7, -3.42, -1.14, 1.14, 3.42, 5.7]) {
    b.box(0, -.99, z, 140, 1.14, .35, concrete);
    b.box(0, -1.54, z, 140, .18, .86, silver);
  }
  for (const x of [-64, -16, 10, 33, 64]) {
    b.box(x, -1.23, 0, 1.7, 1.61, 12.79, concrete);
    for (const z of [-2.3, 2.3])
      b.box(x, (STREET_Y - DECK - 1.88) / 2, z, 1.44, DECK - STREET_Y - 1.88, 1.39, 0xa0a8ab);
  }
  const district = campusEnds(frame,root.parent,route);
  for (const dir of [-1, 1]) {
    const z = dir * EDGE;
    guard(b, [-70, 0, z], [dir > 0 ? 70 : OPENING - HALF_RAMP, 0, z], .48);
    if (dir < 0) guard(b, [OPENING + HALF_RAMP, 0, z], [70, 0, z], .48);
    for (let x = -70; x <= 70; x += 20) {
      for (const k of [-1, 1]) b.rod([x + k * 1.48, 0, dir * 6.14], [x, 3.32, z], .088, white);
    }
  }
  const fabric = new Parts(frame, new T.MeshLambertMaterial({ side: T.DoubleSide, emissive: 0x59534a }), true);
  const roof = canopy();
  for (let x = -60; x <= 60; x += 20) {
    fabric.add(roof, x, 0, 0, 1, 1, 1, 0xfbfaf3);
    b.cyl(x, 7.08, 0, .81, .19, white);
    for (const k of [-1, 1]) {
      b.rod([x + k * .65, 7.08, 0], [x, 8.29, 0], .054, white);
      for (const dir of [-1, 1]) b.rod([x, 8.23, 0], [x + k * 10, 3.32, dir * EDGE], .023, silver);
      b.box(x + k * 3.9, .32, -.42, 6.42, .64, 1.49, 0x94664a);
      for (let i = 0; i < 5; i++) shrub(b,x+k*(1.5+1.2*i),.82,-.42,.88,.45,.65,i%2);
    }
  }
  b.finish();
  fabric.finish();
  const opening = [-1, 1].map(k => new T.Vector3(OPENING + k * HALF_RAMP, 0, -EDGE).applyMatrix4(frame.matrix).toArray());
  return {opening,district};
}

// Both edges of the walkway share exact corners with the diagonal opening,
// the level crossing above the wires, and the foot on the island.
function walkway(root, b, sections) {
  const vertices = [], colors = [];
  const face = (p, q, r, s, c) => {
    vertices.push(...p, ...q, ...r, ...p, ...r, ...s);
    colors.push(c, c);
  };
  for (let i = 1; i < sections.length; i++) {
    const [p, q] = sections[i - 1], [s, r] = sections[i];
    face(p, q, r, s, 0xdad6c9);
    face(lift(p, -.38), lift(q, -.38), lift(r, -.38), lift(s, -.38), silver);
    for (const [a, b1] of [[p, s], [q, r]]) {
      face(a, b1, lift(b1, -.38), lift(a, -.38), concrete);
      guard(b, a, b1);
    }
  }
  const surface = faces(root, vertices, colors);
  surfaceFinish(surface.material,'bridge');
  surface.castShadow = true;
}

export function technologyBridge(parent, route, { direction, top, foot }) {
  const root = bridgeCover(parent);
  const {opening,district} = span(root,route);
  const b = new Parts(root, bridge, true);
  const level = 7.85, side = -10.9, width = .81;
  const at = (s, offset, h) => point(s, MID + direction * offset, h);
  const support = (s, u, h) => b.box(...at(s, u, (h + STREET_Y - .38) / 2),
    .82, h - .38 - STREET_Y, .94, concrete, 0, yaw(s));
  const start = route.geo.outbound(CROSSING + 14), end = top - direction * HALF_RAMP;
  const access = [opening];
  const steps = Math.ceil(Math.abs(end - start) / 5);
  for (let i = 1; i <= steps; i++) {
    const s = mix(start, end, i / steps), h = mix(DECK, level, i / steps);
    access.push([-1, 1].map(k => at(s, side + k * HALF_RAMP, h)));
    if (i % 3 === 0 && i !== steps) support(s, side, h);
  }
  walkway(root, b, access);

  const west = side - HALF_RAMP, edge = (x, k) => at(top + k * direction * HALF_RAMP, x, level);
  b.box(...at(top, (west + width) / 2, level - .32), width - west, .64, HALF_RAMP * 2, concrete, 0, yaw(top));
  guard(b, edge(west, 1), edge(-width, 1));
  guard(b, edge(side + HALF_RAMP, -1), edge(width, -1));
  for (const x of [west, width]) guard(b, edge(x, -1), edge(x, 1));
  for (const x of [side, 0]) support(top, x, level);

  const descent = [];
  for (let i = 0; i <= 12; i++) {
    const s = mix(top + direction * HALF_RAMP, foot, i / 12);
    const h = mix(level, .524, i / 12);
    descent.push([-width, width].map(x => at(s, x, h)));
    if (i % 3 === 0 && i > 0 && i < 12) support(s, 0, h);
  }
  walkway(root, b, descent);
  b.finish();
  return district;
}
