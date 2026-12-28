import * as T from 'three';
import { SIGNAL_HOLD, ZONE } from './drive.js';
import { terrainAt } from './routes.js';
import { bellevueStop, inAirport, inBellevue, nearBellevue } from './geography.js';
import { airportPlatform } from './airport-stations.js';
import { airportPierGap, airportSwitches } from './airport-roads.js';
import { bellevuePlatform, bellevuePortal } from './bellevue-stations.js';
import { PI, Parts, dispose, glass, groundPoint, group, lit, panel, place, point, print, random, unlit, yaw } from './gfx.js';
import { Buildings, lakeCrossing, mast } from './scenery.js';
import { fir, shrub, stone, tree, verge } from './vegetation.js';
import { bus, vehicle } from './vehicles.js';
import { Landscape } from './landscape.js';
import { MetroGround } from './metro.js';
import { ballast, bridge, masonry, railSteel, surfaceFinish } from './surfaces.js';
import { entranceIcon, stationSigns } from './signs.js';
import { stationCover, stationFrame } from './district-roads.js';
import { stationArchitecture } from './station-architecture.js';
import { stationSite } from './station-sites.js';
import { bridgeSigns, overheadRoads, roadBridge } from './overpasses.js';
import { LANE, MID, OTHER, STREET_Y, downtownFreeway, expressway, freewayDrop, frontage, intersections, overFreeway,
  riverAt, roadCenter, roadSurface, trail520 } from './roads.js';
import { corridorDetails, freightYard, guideLocations, highwayDetails, localFeatures, riverBridge, roadFurniture } from './wayside.js';
import { belowTechnologyBridge, technologyBridge } from './technology.js';

const CHUNK = 96;
const steel = 0x536879, concrete = 0xa0acb0, night = 0x192e40, yellow = 0xf6bf38;
function strip(batch, s, end, x, y, w, h, color) {
  const overlap = Math.min(.34, Math.abs(Math.sin(yaw(end) - yaw(s))) * w * .31);
  batch.beam(point(s - overlap, x, y), point(end + overlap, x, y), w, h, color);
}
const frame = new T.Object3D();
function local(s) {
  frame.rotation.x = 0;
  place(frame, s);
  frame.updateMatrix();
  return frame.matrix;
}

function viaduct(deck, s, station, height, route, bellevue, crossing) {
  const center = OTHER / 2;
  const wings = station?.side === 1;
  const width = wings ? 18.1 : 11.65;
  const run = (x, y, w, h, c) => strip(deck, s, s + 8, x, y, w, h, c);
  const split = bellevue && !station;
  if (!split) run(center, -.694, width, .93, 0xb2bdc5);
  for (const side of [-1, 1]) {
    const trackX = side > 0 ? 0 : OTHER, edge = center + side * (width / 2 - .16);
    if (split) {
      run(trackX, -.694, 4.78, .93, 0xcacdc9);
      run(trackX - side * 2.24, -.18, .27, .49, 0xe4e6df);
    }
    run(trackX, -1.42, 2.56, .88, 0x798b99);
    run(trackX, -1.84, 2.83, .21, 0xabb7bd);
    run(trackX+side*1.28,-1.16,.14,.19,0x4d5859);
    run(trackX+side*1.37,-1.71,.18,.13,0x59676c);
    run(edge, -.97, .29, .27, 0x546777);
    run(edge, -.34, .31, .19, 0xe7eced);
    run(edge, -.55, .39, .089, 0x237f89);
    const floor = wings ? .515 : -.13;
    run(edge, floor, .24, .23, 0xd5d9d6);
    const drain = edge+side*.165;
    run(drain,-.82,.118,.117,0x5c666b);
    deck.box(...point(s,drain,-.815),.16,.18,.11,0x969b9d,0,yaw(s));
    if (s%24 === 0) {
      deck.box(...point(s,edge,-.69),.389,.932,.049,0x404649,0,yaw(s));
      deck.box(...point(s+.29,drain,-.44),.084,.22,.34,0x777d7a,0,yaw(s));
    }
    for (const y of [.45, .79, 1.12]) run(edge, floor + y, .057, .055, y > 1 ? 0x40576b : 0x8597a4);
    for (let j = 0; j < 8; j += 2) {
      deck.box(...point(s + j, edge, floor + .56), .075, 1.16, .078, steel, 0, yaw(s + j));
      deck.box(...point(s + j, edge, floor + .15), .165, .116, .181, 0x4f5e63, 0, yaw(s+j));
    }
    deck.box(...point(s, edge, floor + .94), .094, .19, .098, yellow, 0, yaw(s));
  }
  if (bellevue || s % 24 !== 0 || height < 3.4 || airportPierGap(route, s) || riverAt(route,s)) return;
  if (crossing?.under && Math.abs(s - crossing.s) < 8) return;
  if (route.line === 2 && overFreeway(groundPoint(s, center), downtownFreeway(route), 3)) return;
  if (route.line === 2 && Math.abs(route.geo.outbound(s)-6517) < 25) return;
  const hwy = expressway(route, s);
  if (hwy && !hwy.split && Math.abs(hwy.offset) < hwy.edge + 4) return;
  // The cap and the two longitudinal girders cast a continuous shadow onto
  // the carriageways. Each pier runs down to the street, not a fixed depth.
  const foot = -height - .31, cap = -2.24;
  deck.transform = local(s);
  deck.box(center, foot + .23, 0, 3.5, .51, 3.55, 0x788893);
  deck.box(center, (foot + cap) / 2, 0, 2.18, cap - foot, 2.16, 0xb4c2c7);
  deck.box(center, foot + .65, 0, 2.35, .55, 2.36, 0x8294a1);
  deck.box(center, cap, 0, width - .68, .78, 2.82, 0xa5b5bf);
  deck.box(center, cap-.42, 0, width-1.06, .14, 2.49, 0x747f84);
  deck.box(center, foot+.99, 0, 2.25,.098,2.22,0x777879);
  for (const side of [-1, 1]) {
    deck.beam([center + side * .79, Math.max(foot + .47, cap - 2.38), 0],
      [center + side * (width / 2 - 1.12), cap, 0], 1.74, .66, 0x8fa0aa);
    deck.box(center + side * 1.09, foot + .89, 0, .05, .29, 2.18, yellow);
    deck.box(center + side * (width / 2 - .76), cap + .61, 0, .82, .51, 1.84, 0x536776);
    deck.box(center+side*3.45,cap+.394,0,2.1,.17,2.05,0x384044);
    deck.cyl(center+side*1.165,(foot+cap)/2,.73,.077,cap-foot,0x717978);
    for (const y of [foot+1.35,cap-1.43])
      deck.cyl(center+side*1.165,y,.73,.105,.088,0x414b4c);
  }
  deck.transform = null;
}

