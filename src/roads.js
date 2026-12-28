import { BufferGeometry, Color, Float32BufferAttribute, Mesh } from 'three';
import { ease, faces, mix } from './gfx.js';
import { water } from './water.js';
import { terrainAt } from './routes.js';
import { inAirport, inBellevue, platformAt } from './geography.js';
import { streetsFor } from './road-guides.js';
import { CURB, LANE, WALK, asphalt, carriageway, gold, paint, sidewalk, street } from './pavement.js';
export { LANE } from './pavement.js';

export const OTHER = -6.9;
export const STREET_Y = -.21;
export const WATER_Y = -3.355;
export const BLOCK_Y = STREET_Y - .31;
export const BANK_Y = BLOCK_Y + .14;
export const MID = OTHER / 2, INNER = 7.5 - MID;
export const RAINIER_AVE = 5255;
// South garage, 112th Ave SE and north garage, in outbound platform meters.
export const SOUTH_BELLEVUE = { center:6595, entries:[[31,-42],[39.25,-8],[29,54]], end:6700 };
export const SPRING = { start:7856, end:8140 };
export const SURREY_TURN = 6840, LAKE_BELLEVUE = 7774;
export const roadCenter = side => MID + side * (INNER + WALK);
export const OUTER = 82, RIM = 68;
export const FRONTAGE_HALF = 74, OUTLET_RADIUS = 14;
const CROSSING_Y = -.037, CROSSING_EDGE = 3;

// Frontage changes at the boundary of the first two-meter cell whose
// midpoint reaches the marker. Reversing the route can shift that by 1 m.
export const streetSeam = (route, marker) => marker - platformAt(route,marker)%2;

// The crossing is flat between the tracks, with a ramp down to each curb.
export function crossingHeight(x) {
  const ramp = Math.max(0, x-CROSSING_EDGE, OTHER-CROSSING_EDGE-x);
  return CROSSING_Y + (STREET_Y-CROSSING_Y)*Math.min(1, ramp/(MID+INNER-CROSSING_EDGE));
}

export function downtownFreeway(route) {
  // Different stop buffers on the two tracks shift the playable bend.
  return route.geo.track.point(route.geo.outbound(route.reverse ? 5094 : 5076), MID);
}

export function overFreeway([x, , z], [cx, , cz], radius = 0) {
  return Math.abs(x - cx) < 12.1 + radius && z > cz - 104 - radius && z < cz + 208 + radius;
}

// OSM motorway transects simplified to bends in the compressed alignment.
// Offsets are from the track median, positive to the right from Lynnwood.
// I-5 passes *under* the guideway just north of Mountlake Terrace.
const i5North = [[-600,-66],[12,-66],[36,-52],[72,-39],[198,-39],[244,-47],[288,-35],
  [328,-30],[346,-25],[366,0],[386,30],[412,64],[458,64],[496,38],[602,35],[734,30],
  [932,30],[1030,34],[1150,32],[1250,30],[1378,37],[1468,31],[1820,30],[1944,39],
  [2008,48],[2076,40],[2130,41],[2250,62]];
const i5South = [[9260,-66],[9300,-52],[9356,-37],[9576,-39],[9622,-48],[9650,-64],
  [9748,-66],[9800,-47],[9860,-32],[10080,-32],[10148,-40],[10252,-31],[10462,-32],
  [10532,-42],[10560,-42],[10626,-65],[11250,-66]];
const sr520 = [[8504,-66],[8540,-54],[8580,-32],[8650,-28],[8768,-32],[8920,-27],
  [9090,-28],[9152,-34],[9220,-38],[9296,-28],[9364,-34],[9432,-29],[9654,-27],[9700,-42]];
// The freeway has its own alignment under E Marginal Way and Link.
// Only the section running alongside the guideway uses track offsets.
const sr599 = [[7912,-23],[7922,-26],[7938,-27],[7954,-29],[7966,-32],[8002,-38],[8012,-42],[8024,-47]];
// Snap both ties to the same eight-meter sections as the deck and barriers.
// On the return trip the last stop is not a multiple of eight.
const gridShift = route => route.geo.outbound(0) % 8;

// A positive drop carries the street above the freeway. A negative one carries
// both the freeway and Link over it, as at 175th and Northgate Way.
const northGrades = [[9,1],[101,-1,140],[251,1],[431,1],[596,-1],[1054,-1],
  [1250,-1],[1388,1],[1689,1],[1916,-1],[2116,1]];
