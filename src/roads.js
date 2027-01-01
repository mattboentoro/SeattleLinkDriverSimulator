import { BufferGeometry, Color, Float32BufferAttribute, Mesh } from 'three';
import { ease, faces, mix } from './gfx.js';
import { water } from './water.js';
import { terrainAt, trackStep } from './routes.js';
import { crossingCenter, inAirport, inBellevue, inExtension, inSeattleDistrict, platformAt,
  stationCrossingAt, stationCrossings } from './geography.js';
import { streetsFor } from './road-guides.js';
import { CURB, LANE, WALK, asphalt, carriageway, gold, paint, sidewalk, street } from './pavement.js';
export { LANE } from './pavement.js';
export { stationCrossingAt, stationCrossings };

export const OTHER = -6.9;
export const STREET_Y = -.21;
export const WATER_Y = -3.355;
export const BLOCK_Y = STREET_Y - .31;
export const BANK_Y = BLOCK_Y + .14;
export const MID = OTHER / 2, INNER = 7.5 - MID;
export const GUIDEWAY = { width: 11.65, railInset: .16 };

export function opposingPoint(route,s,h) {
  const { ground, gap } = route.geo.track;
  return ground(s,OTHER-gap(s)/2,h);
}

const i90 = { number:90, lanes:4, offset:0, slope:0, stretch:1, median:INNER, edge:INNER+4*LANE+2.2, split:true };
// Signed offsets face north from the median. The trail extends beyond
// the highway shoulder on the independent westbound deck.
export const EAST_CHANNEL = {
  water:-8.65, soffit:-1.95, spans:[[-i90.edge,GUIDEWAY.width/2],[i90.median,i90.edge+2.97]]
};
// Both Rainier landings are west of the Judkins Park platform crossing.
export const RAINIER_AVE = 5221;
export const RIZAL = 5160;
// South garage, 112th Ave SE and north garage, in outbound platform meters.
export const SOUTH_BELLEVUE = { center:6595, entries:[[31,-42],[39.25,-8],[29,54]], end:6700 };
export const SPRING = { start:7856, end:8140 };
export const SURREY_TURN = 6840, LAKE_BELLEVUE = 7774;
export const STAR_LAKE_EXIT = 10020;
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

export const freewayCrossing = route => route.reverse ? 5116 : 5106;
export const downtownFreeway = route => route.geo.track.ground(route.geo.outbound(freewayCrossing(route)),MID);
export const DOWNTOWN_I5_EDGE = 12.1;

export const stadiumAvenues = [[-685,1260],[-424,1156]];
export function stadiumOrigin(route) {
  const station = route.stops.find(st=>st.code===53);
  const [x,,z] = route.geo.track.point(station.s,MID), scale = route.line===1 ? .43 : .24;
  return {origin:station.xy,scale,x:x-station.xy[0]*scale,z:z-station.xy[1]*scale};
}

export function overFreeway([x, , z], [cx, , cz], radius = 0) {
  return Math.abs(x - cx) < DOWNTOWN_I5_EDGE + radius && z > cz - 104 - radius && z < cz + 208 + radius;
}

// OSM motorway transects simplified to bends in the compressed alignment.
// Offsets are from the track median, positive to the right from Lynnwood.
// Spread the Lynnwood bend across the approach to 52nd. The rail curve
// already turns at 220th; keep one sweep under Link into the flyer stop.
const i5North = [[-600,-66],[0,-66,0],[110,-39,0],[205,-42,-.02],[287,-35,.25],
  [352,0,.94],[387,36,.94],[411,53,.44],[442,58,0],[556,36,-.045],[602,35,0],[734,30],
  [932,30],[1030,34],[1150,32,-.02],[1250,30,0],[1378,37,0],[1468,31,-.008],[1820,30,0],
  [1916,41,.1],[2008,48,0],[2076,40,0],[2130,41,.07],[2170,48,0]];
export const I5_SOUTH = 9300;
const i5South = [[I5_SOUTH,-52,.38],[9356,-37,0],[9460,-38,-.03],[9560,-50,-.2],
  [9652,-64,-.045],[9730,-61,.055],[9807,-48,.03],[9920,-34,0],
  [10030,-34,0],[10110,-40,-.11],[10195,-43,0],[10280,-43,.022],[10370,-36,0],
  [10430,-37,-.035],[10500,-43,-.14],[10579,-59,-.12],[10654,-65,0],[11250,-66,0]];