function tracks(body, deck, bed, rails, overhead, light, walls, terrain, s, crossing, route, overpass) {
  const { area, station, elevated, flyover, cut } = terrain;
  const height = route.height(s);
  const at = route.geo.outbound(s + 4);
  const sodo = route.line === 1 && area !== 'tunnel' && at >= 5020 && at < 5192;
  const paved = (route.line === 1 && !elevated && at >= 6570 && at < 7680) ||
    station?.level === 'At grade' && (station.area === 'street' || station.name === 'SODO');
  const run = (x, y, w, h, c) => strip(body, s - .025, s + 8.025, x, y, w, h, c);
  if (elevated && area !== 'lake') viaduct(deck, s, station, height, route, flyover, crossing);
  else run(OTHER / 2, -.71, 11.65, .97, elevated ? 0x939fa9 : 0x575c63);
  if (!elevated && height > .7) {
    const depth = height + .8;
    run(OTHER / 2, -.8 - depth / 2, 11.41, depth, 0x8e9da3);
  }
  for (const x of [0, OTHER]) {
    if (sodo || paved) {
      run(x, -.134, 3.43, .183, 0xb7a38a);
      run(x, -.067, 1.35, .064, 0x99816d);
      for (let j = 0; j < 8; j += 2) {
        body.box(...point(s + j, x, -.033), 3.42, .011, .034, 0x6c655e, 0, yaw(s + j));
        for (const k of [-1, 1]) body.box(...point(s + j + .12, x + k * .49, -.03), .085, .016, .11, steel, 0, yaw(s + j));
      }
    } else {
      strip(bed,s-.025,s+8.025,x,-.239,3.48,.07,0x706a60);
      for (let j = 0; j < 8; j++) {
        const a = s+j;
        body.box(...point(a,x,-.159),2.35,.105,.266,0xabaaa4,0,yaw(a));
        for (const k of [-1,1]) body.box(...point(a,x+k*.72,-.098),.391,.053,.197,0x544e46,0,yaw(a));
      }
    }
    for (const rail of [x - .72, x + .72]) {
      run(rail, -.102, .162, .025, 0x564335);
      run(rail, -.058, .065, .086, 0x765640);
      strip(rails,s-.015,s+8.015,rail,-.01,.085,.041,0xbac2c6);
    }
    const wires = area === 'tunnel' ? overhead : body;
    strip(wires, s, s + 8, x, 5.55, .035, .031, 0x303540);
    if (area !== 'tunnel') {
      strip(wires, s, s + 8, x, 6.17, .021, .022, 0x324451);
      wires.cyl(...point(s, x, 5.86), .013, .64, steel);
    }
  }
  if (area === 'lake') {
    for (const side of [1, -1]) {
      const edge = side === 1 ? 2.38 : OTHER - 2.38;
      run(edge, -.18, .36, .65, concrete);
      run(edge+side*.23,-.102,.074,.096,0x333f42);
      run(edge+side*.51,-.169,.18,.155,0x6a7273);
      for (const j of [0,4]) {
        body.box(...point(s+j,edge+side*2.61,-.187),4.7,.049,.047,0x545d5e,0,yaw(s+j));
        body.box(...point(s+j,edge+side*.51,-.067),.25,.051,.084,0xadb5b1,0,yaw(s+j));
      }
      for (let j = 0; j < 8; j += 4) body.box(...point(s + j, edge, .49), .067, .99, .067, steel);
      for (const y of [.52, .93]) run(edge, y, .068, .069, steel);
    }
  }
  if (s % 32 === 0 && area !== 'tunnel' && !station && !crossing && !overpass) {
    body.transform = local(s);
    const turnout = route.legs.some(l => l.hazard === 'switch' && s >= l.signal && s < l.signal + 32);
    if (!turnout) mast(body, 2.33, 0);
    mast(body, OTHER - 2.33, 0, -1);
    body.transform = null;
  }
  const spring = route.line === 2 && area !== 'tunnel' && at > 7744 && at < 8310 && height < -.46;
  const plaza = overpass?.plaza || spring && station && Math.abs(s+4-(station.s-24)) < 15;
  if (cut && area !== 'bellevue' || spring) for (const side of [-1, 1]) {
    const x = side === 1 ? 6.31 : OTHER - 6.31;
    const top = plaza ? STREET_Y-.13-Math.max(height,route.height(s+8)) : spring ? .12-height : 3.96;
    strip(walls[side],s,s+8,x,(top-.6)/2,.63,top+.61,0x85939e);
    if (!plaza) {
      strip(walls[side],s,s+8,x,top,.79,.18,0xd0dadb);
      strip(walls[side],s,s+8,x,top+.67,.069,.083,steel);
      walls[side].cyl(...point(s,x,top+.27),.049,.87,steel);
    }
    if (spring) {
      strip(walls[side],s,s+8,x-side*.35,2.62,.13,.29,0x427178);
      strip(walls[side],s,s+8,x-side*.43,2.58,.061,.08,0xfff6dd);
    }
  }
  if (area === 'tunnel') {
    const edge = station ? 6.13 : 3.27;
    const span = edge * 2 - OTHER;
    const roofY = station ? 8.47 : 6.55;
    if (inBellevue(route, s + 4)) run(MID, -.51, span, .44, 0x263744);
    const accent = [0x387467, 0x80559f, 0x5e95b8, 0xda763b, 0xae614a, 0x357c96, 0x975345, 0x927848][((station?.id ?? 0) + 2) % 8];
    strip(overhead, s - .25, s + 8.25, OTHER / 2, roofY, span + .92, .89, 0x364451);
    for (const side of [-1, 1]) {
      const x = side === 1 ? edge : OTHER - edge;
      const wall = walls[side];
      strip(wall, s - .06, s + 8.06, x, roofY * .5, .59, roofY + .77, station ? 0xabafb6 : 0x47515d);
      wall.box(...point(s, x - side * .28, roofY * .5), .22, roofY, .24, steel, 0, yaw(s));
      if (!station) {
        for (const y of [.63, 1, 1.21]) strip(wall, s, s + 8, x - side * .39, y, .19, .092, night);
        wall.box(...point(s + 3, x - side * .34, 3.83), .16, .14, 3.84, 0xe7fbff, 0, yaw(s + 3));
        strip(wall, s, s + 8, x - side * .27, 2.62, .08, .24, 0x037c91);
        overhead.beam(point(s, x - side * .32, 4.49), point(s, x - side * 1.76, 5.99), .29, .31, steel);
      } else {
        for (let i = 1; i < 8; i++) {
          wall.box(...point(s + i, x - side * .32, 2.34), .053, 4.12, .94, i % 4 ? 0xc0c6c7 : accent, 0, yaw(s + i));
        }
        strip(wall, s, s + 8, x - side * .37, 2.52, .15, .37, accent);
        strip(wall, s, s + 8, x - side * .49, 4.59, .84, .51, 0x667682);
        for (const dx of [.75, 4.05]) strip(light, s, s + 8, x - dx * side, 5.76, .23, .102, 0xfff5d6);
        overhead.beam(point(s, x - side * .27, 4.51), point(s, x - side * 3.06, 7.41), .29, .51, 0xd1d5db);
      }
    }
    overhead.box(...point(s, OTHER / 2, roofY - .53), span, .34, .29, night, 0, yaw(s));
    if (!station) {
      strip(walls[-1], s - .04, s + 8.04, OTHER / 2, 3.19, .48, 6.57, 0x46515b);
      for (const x of [0, OTHER]) strip(light, s, s + 8, x - 2.31, .53, .066, .089, 0xffce86);
    }
  }
}