const southGrades = [[7966,-1,8002],[9634,-1],[9997,-1],[10216,-1,10246],[10322,-1],[10694,1]];
const eastGrades = [[8601,-1,8661],[8749,1],[9523,-1,9545]];
export function freewayDrop(route,s) {
  const m = route.geo.outbound(s+24);
  if (m > 2170 && m < (route.line === 1 ? 7915 : 8550)) return 0;
  const grades = m < 2200 ? northGrades : route.line === 1 ? southGrades : eastGrades;
  let up = 0, down = 0;
  for (const [start,dir,end=start] of grades) {
    const d = Math.max(0,start-m,m-end);
    if (d >= 51) continue;
    const strength = ease(Math.min(1,(51-d)/41));
    if (dir < 0) up = Math.max(up,strength);
    else down = Math.max(down,strength);
  }
  return (down-up)*6.54;
}

// Center of the short street beyond a freeway crossing. The approach
// builder and the lot exclusion must use the same side and setback.
export function freewayFrontage(hwy, drop) {
  const shoulder = Math.abs(hwy.offset)+hwy.edge;
  return Math.sign(hwy.offset)*(drop > 0 ? shoulder+11.7 : Math.max(65,shoulder+3.95));
}

export function roadReservation(ax, az, bx, bz, half) {
  const dx = bx-ax, dz = bz-az, length2 = dx*dx+dz*dz;
  return (x,z,r) => {
    const f = Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/length2));
    return (x-ax-f*dx)**2+(z-az-f*dz)**2 < (half+r)**2;
  };
}

function paired(path, at, reverse, number, lanes) {
  let i = 1;
  while (i < path.length - 1 && at > path[i][0]) i++;
  const [a, u] = path[i - 1], [b, v] = path[i];
  const slope = (v - u) / (b - a);
  const offset = (reverse ? -1 : 1) * (u + (at - a) * slope);
  return { number, lanes, offset, slope, median: .5, edge: lanes * LANE + 2.7 };
}

export function expressway(route, s) {
  const marker = route.geo.outbound(s + 24);
  if (marker <= 2250) return paired(i5North, marker, route.reverse, 5, 4);
  if (route.line === 1) {
    const m = marker - gridShift(route);
    if (m >= sr599[0][0] && m <= sr599.at(-1)[0]) return paired(sr599,m,route.reverse,599,2);
  }
  if (route.line === 1 && marker >= 9260) return paired(i5South, marker, route.reverse, 5, 4);
  if (route.line === 2 && marker >= 8504 && marker <= 9700) return paired(sr520, marker, route.reverse, 520, 3);
  const at = route.geo.outbound(s);
  if (route.line !== 2 || at < 5144 || at > 6468) return null;
  return { number: 90, lanes: 4, offset: 0, slope: 0,
    median: INNER, edge: INNER + 4 * LANE + 2.2, split: true };
}

// The streamed road is sampled at the midpoint of each two-meter cell.
// An odd endpoint belongs to the last whole cell in either direction.
export function freewaySeam(route, s) {
  return s % 2 ? s + (expressway(route,s-1) ? 1 : -1) : s;
}

export function freewayEdge(route, at, s, side, half) {
  const { edge, median, lanes, offset } = expressway(route,s);
  const tie = freewaySeam(route,s), marker = route.geo.outbound(tie+24);
  const center = route.reverse ? -offset : offset;
  const y = -freewayDrop(route,tie), radius = lanes*LANE/2;
  return (u,h=0) => {
    // Only stretch the unpainted shoulders. The tire tracks and both
    // edges of every painted line stay at their through-lane offsets.
    const limit = radius+.08, shoulder = (Math.abs(u)-limit)/(half-limit);
    const first = median+1, last = first+lanes*LANE;
    const across = u < -limit ? first-.08-.92*shoulder :
      u > limit ? last+.08+(edge-last-.08)*shoulder : first+radius+u;
    return at(marker,center+side*across,y+h);
  };
}

export function sr599Edge(route, at, end, side, half) {
  const [m,offset] = end === 'north' ? sr599[0] : sr599.at(-1);
  const marker = m+gridShift(route);
  if (end === 'north') return (u,h=0) => at(marker,offset+u,h);
  return freewayEdge(route, at, platformAt(route,marker), side, half);
}

export function trail520(route,s,highway = expressway(route,s)) {
  const marker = route.geo.outbound(s+24);
  if (highway?.number !== 520 || marker > 9519) return null;
  return highway.offset+Math.sign(highway.offset)*(highway.edge+2.55);
}

// The trail shares the raised NE 24th / 140th crossing, then stays
// at grade to meet W Lake Sammamish Parkway below the freeway.
export function trailHeight(route,s) {
  const rise = route.geo.outbound(s+24)<8749 ? Math.max(0,-freewayDrop(route,s)) : 0;
  return STREET_Y+.095+rise;
}