const sr520 = [[8504,-66],[8540,-54],[8580,-32],[8650,-28],[8768,-32],[8920,-27],
  [9090,-28,0],[9152,-34,-.081],[9220,-38,0],[9296,-28,0],[9364,-34,0],[9432,-29,.043],
  [9654,-27,-.12],[9700,-42,0]];
// The freeway has its own alignment under E Marginal Way and Link.
// Only the section running alongside the guideway uses track offsets.
const sr599 = [[7912,-23],[7922,-26],[7938,-27],[7954,-29],[7966,-32],[8002,-38],[8012,-42],[8024,-47]];
// Snap both ties to the same eight-meter sections as the deck and barriers.
// On the return trip the last stop is not a multiple of eight.
const gridShift = route => route.geo.outbound(0) % 8;

// A positive drop carries the street above the freeway. A negative one carries
// both the freeway and Link over it, as at 175th and Northgate Way.
const northGrades = [[596,-1],[1054,-1],[1250,-1],[1916,-1],[2116,1]];
// One crest over 52nd and 212th, then a continuous cut from 220th
// through the Mountlake Terrace bus island and 236th.
const lynnwoodGrades = [[-84,0],[6,1],[104,-1],[136,-1],[255,1],[463,1],[545,0]];
export const TERRACE_CUT_END = lynnwoodGrades.at(-1)[0];
// Shoulder tapers south of each overcrossing, in outbound platform meters.
export const northRamps = [
  [1508,'NE 145th St',1], [1522,'NE 145th St',-1],
  [1818,'NE 130th St',1], [1826,'NE 130th St',-1]
];
// Keep the entire 28 m merge at grade. Starting the descent at the
// ramp tip instead leaves a raised lip across the outside traffic lane.
export const RAMP_TAPER = 28;
const shorelineGrades = [[1260,-1],[1375,1],[1402,1],[1508-RAMP_TAPER,0],[1548,0],
  [1680,1],[1727,1],[1818-RAMP_TAPER,0],[1834,0],[1906,-1]];
// One crest over the Kent and Star Lake underpasses, then a continuous
// descent to S 320th. Separate ramps per street produced a trough between
// Military Road and S 288th in the shortened alignment.
const federalGrades = [[9410,0],[9622,-1],[10336,-1],[10680,1],[10708,1],[10920,0]];
const southGrades = [[7966,-1,8002]];
const eastGrades = [[8601,-1,8661],[8749,1],[9523,-1,9545]];

// On the short Lynnwood approaches, ease into a constant grade with a
// parabolic curve at each end rather than steepening the whole middle.
function lynnwoodRamp(t) {
  const transition = .2, d = Math.min(t,1-t);
  const rise = (d < transition ? d*d/(2*transition) : d-transition/2)/(1-transition);
  return t < .5 ? rise : 1-rise;
}