// Typical floor counts by station district, not proposed zoning maxima.
const redmondLevels = {
  redmond: [1, 2, 2, 3, 4, 5, 6, 6, 7],
  marymoor: [1, 1, 2, 3, 5, 5, 5, 6],
  campus: [3, 4, 4, 4, 5],
  overlake: [1, 2, 2, 4, 5, 6, 6, 7]
};

const roofCaps = { lynnwood: 11, federal: 11, industry: 10, stadium: 10, city: 35, airport: 42, spring: 42 };

function streetBlock(b, buildings, route, terrain, side, s, junctions, overpasses) {
  const { area } = terrain;
  const out = route.reverse ? -side : side;
  const chainage = Math.floor(route.geo.outbound(s + 4) / 8) * 8 + 4;
  if (inAirport(route, s + 4)) return;
  const marker = route.geo.outbound(s+28);
  if ((out > 0 && Math.abs(marker-2116)<23) ||
      (route.line === 1 && out < 0 && Math.abs(marker-10694)<23)) return;
  // The district's rail yard and ramps take the place of generic lots.
  if (route.line === 2 && ((out > 0 && chainage >= 4870 && chainage < 5144) ||
    Math.abs(chainage - 5111) < 19)) return;
  if (route.line === 1 && (out > 0 ? chainage >= 4870 && chainage < 5456 :
    chainage >= 5016 && chainage < 5330)) return;
  const at = route.geo.outbound(chainage);
  const r = random(Math.imul(Math.round(chainage / 8), 15485863) + out * 893287);
  const site = (u, height = 0) => groundPoint(at, MID + side * u, STREET_Y + height);
  const [edge, block, back] = route.geo.surfaceAt(at, side);
  const kind = frontage(route, at, side);
  const highway = expressway(route,at);
  const path = out < 0 ? trail520(route,at,highway) : null;
  const trail = path === null ? null : Math.abs(path);
  const room = (u, radius) => {
    if (trail !== null && Math.abs(u-trail)<radius+2.1) return false;
    if (junctions.some(j => j.frontage && Math.abs(j.s-at) < 26+radius &&
      Math.abs(side*u-j.frontage) < 6+radius)) return false;
    const [x,,z] = site(u);
    if (overpasses.some(road => road.occupies(x,z,radius))) return false;
    if (belowTechnologyBridge(route, at, side * u, radius)) return false;
    if (route.line === 2 && chainage > 4800 && chainage < 5400 &&
      overFreeway(site(u), downtownFreeway(route), radius * 1.4)) return false;
    for (const offset of [-radius, 0, radius]) {
      const road = expressway(route, at + offset);
      if (road && Math.abs(side * u - road.offset) < road.edge + radius + .5) return false;
      if (riverAt(route, at + offset)) return false;
    }
    return true;
  };
  if (riverAt(route, at)) return;
  const field = route.line === 2 && out > 0 && Math.abs(route.geo.outbound(at+24) - 9612) < 38;
  const freight = route.line === 1 && out > 0 && chainage >= 5540 && chainage < 5712;
  if (freight) freightYard(b, route, s);
  if (route.stops.some(st => !st.underground && Math.abs(at-st.s+24) < (st.name === 'Spring District' ? 122 : 72))) return;
  const plant = (u, cell, scale) => {
    if (cell[3] === 'water' || r() > .06 + cell[0] * .014 || !room(u, 1.35)) return;
    const evergreen = r() < (cell[0] > 44 ? .73 : .37);
    const h = scale * (5 + r() * (evergreen ? 12 : 6));
    const x = u + r() * 1.7 - .85;
    if (trail !== null && Math.abs(x-trail)<1.6+h*.4) return;
    (evergreen ? fir : tree)(b, ...site(x), h, r());
    if (r() < .47) shrub(b,...site(x+.91,.56),1.36,.99,1.69);
  };
  // Use an independent seed so adding understory never moves the
  // buildings or changes the neighborhood on a return journey.
  const garden = random(chainage*3571 + out*1987);
  if (!terrain.station && !terrain.overpass && !terrain.cut && !freight && !field &&
    !['city','industry','stadium'].includes(area) && kind !== 'median') {
    const bank = kind === 'bank', forest = edge[0] > 28 || block[0] > 43;
    if (room(8.8,1.75)) for (let j = 0; j < (forest ? 10 : 4); j++) {
      const u = 7.5 + garden()*2.28, a = at + (garden()-.5)*8;
      verge(b,...groundPoint(a,MID+side*u,Math.min(STREET_Y,route.height(a)-.31)),garden());
    }
    if (bank && room(13,3.5) && (forest || garden() < .48)) {
      const h = .86+garden()*1.38;
      shrub(b,...site(13,.44*h),2.1,h,3.69,garden()<.24);
      for (let j = 0; j < 4; j++) {
        const size = .33+garden()*.99;
        stone(b,...groundPoint(at+garden()*7-3.5,MID+side*(10.82+garden()*1.9),STREET_Y-.09),size,garden());
      }
    }
    if (forest && !terrain.elevated && edge[0] > 34 && room(9.24,1.66))
      shrub(b,...site(9.24,.34),1.08,.89,2.32);
    if (forest && room(25,2.6)) {
      for (let j = 0; j < 3; j++) {
        const v = groundPoint(at+(garden()-.5)*8,MID+side*(23.62+garden()*2.8),STREET_Y);
        if (j === 0) (garden()<.56 ? fir : tree)(b,...v,6.8+garden()*8,garden());
        else shrub(b,v[0],v[1]+.4,v[2],1.65,1+garden(),2.44,garden()<.2);
      }
    }
  }
  if (kind === 'bank') {
    plant(14, edge, .92);
    plant(19, block, 1);
  }
  if (kind === 'freeway' && !terrain.station && !terrain.overpass && !field && !terrain.cut) {
    if (highway && !highway.split && Math.abs(highway.offset)-highway.edge > 12 && room(9.19,2.11)) {
      if (garden() < .77) shrub(b,...site(9.19,.51),1.53,.76+garden(),3.76,garden()<.14);
      for (const dz of [-2.1,2.6]) verge(b,...groundPoint(at+dz,MID+side*8.23,STREET_Y),garden());
    }
  }
  if (trail !== null && room(trail+5.13,2.6)) {
    shrub(b,...site(trail+5.13,.62),2.12,1.22,3.84);
    if (garden() < .69) fir(b,...site(trail+5.41),6+garden()*7,garden());
  }
  if (!freight) plant(23.4, block, .86);
  if (!field) plant(46, block, 1);
  plant(65.3, back, 1.21);
  if (field) return;
  if ((chainage - 12) % 24 || junctions.some(j => Math.abs(j.s - at) < 18)) return;
  const office = ['bellevue', 'spring', 'wilburton', 'airport', 'eastMain'].includes(area);
  const [count, small, ...heights] = route.geo.roofsAt(at, side);
  for (const far of [false, true]) {
    const cell = far ? back : block;
    const [trees, paved, roofs, use] = cell;
    const u = far ? 57 : freight ? 42 : 36;
    if (!room(u, far ? 9 : 10) || use === 'water') continue;
    if (['park', 'wood', 'marsh', 'pitch', 'open'].includes(use)) {
      if (trees > 28) for (const dx of [-4, 0, 4]) plant(u + dx, cell, 1.05);
      continue;
    }
    const pos = site(u);
    if (!far && (use === 'lot' || (paved > 72 && roofs < 5 && r() < .74))) {
      buildings.lot(...pos, yaw(at), r);
      continue;
    }
    if (out > 0 && (area === 'stadium' || area === 'airport')) continue;
    const dense = Math.min(1, roofs / 21 + .22);
    if (r() > dense && !redmondLevels[area]) {
      if (trees > 24) plant(u, cell, 1.2);
      continue;
    }
    if (redmondLevels[area]) {
      if (area === 'marymoor' && roofs < 5) continue;
      const levels = area === 'redmond' && out < 0 ? [1, 2, 2, 3, 4] : redmondLevels[area];
      const floors = Math.max(1, levels[Math.floor(r() * levels.length)] - (far ? 1 : 0));
      const glass = area === 'campus' || (area === 'overlake' && out < 0 && floors <= 5);
      buildings.lowRise(...pos, yaw(at), far ? 13 : 16, 15 + r() * 5, floors, glass, r());
      continue;
    }
    if (!count) continue;
    const pick = r() - (far ? .18 : 0);
    const sample = heights[pick < .22 ? 0 : pick < .61 ? 1 : pick < .91 ? 2 : 3];
    const roof = Math.min(roofCaps[area] ?? 26, Math.max(3.5, sample));
    if (use === 'works' && roof <= 11) {
      buildings.warehouse(...pos, yaw(at), side, roof, r);
    } else if (roof < 8.8 && (use === 'homes' || (use === 'mixed' && r() * 100 < small))) {
      buildings.house(...pos, yaw(at), roof, r());
    } else if (roof > 55) {
      buildings.tower(...pos, 15, roof / 1.07, 16, r());
    } else {
      const floors = Math.max(1, Math.round((roof - .7) / (office ? 3.65 : 3.14)));
      buildings.lowRise(...pos, yaw(at), far ? 12 : 16 + 3 * r(), far ? 14 : 16 + 5 * r(), floors, office, r(), roof);
    }
  }
}