// Map intersections and generalized bends beyond the foreground bridges.
// Each bank is in the fixed outbound frame: left, forward, half-width.
const rivers = {
  1: [
    [7860,8, [[-66,0,13],[-82,0,14],[-118,-5,12],[-176,-9,11],[-214,-23,11],
      [-247,-57,12],[-249,-103,11],[-225,-153,12],[-184,-203,13],[-188,-271,13],[-254,-352,14]],
      [[66,0,2],[82,0,1],[100,3,6],[123,10,8],[132,33,8],[128,64,8],[112,97,7],[109,136,3]]]
  ],
  2: [
    [9545,8, [[-66,0,4.6],[-82,0,4.3],[-113,-6,7],[-156,-21,7],[-201,-29,8],
      [-244,-15,8],[-288,18,9],[-350,43,9],[-408,84,10]],
      [[66,0,11],[82,0,11],[128,-1,8],[168,-6,8],[205,-30,8],[220,-81,8],[232,-159,8],
        [272,-223,8],[346,-268,9]]],
    [9851,6, [[-66,0,9],[-82,0,10],[-140,-17,6],[-172,-29,5],[-211,-25,5],
      [-272,10,5],[-333,6,6],[-415,-45,6]],
      [[66,0,1.5],[82,0,1],[125,3,5],[156,12,5],[192,19,5],[263,30,6],[375,79,5]]]
  ]
};

export function riverAt(route, s) {
  const marker = route.geo.outbound(s+24);
  return rivers[route.line].some(([m,half]) => Math.abs(marker-m)<half);
}

export function riverBanks(route) {
  const { point, yaw } = route.geo.track;
  return rivers[route.line].flatMap(([marker,,west,east]) => {
    const s = platformAt(route,marker), [x,,z] = point(s,MID);
    const a = yaw(s)+(route.reverse ? 0 : Math.PI), c = Math.cos(a), t = Math.sin(a);
    return [west,east].map(path => ({ s, marker, path:path.map(([u,v,w]) => [x+c*u+t*v,z-t*u+c*v,w]) }));
  });
}

export function frontage(route, s, side, hwy = expressway(route, s)) {
  const at = route.geo.outbound(s), out = route.reverse ? -side : side, marker = route.geo.outbound(s+24);
  if (hwy?.split) return 'freeway';
  if (route.line === 1 && out < 0 && marker >= 7882 && marker < 8080) return hwy ? 'freeway' : 'bank';
  if (route.line === 1 && out > 0 && marker >= 7842 && marker < 7916) return 'bank';
  if (route.line === 2 && at >= 6468 && marker < 6856) {
    // The interchange supplies the Bellevue Way bend and the transit
    // center loop. The adjacent wetland path is a separate right of way.
    if (out < 0) return marker < SOUTH_BELLEVUE.end || marker >= SURREY_TURN ? 'bank' : 'street';
    if (marker <= SOUTH_BELLEVUE.center+SOUTH_BELLEVUE.entries[2][1]) return 'bank';
    return marker < 6782 ? 'trail' : 'street';
  }
  if (route.line === 2 && out > 0 && marker >= 9774 && marker <= 9948) return 'trail';
  if (hwy?.number === 520 && out < 0 && marker >= 9080) return 'freeway';
  if (route.line === 1 && out < 0 && marker > 9754 && marker < 10540) return 'freeway';
  if (hwy && (Math.abs(hwy.offset) < hwy.edge + INNER + 2 || side * hwy.offset > 0))
    return Math.abs(hwy.offset) - hwy.edge > INNER + 12 ? 'street' : 'freeway';
  if (inAirport(route, s) || inBellevue(route, s)) return 'bank';
  if (route.line === 2 && (marker>=7744 && marker<LAKE_BELLEVUE ||
    marker >= SPRING.start && marker < SPRING.end)) return 'bank';
  const stop = route.stops.find(st => Math.abs(s - st.s + 24) < FRONTAGE_HALF);
  if (stop) {
    if (stop.name === 'Downtown Redmond' && out < 0) return 'trail';
    if (stop.name === 'Marymoor Village' && out > 0) return 'street';
    if (stop.code <= 45 || (route.line === 1 && stop.code >= 66)) return 'street';
  }
  if (route.line === 1) {
    if (at >= 5020 && at < 5184) return 'bank';
    if (at >= 5184 && at < 5712) return out > 0 ? 'busway' : 'trail';
    if (at >= 6478 && at < 7746) return 'median';
  } else {
    if (at < 5144 && at >= (out > 0 ? 4870 : 5054)) return 'bank';
    if (out > 0 && marker >= 9424 && marker < 9672) return 'trail';
  }
  if (marker >= 100 && marker < 1900) return 'bank';
  if (route.line === 1 && marker >= 9290 && marker < 10540) return 'bank';
  return 'street';
}