export function freewayDrop(route,s) {
  const m = route.geo.outbound(s+24);
  // The level rail plinth sits above the road girders. Preserve the
  // sightline over the parapet even on the compressed crossing.
  if (m > 2170 && m < (route.line === 1 ? 7915 : 8550)) return 1.65*ease(route.geo.channelRamp(s));
  const profile = m<=TERRACE_CUT_END ? lynnwoodGrades :
    route.line===1 && m>=I5_SOUTH ? federalGrades : shorelineGrades;
  if (m>=profile[0][0] && m<=profile.at(-1)[0]) {
    let i = 1;
    while (m>profile[i][0]) i++;
    const [a,from] = profile[i-1], [b,to] = profile[i];
    const t = (m-a)/(b-a);
    return 6.54*mix(from,to,profile===lynnwoodGrades ? lynnwoodRamp(t) : ease(t));
  }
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

function paired(path, at, route, number, lanes) {
  let i = 1;
  while (i < path.length - 1 && at > path[i][0]) i++;
  const [a,u,from] = path[i-1], [b,v,to] = path[i];
  let slope = (v-u)/(b-a), offset = u+(at-a)*slope, stretch = 1;
  if (from!==undefined && to!==undefined) {
    // Hermite tangents let I-5 sweep under Link instead of changing
    // direction at each map transect. The face of a track cell cuts
    // diagonally across the road, so its width is longer than a normal.
    const t = (at-a)/(b-a), h = from+to-2*slope, k = 3*slope-2*from-to;
    offset = u+(at-a)*(from+t*(k+t*h));
    const s = platformAt(route,at), {yaw} = route.geo.track;
    const turn = yaw(s+6)-yaw(s-6);
    const bend = Math.atan2(Math.sin(turn),Math.cos(turn))/12;
    slope = (from+t*(2*k+3*t*h))/(1+(MID+(route.reverse ? -offset : offset))*bend);
    stretch = Math.hypot(1,slope);
  }
  // The two freeway bus bays and their shared island occupy the median
  // north of 236th. Ease the inner shoulders apart before the boarding area.
  const flyer = path===i5North && at>370 && at<480 ?
    4.3*ease(Math.min(1,(at-370)/36,(480-at)/36)) : 0;
  return {number,lanes,offset:route.reverse ? -offset : offset,slope,stretch,
    median:(.5+flyer)*stretch,edge:(lanes*LANE+2.7+flyer)*stretch};
}

export function expressway(route, s) {
  const marker = route.geo.outbound(s + 24);
  if (marker <= i5North.at(-1)[0]) return paired(i5North,marker,route,5,4);
  if (route.line === 1) {
    const m = marker - gridShift(route);
    if (m >= sr599[0][0] && m <= sr599.at(-1)[0]) return paired(sr599,m,route,599,2);
  }
  if (route.line === 1 && marker >= I5_SOUTH) return paired(i5South, marker, route, 5, 4);
  if (route.line === 2 && marker >= 8504 && marker <= 9700) return paired(sr520, marker, route, 520, 3);
  const at = route.geo.outbound(s);
  if (route.line !== 2 || at < 5144 || at > 6468) return null;
  return i90;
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
  // End local carriageways at the cross street, not at the edge of a
  // station chunk. In particular, the space beside I-5 is not a street
  // every time a bend happens to leave room for a pair of lanes.
  if (marker < 1596) {
    if (out < 0) {
      if (marker < 251 || marker >= 400 && marker < 596 || marker >= 1250 && marker < 1388) return 'street';
      if (marker < 366) return 'freeway';
      if (marker >= 596 && marker < 895 || marker >= 974 && marker < 1250 ||
          marker >= 1388 && marker < 1582) return 'trail';
    } else {
      if (marker < 140) return 'street';
      if (marker >= 366) return 'freeway';
    }
    return 'bank';
  }
  if (marker>=1780 && marker<=2250) {
    if (out<0) return marker>=1916 && marker<2062 ? 'street' : 'bank';
    return marker>=1916 && marker<2101 ? 'street' : 'freeway';
  }
  if (route.line === 1 && marker >= 9232) {
    if (marker >= 10546 || marker >= 9634 && marker < 9747 ||
        out > 0 && marker >= 9997 && marker < 10216) return 'street';
    return out < 0 ? 'freeway' : 'bank';
  }
  if (route.line === 2 && marker >= 9424) {
    if (out < 0) return marker <= 9700 ? 'freeway' : marker < 9948 ? 'bank' : 'trail';
    if (marker >= 9670 && marker < 9688 || marker >= 9760 && marker < 9774) return 'bank';
    return marker < 9670 || marker >= 9774 && marker < 9948 ? 'trail' : 'street';
  }
  if (marker>2250 && marker<5078 || route.line===1 && marker>5890 && marker<6354) return 'bank';
  if (hwy?.number === 520 && out < 0 && marker >= 9080) return 'freeway';
  if (hwy && (Math.abs(hwy.offset) < hwy.edge + INNER + 2 || side * hwy.offset > 0))
    return Math.abs(hwy.offset) - hwy.edge > INNER + 12 ? 'street' : 'freeway';
  if (inAirport(route, s) || inBellevue(route, s)) return 'bank';
  if (route.line === 2 && (marker>=7744 && marker<LAKE_BELLEVUE ||
    marker >= SPRING.start && marker < SPRING.end)) return 'bank';
  const stop = route.stops.find(st => Math.abs(s - st.s + 24) < FRONTAGE_HALF);
  if (stop?.code <= 45) return 'street';
  if (route.line === 1) {
    if (at >= 5020 && at < 5184) return 'bank';
    if (at >= 5184 && marker < 5709) return out > 0 ? 'busway' : 'trail';
    if (at >= 6478 && marker < 7746) return 'median';
  } else {
    if (at < 5144 && at >= (out > 0 ? 4870 : 5054)) return 'bank';
  }
  if (marker >= 100 && marker < 1900) return 'bank';
  return 'street';
}

export function intersections(route) {
  const roads = [], streets = streetsFor(route.line);
  // Never move a gameplay conflict to make room for a street.
  for (const leg of route.legs) {
    if (leg.hazard !== 'traffic') continue;
    const mid = route.geo.outbound((leg.start+leg.end)/2);
    const [,name] = streets.reduce((a,b) => Math.abs(a[0]-mid) < Math.abs(b[0]-mid) ? a : b);
    roads.push({s:crossingCenter(leg.obstacle),under:false,name});
  }
  for (const stop of route.stops) {
    const crossing = stationCrossings[stop.name];
    if (!crossing) continue;
    const [,name] = crossing, s = stationCrossingAt(route,stop);
    roads.push({ s, under: stop.level === 'Elevated', name, station:true, wide:stop.code===43 || stop.code===44 });
  }
  if (route.line===1) roads.push({s:crossingCenter(platformAt(route,10694)),under:true,name:'S 320th St'});
  const special = route.line === 1 ? [[5184]] : [[freewayCrossing(route)]];
  for (const [anchor,name,other,street = anchor] of [...special,...streets]) {
    if (street === null || name && roads.some(j => j.name === name)) continue;
    const at = name ? platformAt(route,street) : route.geo.outbound(anchor);
    const under = route.height(at) > 6;
    const s = under && !name ? Math.floor(at / 24) * 24 + 12 : crossingCenter(at);
    if (roads.some(j => Math.abs(j.s - s) < 28) || riverAt(route, s)) continue;
    const t = terrainAt(route, s);
    if (t.area === 'tunnel' || t.overpass || expressway(route, s)?.split) continue;
    if (under) {
      if (Math.min(route.height(s - 6), route.height(s + 6)) <= 6) continue;
    } else if ((t.station && s + 6 >= t.station.s - 64) ||
      Math.max(Math.abs(route.height(s - 6)), Math.abs(route.height(s + 6))) > .001) continue;
    const crossing = { s, under, name, other };
    if (name === 'S 116th St') crossing.shortSide = route.reverse ? -1 : 1;
    if (route.line === 2 && !name) {
      // The return alignment bends farther south. Fit the freeway between
      // the piers, running north-south instead of fanning out with the bend.
      crossing.freeway = downtownFreeway(route);
    }
    roads.push(crossing);
  }
  for (const crossing of roads) {
    const drop = freewayDrop(route,crossing.s);
    // The Highline campus streets stop on the station side of I-5.
    if (Math.abs(drop)>6 && crossing.name!=='S 236th St' && crossing.name!=='S 240th St') {
      crossing.frontage = freewayFrontage(expressway(route,crossing.s),drop);
      if (crossing.name==='Kent Des Moines Rd') crossing.frontage = route.reverse ? 87 : -87;
      const marker = route.geo.outbound(crossing.s+24);
      crossing.through = inExtension(route,marker);
    }
    // At 5th the four-lane crossing becomes Roosevelt Way. Its curved
    // approach owns the pavement beyond the east curb, not a fifth arm.
    if (crossing.name==='NE 130th St') crossing.end = INNER+2*WALK;
    if (crossing.name==='S 116th St') crossing.end = 37;
    if (crossing.name==='S 240th St') crossing.end = 61;
    if (crossing.name==='W Lake Sammamish Pkwy NE' || crossing.name==='166th Ave NE') crossing.end = 66;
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
  const flat = inExtension(route,marker) || inSeattleDistrict(route,marker);
  const rise = flat || yard || crossing || landing || freewayDrop(route,s) || inAirport(route, s) ? 0 :
    (route.geo.surfaceAt(s+24-12, side)[3] + height * 2 + route.geo.surfaceAt(s+24+12, side)[3]) / 4;
  return { near: tint(near), block: tint(block), far: tint(far), roadbed, flat, rise: Math.max(-1, Math.min(4, rise * .21)) };
}

// Adjacent triangles use exactly the same cross-section, even where a curve
// or chunk ends. Paint is part of the surface, not a second plane above it.
export function roadSurface(root, route, start, end, junctions, landQuads, overpasses = [], links = []) {
  const { ground } = route.geo.track;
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
    const step = trackStep(route,s), sample = Math.floor(s/step)*step+step/2;
    const { area, eastChannel } = terrainAt(route, sample);
    const lake = area === 'lake';
    const channel = riverAt(route, mid);
    const hwy = expressway(route, mid);
    const cross = junctions.find(j => !j.freeway && Math.abs(j.s - mid) < (j.wide ? 10 : 6));
    const stopBar = junctions.some(j => !j.freeway && Math.abs(j.s - mid) === (j.wide ? 11 : 7));
    const at = route.geo.outbound(mid);
    const rainier = route.line === 2 && Math.abs(route.geo.outbound(mid+24)-RAINIER_AVE) < 9;
    const yard = route.line === 2 && at >= 4980 && at < 5090;
    const grass = area === 'industry' || area === 'stadium' || yard ? 0x8e9997 : 0x789a61;
    const band = (x1, x2, color, y1 = STREET_Y, y2 = y1, a = s, b = t) =>
      quad(ground(a, x1, y1), ground(a, x2, y2), ground(b, x2, y2), ground(b, x1, y1), color);
    const across = (x1, x2) => {
      const offset = mid - cross.s;
      if (Math.abs(offset) === (cross.wide ? 9 : 5)) band(x1, x2, sidewalk);
      else if (cross.wide && Math.abs(offset) === 3) {
        const line = cross.s + Math.sign(offset)*3.68;
        band(x1,x2,asphalt,STREET_Y,STREET_Y,s,line-.07);
        band(x1,x2,paint,STREET_Y,STREET_Y,line-.07,line+.07);
        band(x1,x2,asphalt,STREET_Y,STREET_Y,line+.07,t);
      }
      else if (Math.abs(offset) === 1) {
        const a = offset < 0 ? t - .19 : s + .06;
        band(x1, x2, asphalt, STREET_Y, STREET_Y, s, a);
        band(x1, x2, gold, STREET_Y, STREET_Y, a, a + .13);
        band(x1, x2, asphalt, STREET_Y, STREET_Y, a + .13, t);
      } else band(x1, x2, asphalt);
    };
    const from = hwy && (expressway(route, s) ?? hwy), to = hwy && (expressway(route, t) ?? hwy);
    const left = from?.offset, right = to?.offset;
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
    const crossing = hwy && !hwy.split && Math.min(Math.abs(left)-from.edge,Math.abs(right)-to.edge) < INNER;
    const underFreeway = cross?.under && cross.frontage!==undefined && freewayDrop(route,mid) < -6;
    if (hwy) {
      const y = STREET_Y-freewayDrop(route,s), endY = STREET_Y-freewayDrop(route,t);
      const stripe = (a,b,c,d,color) => quad(ground(s,MID+left+a,y),ground(s,MID+left+b,y),
        ground(t,MID+right+d,endY),ground(t,MID+right+c,endY),color);
      if (!hwy.split) stripe(-from.median,from.median,-to.median,to.median,asphalt);
      if (y > STREET_Y || endY > STREET_Y) {
        const a = MID+left, b = MID+right;
        quad(ground(s,a-from.edge,y-1.16),ground(s,a+from.edge,y-1.16),
          ground(t,b+to.edge,endY-1.16),ground(t,b-to.edge,endY-1.16),0x747b7f);
        // A flat base would stick through the low end of a cell crossing street level.
        if (!underFreeway && !channel && y>=STREET_Y && endY>=STREET_Y)
          quad(ground(s,a-from.edge,STREET_Y),ground(s,a+from.edge,STREET_Y),
            ground(t,b+to.edge,STREET_Y),ground(t,b-to.edge,STREET_Y),0x777a73);
      }
      for (const side of [-1, 1]) {
        const lane = (road,x) => side*(road.median+road.stretch*(1+x));
        carriageway((a,b,c) => stripe(lane(from,a),lane(from,b),lane(to,a),lane(to,b),c),hwy.lanes,s%8===0);
        if (!lake && (y !== STREET_Y || endY !== STREET_Y)) {
          const a = MID+left+side*from.edge, b = MID+right+side*to.edge;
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
    } else if (eastChannel) {
      // Link rides the south span. Leave the slot between the track
      // parapet and the separate westbound I-90 deck open to the water.
      const north = route.reverse ? 1 : -1;
      const edge = u => MID+north*u;
      const rail = GUIDEWAY.width/2;
      band(edge(-hwy.median),edge(rail),0x909ea5,-.3);
      const low = (at,u) => ground(at,edge(u),EAST_CHANNEL.soffit-freewayDrop(route,at));
      const top = (at,u) => ground(at,edge(u),u===rail || u===-hwy.median ? -.3 : STREET_Y-freewayDrop(route,at));
      const face = u => quad(top(s,u),top(t,u),low(t,u),low(s,u),0xadb6bc);
      for (const [a,b] of EAST_CHANNEL.spans) {
        quad(low(s,a),low(t,a),low(t,b),low(s,b),0x77828b);
        face(a);
        face(b);
      }
      face(-hwy.median);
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
    } else if (cross?.under && !cross.shortSide) {
      across(OTHER - inner, inner);
    } else if (cross && !cross.under) {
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
        // Mapped streets begin at RIM, not OUTER. Sink the verge *before*
        // the first sidewalk; a hill here cuts diagonally through asphalt.
        if (a.flat && b.flat) {
          const drop = BLOCK_Y-STREET_Y, p = Math.max(RIM-4,u), q = Math.max(RIM-4,v);
          if (u<p || v<q) land(u,v,p,q,'block','far');
          const end = Math.max(x,p+2), next = Math.max(y,q+2);
          land(p,q,end,next,'far','far',drop,drop);
          // The background grid is recessed under the freeway cutting.
          // Bridge its last grid cell below the finished block pavement.
          if (hwy && side*hwy.offset>0 && (freewayDrop(route,s)>0 || freewayDrop(route,t)>0))
            land(end,next,end+32,next+32,'far','far',drop-.06,drop-.06,drop,drop);
          return;
        }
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
        let u = side*left+from.edge, v = side*right+to.edge;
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
        const end = Math.max(RIM, Math.abs(hwy.offset)+hwy.edge+5, Math.abs(cross.frontage ?? 0));
        across(MID+side*INNER, MID+side*end);
        beyond(end,end);
        continue;
      }
      // A T-junction owns the full mouth, including the half-cell on
      // the bank/freeway side of a street which ends at this crossing.
      const mouth = cross?.name && (a.flat || b.flat) &&
        (frontage(route,cross.s-7,side)==='street' || frontage(route,cross.s+7,side)==='street');
      const kind = mouth ? 'street' : frontage(route, mid, side, hwy);
      const x = roadCenter(side);
      const lane = (left, right, c) => band(x + left * side, x + right * side, c);
      if (adjacent) beyond(side*left+from.edge,side*right+to.edge);
      if (kind === 'freeway') {
        if (adjacent) land(INNER,INNER,side*left-from.edge,side*right-to.edge,'near','block');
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
        const a = side*left-from.edge, b = side*right-to.edge;
        if (cross?.name && freewayDrop(route,mid) > 6) across(x + 5.5 * side, MID + Math.min(a,b) * side);
        else land(INNER + 11, INNER + 11, a, b, 'block', 'block');
      } else {
        const end = cross?.end ?? (cross?.name ? RIM : 54);
        if (!cross) land(INNER + 11, INNER + 11, end, end, 'block', 'block');
        else if (end>INNER+2*WALK) across(x + WALK*side, MID + end*side);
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