function neighborhood(root, route, start, junctions, ground, guides, overpasses) {
  const b = new Parts(root, masonry, true);
  const deck = new Parts(root, bridge, true);
  const bed = new Parts(root, ballast), rails = new Parts(root,railSteel);
  const wires = group(root);
  wires.name = 'ceiling';
  const top = new Parts(wires);
  const light = new Parts(wires, unlit);
  const walls = {};
  for (const side of [-1, 1]) {
    const wall = group(root);
    wall.name = `wall${side}`;
    walls[side] = new Parts(wall, masonry);
  }
  const buildings = [new Buildings(stationCover(root)),new Buildings(stationCover(root))];
  const land = [];
  const pavement = roadSurface(root, route, start, start + CHUNK, junctions, land, overpasses);
  if (land.length) ground.drape(pavement, null, land);
  else if (pavement) surfaceFinish(pavement.material, 'asphalt');
  localFeatures(b, route, start, start + CHUNK, guides, junctions);
  if (route.line === 1) airportSwitches(b, route, start, start + CHUNK);
  for (let s = start; s < start + CHUNK; s += 8) {
    const terrain = terrainAt(route, s + 4);
    const { area } = terrain;
    const crossing = junctions.find(j => Math.abs(j.s - s - 4) <= (j.freeway ? 18 : 11));
    const overhead = overpasses.find(o => Math.abs(o.s-s-4) < o.half+7);
    tracks(b, deck, bed, rails, top, light, walls, terrain, s, crossing, route, overhead);
    if (area === 'tunnel') {
      const marker = route.geo.outbound(s+28);
      if (!terrain.station && !inBellevue(route,s+4)) {
        if (expressway(route,s+4)) highwayDetails(b,route,s,false,guides,overhead);
        // Only the exterior visible from a portal, never the deep stops.
        if (!crossing && (marker < 2250 || marker > 5050) &&
            (terrainAt(route,s-108).area !== 'tunnel' || terrainAt(route,s+116).area !== 'tunnel')) {
          for (const side of [-1,1]) {
            streetBlock(b,buildings[side>0 ? 0 : 1],route,terrain,side,s,junctions,overpasses);
          }
        }
      }
      const entrance = terrainAt(route, s - 4).area !== 'tunnel';
      if (entrance || terrainAt(route, s + 12).area !== 'tunnel') {
        const portal = entrance ? s : s + 8;
        if (inBellevue(route, portal)) {
          bellevuePortal(top, walls, portal, entrance, route);
          continue;
        }
        const edge = terrain.station ? 6.13 : 3.27;
        if (!terrain.station && (marker < 2250 || marker > 5050)) {
          const h = route.height(portal);
          const direction = entrance ? 1 : -1;
          const fill = new Parts(stationCover(root),masonry,true);
          // Anchor the portal in planted retaining cheeks on either side
          // of the abutment, including on the elevated Beacon Hill approach.
          for (const side of [-1,1]) {
            const x = MID+side*8.96;
            for (let i=0; i<6; i++) {
              const a = portal+direction*(i*4+1.84);
              const top = Math.max(.62,route.height(a)+6.41-i*.59);
              fill.box(...groundPoint(a,x,(top-1.32)/2),3.76,top+1.32,4.71,concrete,0,yaw(a));
              fill.box(...groundPoint(a,x,top+.1),3.83,.22,4.78,0x717f56,0,yaw(a));
              shrub(fill,...groundPoint(a,x,top+.68),1.85,1.23,2.49,i%3===0);
            }
            if (h > 0) fill.box(...groundPoint(portal,x,h/2-.39),3.61,h+.98,2.62,concrete,0,yaw(portal));
          }
          fill.finish();
        }
        top.box(...point(portal, OTHER / 2, 8.62), 29, 4.01, 2.35, 0x7c868d, 0, yaw(portal));
        const width = 7.5 - edge;
        for (const side of [-1, 1]) {
          const x = side === 1 ? edge : OTHER - edge;
          walls[side].box(...point(portal, x + width * side / 2, 3.15), width, 7.56, 2.31, concrete, 0, yaw(portal));
          walls[side].box(...point(portal, x + .2 * side, 3), .53, 6.5, 2.43, steel, 0, yaw(portal));
        }
      }
      continue;
    }
    if (inBellevue(route, s + 4)) continue;
    highwayDetails(b, route, s, area === 'lake', guides, overhead);
    if (riverAt(route,s+1) || riverAt(route,s+7)) riverBridge(deck,route,s);
    if (area === 'lake') {
      // The western crossing floats on caissons. The shorter East Channel
      // crossing rests on piers rather than floating on a second pontoon.
      const floating = route.geo.outbound(s+4) < 6000;
      for (const k of [-1,1]) {
        const x = MID+k*13;
        strip(deck,s,s+8,x,-1.58,25.78,.68,0xb4bcc4);
        if (floating) {
          strip(deck,s,s+8,x,-2.61,24.7,1.78,0x848580);
          strip(deck,s,s+8,x,-3.23,24.74,.27,0x4a5050);
          if (s%32 === 0) deck.box(...point(s,x,-2.54),24.77,1.47,.091,0x39454a,0,yaw(s));
        } else if (s%24 === 0) {
          deck.cyl(...point(s,x,-2.69),1.09,1.76,0x9ba8a9);
          deck.box(...point(s,x,-2.03),18.1,.64,2.39,concrete,0,yaw(s));
        }
      }
      continue;
    }
    if (!crossing && !overhead && !inAirport(route,s+4)) corridorDetails(b,route,s,terrain);
    for (const side of [1, -1]) {
      if (crossing) continue;
      if (!overhead) roadFurniture(b, side, s, frontage(route, s + 4, side));
      streetBlock(b, buildings[side > 0 ? 0 : 1], route, terrain, side, s, junctions, overpasses);
    }
  }
  b.finish();
  deck.finish();
  bed.finish();
  rails.finish();
  top.finish();
  light.finish();
  for (const wall of Object.values(walls)) wall.finish();
  buildings.forEach(row => row.finish());
}