// Along-platform offsets measured in the outbound frame. Keep the same
// access road between the two station entries on the return trip.
export const stationCrossings = {
  'Lynnwood City Center': [9, '46th Ave W'],
  'Mountlake Terrace': [6, '236th St SW'],
  'Shoreline South/148th': [63, 'NE 145th St'],
  Pinehurst: [19, 'NE 130th St'],
  Northgate: [-16, 'NE 103rd St'],
  SODO: [54, 'S Lander St'],
  'Mount Baker': [46, 'S Winthrop St'],
  'Columbia City': [-54, 'S Alaska St'],
  Othello: [54, 'S Othello St'],
  'Rainier Beach': [-54, 'S Henderson St'],
  'Kent Des Moines': [0, 'S 236th St'],
  'Star Lake': [56, 'S 272nd St'],
  'Federal Way Downtown': [-4, 'S 319th Pl'],
  BelRed: [56, '132nd Ave NE'],
  'Downtown Redmond': [0, '166th Ave NE']
};
export function intersections(route) {
  const roads = [], streets = streetsFor(route.line);
  // Never move a gameplay conflict to make room for a street.
  for (const leg of route.legs) {
    if (leg.hazard !== 'traffic') continue;
    const mid = route.geo.outbound((leg.start+leg.end)/2);
    const [,name] = streets.reduce((a,b) => Math.abs(a[0]-mid) < Math.abs(b[0]-mid) ? a : b);
    roads.push({s:2*Math.round(leg.obstacle/2),under:false,name});
  }
  for (const stop of route.stops) {
    const crossing = stationCrossings[stop.name];
    if (!crossing) continue;
    const [offset, name] = crossing;
    const s = 2 * Math.round((stop.s - 24 + (route.reverse ? -offset : offset)) / 2);
    roads.push({ s, under: stop.level === 'Elevated', name });
  }
  const special = route.line === 1 ? [[5184]] : [[5036],[5074]];
  for (const [anchor,name,other,street = anchor] of [...special,...streets]) {
    if (street === null || name && roads.some(j => j.name === name)) continue;
    const at = name ? platformAt(route,street) : route.geo.outbound(anchor);
    const under = route.height(at) > 6;
    const s = under && !name ? Math.floor(at / 24) * 24 + 12 : 2 * Math.round(at / 2);
    if (roads.some(j => Math.abs(j.s - s) < 28) || riverAt(route, s)) continue;
    const t = terrainAt(route, s);
    if (t.area === 'tunnel' || t.overpass || expressway(route, s)?.split) continue;
    if (under) {
      if (Math.min(route.height(s - 6), route.height(s + 6)) <= 6) continue;
    } else if ((t.station && s + 6 >= t.station.s - 64) ||
      Math.max(Math.abs(route.height(s - 6)), Math.abs(route.height(s + 6))) > .001) continue;
    const crossing = { s, under, name, other };
    if (name === 'S 116th St') crossing.shortSide = route.reverse ? -1 : 1;
    if (route.line === 2 && anchor === 5074) {
      // The return alignment bends farther south. Fit the freeway between
      // the piers, running north-south instead of fanning out with the bend.
      crossing.freeway = downtownFreeway(route);
    }
    roads.push(crossing);
  }
  for (const crossing of roads) {
    const drop = freewayDrop(route,crossing.s);
    if (Math.abs(drop)>6) crossing.frontage = freewayFrontage(expressway(route,crossing.s),drop);
  }
  return roads;
}

function tint([trees, hard, , use]) {
  // A sampled water cell can be a small pond or a river bend hundreds
  // of real meters away. Only the modeled shorelines bound open water.
  if (use === 'water' || use === 'marsh') return new Color(0x5d8369);
  if (use === 'pitch') return new Color(0x698f47);
  const lawn = new Color(0xa4a767).lerp(new Color(0x416a47), Math.min(1, trees / 76));
  const sealed = ['lot', 'works', 'apron', 'shops'].includes(use);
  return lawn.lerp(new Color(sealed ? 0x8a9192 : 0x9d9d8e), Math.min(1, (hard / 100) ** 2 * (sealed ? 1.4 : .88)));
}