function station(root, st, route, index) {
  const b = new Parts(root, masonry, true);
  const roof = group(root);
  const up = new Parts(roof, lit, true), windows = new Parts(roof, glass);
  const accent = [0x04868e, 0xe5984b, 0x467aa4, 0x5a9682, 0x9f5272, 0xb85236][st.id % 6];
  const side = st.side;
  const platforms = side < 0 ? [MID] : [3.485, OTHER - 3.485];
  const airport = route.line === 1 && st.code >= 63 && st.code <= 65;
  const bellevue = bellevueStop(route, st);
  let district;
  roof.name = airport ? 'station-cover' : 'cutaway';
  if (st.ramp) district = technologyBridge(root, route, st.ramp);
  const name = stationSigns(root, roof, b, up, st, route, platforms, airport || bellevue);
  if (airport) airportPlatform(root, roof, route, st, name);
  else if (bellevue) bellevuePlatform(root, route, st, name);
  else if (!st.underground) {
    const frame = stationFrame(root, route, st);
    stationArchitecture(frame,route,st,name,st.level === 'Elevated' ? entranceIcon() : null);
    if (st.name !== 'Stadium') district = stationSite(frame,route,st) ?? district;
  }
  for (const x of platforms) {
    const dir = x > 0 ? 1 : -1;
    for (let s = st.s - 64; s < st.s + 16; s += 8) {
      const run = (xx, y, w, h, c) => strip(b, s - .014, s + 8.014, xx, y, w, h, c);
      run(x, -.11, 3.84, 1.23, concrete);
      run(x, .496, 3.87, .054, 0xd0cabc);
      for (const edge of [-1, 1]) {
        run(x + edge * 1.72, .535, .355, .04, yellow);
        run(x + edge * 1.472, .535, .061, .026, 0xeee9df);
      }
      b.box(...point(s, x, .528), 3.16, .013, .041, steel, 0, yaw(s));
      if (st.name === 'Stadium' || st.name === 'SODO') run(x+.33,.526,1.45,.013,0xaa7464);
      if (!st.underground) continue;
      const outer = x + dir * .87;
      up.box(...point(s, outer, 2.44), .216, 3.84, .3, steel, 0, yaw(s));
      up.box(...point(s, outer, 1.02), .29, 1, .37, accent, 0, yaw(s));
      up.beam(point(s, outer, 3.35), point(s, x - dir * 1.33, 4.21), .129, .203, steel);
      strip(up, s, s + 8, x - .8 * dir, 4.221, .22, .083, 0xfffbe1);
      if (side > 0) {
        run(x + dir * 1.86, 1.45, .071, .079, steel);
        windows.box(...point(s + 4, x + dir * 1.78, 1.7), .063, 2.27, 7.89, 0xaed2e9, 0, yaw(s + 4));
      }
      if ((s - st.s) % 16 === 0) {
        b.box(...point(s + 5.5, outer, .977), .54, .138, 2.56, 0x55778a, 0, yaw(s + 5.5));
        for (const k of [-1, 1]) b.box(...point(s + 5.5 + k, outer, .743), .38, .441, .123, steel);
      }
    }
  }
  const markers = group(root);
  markers.name = 'stop-zone';
  const art = new Parts(markers, unlit);
  for (const side of [-1, 1]) {
    for (let z = -ZONE; z <= ZONE; z += 2)
      art.cyl(...point(st.s + z, side * 1.23, -.059), .112, .034, 0x55e5ad);
    for (const k of [-1, 1])
      art.beam(point(st.s + .37 * k, side * 1.44, -.041), point(st.s, side * 1.02, -.041), .146, .035, 0xb0ffe2);
  }
  if (index === route.stops.length - 1) {
    b.box(...point(st.s + 16, 0, .764), 2.35, .46, .274, 0xc63323);
    for (const dx of [-.77, .77]) b.box(...point(st.s + 16, dx, .39), .255, .87, .253, steel);
  }
  b.finish();
  art.finish();
  up.finish();
  windows.finish();
  return district;
}

function speedSign(root, b, s, limit) {
  const sign = place(group(root), s, 1.84, 2.07);
  b.cyl(...point(s, 1.84, 1.03), .038, 2.16, night);
  b.box(...point(s, 1.84, 2.07), .71, .775, .098, night, 0, yaw(s));
  panel(sign, print(limit, '#142638', '#fdf8e6', 150, 150), 0, 0, .059, .636, .705);
}

function switchIndicator(root, head, leg, route) {
  const s = leg.signal, moving = group(root), blades = new Parts(moving);
  for (const x of [-.57, .57]) {
    blades.beam(point(s + 1, x, .017), point(s + 6, x + .13, .017), .09, .079, 0xcbd6da);
  }
  blades.beam(point(s + 2, -.91, -.028), point(s + 2, .91, -.028), .093, .077, yellow);
  blades.finish();
  const stop = panel(head, print('STOP', '#fff', '#b52128', 480, 115), .91, 1.19, .15, 2.4, .58);
  const branch = panel(head, print(`${route.line}  ${route.line === 1 ? 'Stadium' : 'Judkins Park'}`,
    '#fff', route.color, 480, 115), .91, 1.19, .15, 2.4, .58);
  return (red, fraction) => {
    stop.visible = red;
    branch.visible = !red;
    const offset = .15 * (red ? 1 - 2 * fraction : -1);
    moving.position.set(Math.cos(yaw(s)) * offset, 0, -Math.sin(yaw(s)) * offset);
  };
}

function signals(root, leg, route) {
  const b = new Parts(root);
  speedSign(root, b, leg.start + 25, leg.limit);
  speedSign(root, b, leg.slowAt, 25);
  const s = leg.signal;
  const head = place(group(root), s, 1.916, 2.93);
  const indicator = leg.hazard === 'switch' ? switchIndicator(root, head, leg, route) : null;
  b.cyl(...point(s, 1.916, 1.18), .084, 2.88, steel);
  b.box(...point(s, 1.916, 2.93), .64, 1.49, .28, 0x12202a, 0, yaw(s));
  const lamps = [];
  for (let i = 0; i < 3; i++) {
    const lens = new T.Mesh(new T.CircleGeometry(indicator ? .206 : .158, 16), new T.MeshBasicMaterial({ color: 0x29384b }));
    lens.position.set(0, .46 - i * .46, .156);
    head.add(lens);
    lamps.push(lens);
  }
  if (indicator) {
    b.box(...point(s, 2.826, 4.12), 2.47, .66, .25, night, 0, yaw(s));
    b.box(...point(s + 2, 1.68, .087), .57, .38, 1.05, 0xe1a22b, 0, yaw(s));
  }
  if (leg.hazard) {
    const marker = indicator ? leg.stopAt : s;
    b.box(...point(marker, 0, .063), 2.75, .033, .253, 0xffdb7b, 0, yaw(marker));
  }
  b.finish();
  return (red, fraction) => {
    lamps[0].material.color.set(red ? 0xff251b : 0x461d29);
    lamps[2].material.color.set(red ? 0x154832 : 0x4affaf);
    if (indicator) indicator(red, fraction);
  };
}