function bank(route, s, side, overpasses) {
  const [near, block, far, height] = route.geo.surfaceAt(s+24, side);
  const at = route.geo.outbound(s);
  const yard = at >= 4870 && (route.line === 2 ? (route.reverse ? -side : side) > 0 && at < 5170 : at < 5456);
  // The outer terrain band can double back over the fixed I-5 lanes on
  // the tight approach to the stadium district. Keep that strip level.
  const crossing = route.line === 2 && at > 4800 && at < 5400 &&
    overFreeway(route.geo.track.point(s, MID + side * OUTER), downtownFreeway(route), OUTER - RIM + 5);
  // The top of the outer bank must not poke through a bridge approach.
  const [x,,z] = route.geo.track.point(s,MID+side*(RIM+OUTER)/2);
  const campus = route.line === 2 && at > 8950 && at < 9280;
  const marker = route.geo.outbound(s+24);
  const rainier = route.line === 2 && Math.abs(marker-RAINIER_AVE) < 16;
  const right = (route.reverse ? -side : side) > 0;
  const tukwila = route.line === 1 && marker > 8000 && marker < 8080;
  const trail = route.line === 2 && marker > 8480 && marker < 8550 && !right;
  const ninth = route.line === 2 && marker >= 6836 && marker <= 6856 && !right;
  const southBellevue = route.line===2 && !right && marker>=6420 && marker<=SOUTH_BELLEVUE.end;
  const lakeside = route.line===2 && marker>=7742 && marker<=LAKE_BELLEVUE+8;
  const landing = campus || rainier || tukwila || trail || ninth || southBellevue || lakeside ||
    overpasses.some(o => o.occupies(x,z,9));
  // Recess the verge starting at the tie itself. Otherwise the first
  // triangle on the returning alignment is coplanar with the ramp.
  const ramp = (!expressway(route,s-1) || !expressway(route,s+1)) &&
    (expressway(route,s-24) || expressway(route,s+24));
  const approach = route.line===1 ? right && marker>=7840 && marker<=7916 :
    !right && (Math.abs(marker-SOUTH_BELLEVUE.end)<8 || Math.abs(marker-SURREY_TURN)<8) ||
      Math.abs(marker-SPRING.start)<10 || Math.abs(marker-SPRING.end)<10 || Math.abs(marker-LAKE_BELLEVUE)<10;
  const roadbed = ramp || approach || overpasses.some(o => o.turn && o.side===side &&
    (s-o.s)*o.turn>=-OUTLET_RADIUS && (s-o.s)*o.turn<=WALK+2);
  const rise = yard || crossing || landing || freewayDrop(route,s) || inAirport(route, s) ? 0 :
    (route.geo.surfaceAt(s+24-12, side)[3] + height * 2 + route.geo.surfaceAt(s+24+12, side)[3]) / 4;
  return { near: tint(near), block: tint(block), far: tint(far), roadbed, rise: Math.max(-1, Math.min(4, rise * .21)) };
}