function roadTraffic(b, d, junctions) {
  const position = phase => d.s + ((phase - d.s) % 480 + 480) % 480 - 240;
  for (let i = 0; i < 32; i++) {
    const side = i % 2 ? 1 : -1, dir = i % 4 < 2 ? 1 : -1;
    const s = position(Math.floor(i / 4) * 60 + i % 4 * 15 + d.time * 11 * dir);
    const kind = frontage(d.route, s, side);
    if (kind === 'bank' || kind === 'trail' || kind === 'freeway' || terrainAt(d.route, s).area === 'tunnel') continue;
    if ((kind === 'median' && side !== dir) || (kind === 'busway' && i % 3)) continue;
    const lane = kind === 'median' ? (i % 8 < 4 ? 1 : -1) : dir;
    const lanePoint = groundPoint(s, roadCenter(side) + lane * 1.92, STREET_Y);
    const heading = yaw(s) + (dir > 0 ? 0 : PI);
    if (kind === 'busway') bus(b, ...lanePoint, heading, i % 2, 1, i);
    else vehicle(b, lanePoint, heading, i, i % 11 === 4);
  }
  for (let i = 0; i < 80; i++) {
    const dir = i % 2 ? 1 : -1, lane = Math.floor(i / 2) % 4;
    const s = position(Math.floor(i / 8) * 48 + (i * 17) % 31 + d.time * (24 - 2 * lane) * dir);
    const hwy = expressway(d.route, s);
    if (!hwy || lane >= hwy.lanes) continue;
    const x = MID + hwy.offset + dir * (hwy.median + 1 + LANE * (lane + .5));
    const heading = (dir < 0 ? PI : 0) - Math.atan(hwy.slope);
    const grade = Math.atan2(dir*(freewayDrop(d.route,s-2)-freewayDrop(d.route,s+2)),4);
    vehicle(b, groundPoint(s,x,STREET_Y-freewayDrop(d.route,s)), yaw(s)+heading,
      i+lane*5, lane > 1 && i%7 === 0, grade, 1, 32+i);
  }
  for (const j of junctions) {
    if (!j.under || Math.abs(j.s - d.s) > 180 || expressway(d.route, j.s)) continue;
    if (j.freeway) {
      const [x, , z] = j.freeway;
      for (let i = 0; i < 36; i++) {
        const k = i % 2 ? 1 : -1, lane = Math.floor(i / 2) % 3;
        const along = ((d.time * (24 - 2 * lane) + i * 9 + lane * 15) % 312 - 156) * k;
        vehicle(b, [x - k * (2.4 + 3.6 * lane), STREET_Y + .115, z + 52 + along],
          k > 0 ? PI : 0, i + Math.floor(i / 6), i % 13 === 0, 0, 1, 112+i);
      }
    } else for (const k of [-1, 1]) {
      const s = j.s - k * 2;
      const x = MID + ((d.time * (7 + k) + j.s * 1.53 + k * 14 + 11000) % 100 - 50) * k;
      vehicle(b, groundPoint(s, x, STREET_Y), yaw(s) - k * PI / 2, k > 0 ? 2 : 9, false, 0, 1, 200+j.s*2+k);
    }
  }
}

const localCamera = new T.Vector3();
function districtTraffic(district, time, camera) {
  const { paths, vehicles } = district;
  const eye = district.root.worldToLocal(localCamera.copy(camera.position));
  vehicles.begin();
  for (const [lane, { root, line, length, speed, cars }] of paths.entries()) {
    if (!root.visible) continue;
    for (let i = 0; i < cars; i++) {
      const progress = (time * speed / length + (i + lane * .361) / cars) % 1;
      const segment = progress * (line.length - 1), j = Math.floor(segment);
      const a = line[j], c = line[j + 1];
      if ((a[0] - eye.x) ** 2 + (a[2] - eye.z) ** 2 > 430 ** 2) continue;
      const position = a.map((p, k) => p + (c[k] - p) * (segment - j));
      const dx = c[0] - a[0], dz = c[2] - a[2], grade = Math.atan2(c[1] - a[1], Math.hypot(dx, dz));
      const key = 100000+(district.marker ?? 0)*1000+lane*100+i;
      vehicle(vehicles, position, Math.atan2(-dx,-dz), lane + 5*i, (lane + i) % 13 === 0, grade, 1, key);
    }
  }
  vehicles.finish();
}

function obstacle(b, d) {
  const leg = d.leg;
  if (!leg?.hazard || d.junction || d.s < leg.signal - 350) return;
  const t = d.clearTime === null ? Math.max(0, d.holdTime - 1.3) : 1.7 + d.time - d.clearTime;
  if (leg.hazard === 'traffic') {
    const x = Math.min(t ** 2 * 3, 80), z = 0;
    if (t > 5) return;
    b.transform = local(leg.obstacle);
    b.box(x, .92, z, 9.8, 1.42, 2.55, 0xd75036);
    b.box(x, 2.06, z, 9.59, 1.02, 2.41, 0x203743);
    b.box(x, 2.67, z, 9.86, .213, 2.54, 0xf9f2df);
    b.box(x, 1.39, z, 9.827, .196, 2.572, 0xffe6cd);
    for (let i = -4; i <= 4; i++) b.box(x + i * 1.07, 2.031, z, .105, 1.14, 2.444, 0xebddce);
    for (const k of [-1, 1]) b.cyl(x + k * 3.2, .506, z, .515, 2.67, night, PI / 2);
    b.transform = null;
  } else {
    const s = leg.obstacle + t ** 2 * 1.96;
    if (s > leg.end - 21) return;
    vehicle(b, point(s, 0, .02), yaw(s), 7, false, 0, 1, 148);
    b.box(...point(s, 0, 2.01), 2.34, 1.33, 3.2, 0xfca21c, 0, yaw(s));
    b.box(...point(s - 1.63, 0, 2.169), 1.96, .713, .032, night, 0, yaw(s));
    for (const k of [-1, 1]) b.cyl(...point(s, k * .769, 2.85), .131, .34,
      Math.floor(d.time * 5) % 2 ? 0xffed69 : 0xe33818);
    for (let i = -2; i <= 2; i++) b.box(...point(s - 2.043, i * .37, .762), .178, .712, .038, night, 0, yaw(s), -.47);
  }
}