// Adjacent triangles use exactly the same cross-section, even where a curve
// or chunk ends. Paint is part of the surface, not a second plane above it.
export function roadSurface(root, route, start, end, junctions, landQuads, overpasses = [], links = []) {
  const ground = route.geo.track.point;
  const vertices = [], colors = [], streams = [];
  // On steep approaches the terrain must also clear the straight
  // eight-meter chord of the track bed, not just the elevation curve.
  const floor = a => {
    const lo = Math.floor(a/8)*8;
    const bed = mix(route.height(lo),route.height(lo+8),(a-lo)/8);
    return Math.min(STREET_Y,Math.min(route.height(a),bed)-.31);
  };
  const quad = (a, b, c, d, color) => {
    if (color === water) {
      streams.push(...a,...b,...c,...a,...c,...d);
      return;
    }
    vertices.push(...a, ...b, ...c, ...a, ...c, ...d);
    colors.push(color, color);
  };
  const sections = [-1, 1].map(side => bank(route, start, side, overpasses));
  for (let s = start; s < end; s += 2) {
    const t = s + 2, mid = s + 1;
    if (inBellevue(route, mid)) {
      if (!inBellevue(route, t + 1)) {
        sections[0] = bank(route, t, -1, overpasses);
        sections[1] = bank(route, t, 1, overpasses);
      }
      continue;
    }
    const sample = Math.floor(s / 8) * 8 + 4;
    const { area } = terrainAt(route, sample);
    const lake = area === 'lake';
    const channel = riverAt(route, mid);
    const hwy = expressway(route, mid);
    const cross = junctions.find(j => !j.freeway && Math.abs(j.s - mid) < 6);
    const stopBar = junctions.some(j => !j.freeway && Math.abs(j.s - mid) === 7);
    const at = route.geo.outbound(mid);
    const rainier = route.line === 2 && Math.abs(route.geo.outbound(mid+24)-RAINIER_AVE) < 9;
    const yard = route.line === 2 && at >= 4980 && at < 5090;
    const grass = area === 'industry' || area === 'stadium' || yard ? 0x8e9997 : 0x789a61;
    const band = (x1, x2, color, y1 = STREET_Y, y2 = y1, a = s, b = t) =>
      quad(ground(a, x1, y1), ground(a, x2, y2), ground(b, x2, y2), ground(b, x1, y1), color);
    const across = (x1, x2) => {
      const offset = mid - cross.s;
      if (Math.abs(offset) === 5) band(x1, x2, sidewalk);
      else if (Math.abs(offset) === 1) {
        const a = offset < 0 ? t - .19 : s + .06;
        band(x1, x2, asphalt, STREET_Y, STREET_Y, s, a);
        band(x1, x2, gold, STREET_Y, STREET_Y, a, a + .13);
        band(x1, x2, asphalt, STREET_Y, STREET_Y, a + .13, t);
      } else band(x1, x2, asphalt);
    };
    const left = hwy && (expressway(route, s) ?? hwy).offset;
    const right = hwy && (expressway(route, t) ?? hwy).offset;
    const trail = trail520(route,mid,hwy);
    if (trail !== null) {
      // Use shared vertices across chunks, including the curves beneath
      // the campus bridges. The trail stays level when the highway dips.
      const point = (at,dx,h=0) => ground(at,MID+(trail520(route,at) ?? trail)+dx,trailHeight(route,at)+h);
      const stripe = (a,b,color) => quad(point(s,a),point(s,b),point(t,b),point(t,a),color);
      stripe(-1.59,-.048,0x697174);
      stripe(-.048,.048,gold);
      stripe(.048,1.59,0x697174);
      if (trailHeight(route,s)>STREET_Y+.1 || trailHeight(route,t)>STREET_Y+.1) {
        // The soffit must follow the pavement at every grade break.
        // A straight beam cuts through the surface on the downhill turn.
        quad(point(s,-1.82,-.88),point(s,1.82,-.88),point(t,1.82,-.88),point(t,-1.82,-.88),sidewalk);
        for (const k of [-1,1]) {
          const edge = k*1.82;
          stripe(k*1.59,edge,sidewalk);
          quad(point(s,edge),point(t,edge),point(t,edge,-.88),point(s,edge,-.88),sidewalk);
        }
      }
    }
    const crossing = hwy && !hwy.split && Math.min(Math.abs(left), Math.abs(right)) < hwy.edge + INNER;
    const underFreeway = cross?.under && freewayDrop(route,mid) < -6;
    if (hwy) {
      const y = STREET_Y-freewayDrop(route,s), endY = STREET_Y-freewayDrop(route,t);
      const stripe = (a, b, color) => quad(ground(s, MID + left + a, y), ground(s, MID + left + b, y),
        ground(t, MID + right + b, endY), ground(t, MID + right + a, endY), color);
      if (!hwy.split) stripe(-hwy.median, hwy.median, asphalt);
      if (y > STREET_Y || endY > STREET_Y) {
        const a = MID+left, b = MID+right, w = hwy.edge;
        quad(ground(s,a-w,y-1.16),ground(s,a+w,y-1.16),ground(t,b+w,endY-1.16),ground(t,b-w,endY-1.16),0x747b7f);
        if (!underFreeway && !channel)
          quad(ground(s,a-w,STREET_Y),ground(s,a+w,STREET_Y),ground(t,b+w,STREET_Y),ground(t,b-w,STREET_Y),0x777a73);
      }
      for (const side of [-1, 1]) {
        const first = hwy.median+1;
        carriageway((a,b,c) => stripe(side*(first+a),side*(first+b),c),hwy.lanes,s%8===0);
        if (y !== STREET_Y || endY !== STREET_Y) {
          const a = MID+left+side*hwy.edge, b = MID+right+side*hwy.edge;
          const span = underFreeway || channel;
          quad(ground(s,a,y),ground(t,b,endY),ground(t,b,span ? endY-1.16 : STREET_Y),
            ground(s,a,span ? y-1.16 : STREET_Y),0x91958f);
        }
      }
    }
    const inner = MID + INNER;
    if (channel) {
      // Meet the higher background water plane before the edge of the
      // terrain strip. The channel beneath the bridges stays recessed.
      band(MID-50,MID+50,water,WATER_Y,WATER_Y,s-.025,t+.025);
      for (const k of [-1,1]) {
        const p = (at,u,y) => ground(at,MID+k*u,y);
        quad(p(s-.025,50,WATER_Y),p(s-.025,RIM,BANK_Y),
          p(t+.025,RIM,BANK_Y),p(t+.025,50,WATER_Y),water);
      }
      // The three watercourses pass under the guideway, trail and
      // adjacent streets. Vary the shoreline, not the pavement height.
      for (const [at,dir] of [[s,-1],[t,1]]) {
        if (riverAt(route,at+dir)) continue;
        const bank = (x,h,inset) => ground(at-dir*inset,MID+x,h);
        for (let x=-OUTER; x<OUTER; x+=4) {
          const toe = u => bank(u,WATER_Y-.18,2.07+1.12*Math.sin(u*.24+dir));
          quad(bank(x,STREET_Y,0),bank(x+4,STREET_Y,0),toe(x+4),toe(x),0x77815a);
        }
      }
    } else if (crossing) {
      // The two carriageways share the full ground plane below the viaduct.
    } else if (lake) {
      band(OTHER - inner, inner, 0x909ea5, -.3);
      for (const side of [-1, 1]) {
        const edge = MID + side * hwy.edge;
        for (const [at, adjacent] of [[s, s - 4], [t, t + 4]]) {
          if (at % 8 || terrainAt(route, adjacent).area === 'lake') continue;
          const limit = MID + side * OUTER;
          quad(ground(at, edge, STREET_Y), ground(at, limit, STREET_Y),
            ground(at, limit, WATER_Y), ground(at, edge, WATER_Y), 0x778978);
        }
      }
    } else if (rainier) {
      // The station supplies the island, bridge soffit and the road below.
    } else if (cross?.under) {
      across(OTHER - inner, inner);
    } else if (cross) {
      // Bring the pavement up to the rail heads only between the curbs.
      band(OTHER - inner, OTHER - CROSSING_EDGE, asphalt, STREET_Y, CROSSING_Y);
      band(OTHER - CROSSING_EDGE, CROSSING_EDGE, asphalt, CROSSING_Y);
      band(CROSSING_EDGE, inner, asphalt, CROSSING_Y, STREET_Y);
    } else {
      const y1 = floor(s), y2 = floor(t);
      const enclosed = area === 'tunnel' && route.height(mid) < STREET_Y;
      if (!enclosed) landQuads?.push(vertices.length / 3);
      quad(ground(s, OTHER - inner, y1), ground(s, inner, y1), ground(t, inner, y2),
        ground(t, OTHER - inner, y2), enclosed ? 0x222c36 : grass);
      if (y1 < STREET_Y || y2 < STREET_Y) for (const x of [OTHER - inner, inner]) {
        quad(ground(s, x, y1), ground(t, x, y2), ground(t, x, STREET_Y), ground(s, x, STREET_Y), 0x84929c);
      }
    }
    for (const [i, side] of [-1, 1].entries()) {
      const a = sections[i], b = sections[i] = bank(route, t, side, overpasses);
      if (lake) continue;
      const at = (along, u, rise = 0) => {
        const bed = (along===s ? a : b).roadbed && u > INNER && u < RIM;
        return ground(along, MID + side * u, STREET_Y + rise - (bed ? .12 : 0));
      };
      const land = (u, v, toU, toV, from, to, h1 = 0, h2 = 0, y1 = 0, y2 = 0) => {
        if (channel) return;
        quad(at(s, u, y1), at(s, toU, h1), at(t, toV, h2), at(t, v, y2), grass);
        landQuads?.push(vertices.length / 3 - 6);
        colors[colors.length - 2] = [a[from], a[to], b[to]];
        colors[colors.length - 1] = [a[from], b[to], b[from]];
      };
      const beyond = (u, v) => {
        const x = Math.max(RIM, u), y = Math.max(RIM, v);
        if (u < x || v < y) land(u, v, x, y, 'block', 'far');
        const h1 = a.rise * Math.min(1, (OUTER-x)/12), h2 = b.rise * Math.min(1, (OUTER-y)/12);
        const p = (x+OUTER)/2, q = (y+OUTER)/2;
        land(x, y, p, q, 'far', 'far', h1, h2);
        land(p, q, OUTER, OUTER, 'far', 'far', BLOCK_Y-STREET_Y, BLOCK_Y-STREET_Y, h1, h2);
      };
      if (cross?.shortSide === side) {
        beyond(INNER,INNER);
        continue;
      }
      if (rainier) {
        beyond(64,64);
        continue;
      }
      if (crossing || hwy?.split) {
        let u = side*left+hwy.edge, v = side*right+hwy.edge;
        if (crossing) {
          // Preserve the adjoining street's vertices where a freeway
          // crosses diagonally under the tracks. A single wide quad
          // leaves T-junction cracks at the change of cross-section.
          for (const edge of [-INNER,INNER,INNER+11]) {
            const p = Math.max(u,edge), q = Math.max(v,edge);
            if (p !== u || q !== v) land(u,v,p,q,'near','block');
            u = p;
            v = q;
          }
        }
        beyond(u,v);
        continue;
      }
      const adjacent = hwy && side * hwy.offset > 0;
      if (adjacent && underFreeway) {
        const end = Math.max(RIM, Math.abs(hwy.offset)+hwy.edge+5);
        across(MID+side*INNER, MID+side*end);
        beyond(end,end);
        continue;
      }
      const kind = frontage(route, mid, side, hwy);
      const x = roadCenter(side);
      const lane = (left, right, c) => band(x + left * side, x + right * side, c);
      if (adjacent) beyond(side * left + hwy.edge, side * right + hwy.edge);
      if (kind === 'freeway') {
        if (adjacent) land(INNER, INNER, side * left - hwy.edge, side * right - hwy.edge, 'near', 'block');
        else beyond(INNER, INNER);
        continue;
      }
      if (kind === 'bank' && !cross) {
        const lip = a.roadbed || b.roadbed ? INNER+.45 : INNER;
        if (lip > INNER) land(INNER,INNER,lip,lip,'near','near');
        land(lip,lip,INNER + 11,INNER + 11,'near','block');
      } else if (kind === 'trail' && !cross) {
        land(INNER, INNER, INNER + 2, INNER + 2, 'near', 'near');
        lane(-3.5, -1.88, 0x7e8587);
        lane(-1.88, -1.78, s % 6 === 0 ? gold : 0x7e8587);
        lane(-1.78, -.16, 0x7e8587);
        land(INNER + 5.34, INNER + 5.34, INNER + 11, INNER + 11, 'near', 'block');
      } else if (cross && kind === 'bank') across(x-WALK*side,x+WALK*side);
      else if (cross) lane(-WALK, WALK, asphalt);
      else if (stopBar) {
        lane(-5.5, -4, sidewalk);
        lane(4, 5.5, sidewalk);
        for (let i = -4; i < 4; i++) {
          lane(i, i + .5, paint);
          lane(i + .5, i + 1, asphalt);
        }
      } else street(lane,kind === 'median' ? (s % 8 === 0 ? paint : asphalt) : gold);
      if (adjacent) {
        const a = side * left - hwy.edge, b = side * right - hwy.edge;
        if (cross?.name && freewayDrop(route,mid) > 6) across(x + 5.5 * side, MID + Math.min(a,b) * side);
        else land(INNER + 11, INNER + 11, a, b, 'block', 'block');
      } else {
        const end = cross?.name ? RIM : 54;
        if (cross) across(x + 5.5 * side, MID + end * side);
        else land(INNER + 11, INNER + 11, end, end, 'block', 'block');
        beyond(end, end);
      }
    }
  }
  // The foreground has a wider street grid than the compressed blocks.
  // Continue its sidewalks over the bank, tapering to the mapped street.
  for (const {s,side,x,z,width,y,turn} of links) {
    if (s < start || s >= end) continue;
    const angle = route.geo.track.yaw(s);
    if (turn) {
      const mid = roadCenter(side)+side*OUTLET_RADIUS;
      const section = (u,i) => {
        if (i===14) {
          const v = -turn*u*width/CURB;
          return [x-v*Math.sin(angle),y,z-v*Math.cos(angle)];
        }
        if (i===13) return ground(s-turn*u,MID+side*(RIM+6),STREET_Y+.04);
        const a = Math.PI*i/24, radius = OUTLET_RADIUS-u;
        return ground(s+turn*(radius*Math.sin(a)-OUTLET_RADIUS),
          mid-side*radius*Math.cos(a),STREET_Y+.04*Math.min(1,i/3));
      };
      for (let i=0; i<14; i++) street((l,r,tint) => {
        quad(section(l,i),section(r,i),section(r,i+1),section(l,i+1),tint);
      });
      continue;
    }
    const edge = u => {
      const v = u*width/4;
      return [ground(s+u, MID+side*(RIM-.25), STREET_Y+.012),
        ground(s+u, MID+side*(RIM+6), STREET_Y+.012),
        [x-v*Math.sin(angle), y, z-v*Math.cos(angle)]];
    };
    let a = edge(-6);
    for (const [offset,color] of [[-4,sidewalk],[-.08,asphalt],[.08,gold],[4,asphalt],[6,sidewalk]]) {
      const b = edge(offset);
      for (let i=0; i<2; i++) quad(a[i],b[i],b[i+1],a[i+1],color);
      a = b;
    }
  }
  for (const j of junctions) {
    if (!j.freeway || j.s < start || j.s >= end) continue;
    const [x, , z] = j.freeway;
    const strip = (left, right, color, a, b) => {
      const p = (u, v) => [x + u, STREET_Y + .115, z + v];
      quad(p(left, a), p(right, a), p(right, b), p(left, b), color);
    };
    for (const side of [-1, 1]) {
      for (let a = -104; a < 208; a += 4) {
        strip(0, side * .44, sidewalk, a, a + 4);
        carriageway((l,r,c) => strip(side*(.52+l),side*(.52+r),c,a,a+4),3,a%12===0,3.6,.08,.78);
      }
    }
  }
  if (streams.length) {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position',new Float32BufferAttribute(streams,3));
    root.add(new Mesh(geometry,water));
  }
  if (vertices.length) return faces(root, vertices, colors);
}