export class World {
  constructor(parent, route, aerial) {
    this.root = group(parent);
    this.items = new Map();
    this.route = route;
    this.junctions = intersections(route);
    this.overpasses = overheadRoads(route);
    this.guides = guideLocations(route);
    this.crossings = route.geo.sections.filter(s => s.kind === 'lake')
      .map(span => lakeCrossing(this.root,route,span,this.overpasses));
    this.traffic = new Parts(this.root, lit, true, 192);
    this.ground = new MetroGround(this.root, route, aerial, this.overpasses);
    this.landscape = new Landscape(this.root, route, this.ground);
    this.block = null;
  }

  stream(s, reach) {
    const block = Math.floor(s / CHUNK);
    if (this.block === block && this.reach === reach) return;
    this.block = block;
    this.reach = reach;
    const used = new Set();
    const need = (key, build) => {
      used.add(key);
      if (this.items.has(key)) return;
      const obj = group(this.root);
      const result = build(obj);
      const parts = obj.getObjectsByProperty('name', 'station-cover');
      if (parts.length) obj.updateMatrixWorld(true);
      const covers = parts.map(part => ({ part, bounds: new T.Box3().setFromObject(part) }));
      this.items.set(key, { obj, setSignal: typeof result === 'function' ? result : null,
        road: result?.paths ? result : null, markers: obj.getObjectByName('stop-zone'),
        roof: obj.getObjectByName('cutaway'),
        covers, ceiling: obj.getObjectByName('ceiling'),
        left: obj.getObjectByName('wall-1'), right: obj.getObjectByName('wall1') });
    };
    const start = (block - Math.max(4,reach)) * CHUNK, end = (block + Math.max(6,reach+1)) * CHUNK;
    for (let c = start; c < end; c += CHUNK)
      need(`world${c}`, o => neighborhood(o, this.route, c,
        this.junctions.filter(j => j.s > c - 36 && j.s < c + CHUNK + 36), this.ground, this.guides,
        this.overpasses.filter(j => Math.abs(j.s-c-CHUNK/2) < (j.extent ?? 132)+CHUNK/2)));
    for (const crossing of this.overpasses) {
      const buffer = crossing.extent ?? 132;
      if (crossing.s < start-buffer || crossing.s >= end+buffer) continue;
      need(`bridge${crossing.marker}`, o => {
        const district = roadBridge(o,this.route,crossing);
        bridgeSigns(crossing,district);
        return district;
      });
    }
    this.route.stops.forEach((st, i) => {
      const margin = st.ramp ? 245 : st.name === 'Spring District' ? 145 : 78;
      if (st.s-24+margin > start && st.s-24-margin < end) need(`stop${i}`, o => station(o, st, this.route, i));
    });
    this.route.legs.forEach((leg, i) => {
      if (leg.end > start && leg.start < end) need(`signal${i}`, o => signals(o, leg, this.route));
    });
    for (const [key, item] of this.items) if (!used.has(key)) {
      dispose(item.obj);
      this.items.delete(key);
    }
  }

  update(d, mode, enclosed, cameraSide, underground, camera, far) {
    // Fog is measured along the view axis, not radial distance. Load the
    // blocks in the corners of wide views, including when looking behind.
    const corner = Math.tan(camera.fov * PI/360) * Math.hypot(camera.aspect, 1);
    const range = enclosed ? 0 : far * Math.hypot(1,corner);
    const orbit = mode === 3 && !enclosed;
    const offset = orbit ? camera.position.distanceTo(localCamera.set(...point(d.s))) : 0;
    this.stream(d.s, orbit ? Math.ceil((range+offset)/CHUNK) : 0);
    this.ground.update(camera.position,range);
    const shore = orbit ? range+offset : 240;
    for (const {start,end,root} of this.crossings)
      root.visible = !enclosed && d.s >= start-shore && d.s <= end+shore;
    const nearby = nearBellevue(d.route, d.s);
    this.ground.mesh.visible = !(nearby && enclosed);
    const portal = mode === 3 && nearby && (underground || terrainAt(d.route, d.s).area === 'tunnel');
    const exposeTunnel = mode === 3 && (!inBellevue(d.route, d.s) || portal);
    const target = this.items.get(`stop${d.next}`);
    for (const item of this.items.values()) {
      if (item.markers) item.markers.visible = item === target;
      if (item.roof) item.roof.visible = mode === 0 || mode === 2;
      for (const { part } of item.covers) part.visible = !portal;
      if (item.ceiling) item.ceiling.visible = !exposeTunnel;
      if (item.left) item.left.visible = !exposeTunnel || cameraSide >= 0;
      if (item.right) item.right.visible = !exposeTunnel || cameraSide <= 0;
    }
    this.route.legs.forEach((leg, i) => {
      const setSignal = this.items.get(`signal${i}`)?.setSignal;
      if (!setSignal) return;
      const red = leg.hazard && (i + 1 > d.next || (d.leg === leg && d.red));
      setSignal(red, d.leg === leg ? d.holdTime / SIGNAL_HOLD : 0);
    });
    const b = this.traffic;
    b.begin();
    roadTraffic(b, d, this.junctions);
    obstacle(b, d);
    b.finish();
    this.landscape.update(d,enclosed,underground,orbit ? range+offset : 0);
    if (mode !== 0 && mode !== 2) this.landscape.cutaway(camera, d.s, this.items, mode);
    for (const { road } of this.items.values()) {
      if (road?.root.visible && !enclosed) districtTraffic(road,d.time,camera);
    }
    const district = this.landscape.airport ?? this.landscape.bellevue;
    if (this.landscape.root.visible && district?.root.visible) districtTraffic(district, d.time, camera);
  }
}
