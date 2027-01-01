import * as T from 'three';
import { APPROACH_LIMIT, SIGNAL_HOLD, ZONE, stopZone } from './drive.js';
import { terrainAt, trackStep } from './routes.js';
import { opposingTraffic } from './train.js';
import { bellevueStop, inAirport, inBellevue, nearBellevue } from './geography.js';
import { airportPlatform } from './airport-stations.js';
import { airportPierGap, airportSwitches } from './airport-roads.js';
import { bellevuePlatform, bellevuePortal } from './bellevue-stations.js';
import { CONTACT_HEIGHT, PI, Parts, dispose, faces, groundPoint, group, keep, lit, panel, place, point, print, random,
  roundedOutline, texture, trackStrip as strip, unlit, yaw } from './gfx.js';
import { Buildings, lakeCrossing, mast, riverBend } from './scenery.js';
import { fir, shrub, stone, tree, verge } from './vegetation.js';
import { bus, trafficFleet, workCar } from './vehicles.js';
import { Landscape } from './landscape.js';
import { pointBlades, stadiumTurnout } from './junction.js';
import { MetroGround } from './metro.js';
import { frontagePlot } from './blocks.js';
import { asphalt, ballast, bridge, masonry, platformDeck, platformEdge, railRust, railSteel, surfaceFinish, tactile } from './surfaces.js';
import { asphalt as roadColor } from './pavement.js';
import { entranceIcon, stationSigns } from './signs.js';
import { highwayFont } from './road-guides.js';
import { railSignal } from './rail-signal.js';
import { stationCover, stationFrame } from './district-roads.js';
import { stationArchitecture } from './station-architecture.js';
import { platformEquipment } from './station-details.js';
import { stationSite } from './station-sites.js';
import { undergroundStation } from './underground.js';
import { tunnelRuns } from './tunnel.js';
import { buildBusBase } from './bus-bases.js';
import { bridgeSigns, overheadRoads, roadBridge } from './overpasses.js';
import { buildExtensionRoad } from './extension-roads.js';
import { buildExtensionBlock } from './extension-blocks.js';
import { EAST_CHANNEL, GUIDEWAY, LAKE_BELLEVUE, LANE, MID, OTHER, RIZAL, SOUTH_BELLEVUE, SPRING, STREET_Y, SURREY_TURN,
  downtownFreeway, expressway, freewayDrop, frontage, intersections, opposingPoint, overFreeway,
  riverAt, roadCenter, roadSurface, trail520 } from './roads.js';
import { corridorDetails, freightYard, guideLocations, highwayDetails, localFeatures, riverBridge, roadFurniture } from './wayside.js';
import { belowTechnologyBridge, technologyBridge } from './technology.js';

const CHUNK = 96;
const steel = 0x536879, concrete = 0xa0acb0, night = 0x192e40, yellow = 0xf6bf38;
const frame = new T.Object3D();
function local(s) {
  frame.rotation.x = 0;
  place(frame, s);
  frame.updateMatrix();
  return frame.matrix;
}

function viaduct(deck, s, station, height, route, bellevue, crossing, opposite) {
  const center = OTHER / 2;
  const baker = station?.name === 'Mount Baker';
  const star = station?.name === 'Star Lake';
  const wings = station?.side === 1 && !baker;
  const width = wings ? 18.1 : GUIDEWAY.width;
  const split = (bellevue && !station) || opposite !== point;
  if (!split) strip(deck, s, s + 8, center, -.694, width, .93, 0xb2bdc5);
  for (const side of [-1, 1]) {
    const along = side > 0 ? point : opposite;
    const run = (x, y, w, h, c) => strip(deck, s, s + 8, x, y, w, h, c, along);
    const trackX = side > 0 ? 0 : OTHER, edge = center + side * (width / 2 - GUIDEWAY.railInset);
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
    // Mount Baker carries the platforms on its own beams. Join the
    // approach parapets to the exact platform ends, even mid-span.
    if (baker) {
      const a = s < station.s-24 ? s : Math.max(s,station.s+16);
      const c = s < station.s-24 ? Math.min(s+8,station.s-64) : s+8;
      if (a<c) strip(deck,a,c,edge,.39,.235,1.26,concrete);
      continue;
    }
    // Star Lake has its own edge rail with gaps at the ramps, lifts and stairs.
    if (star) continue;
    const floor = wings ? .515 : -.13;
    run(edge, floor, .24, .23, 0xd5d9d6);
    const drain = edge+side*.165;
    run(drain,-.82,.118,.117,0x5c666b);
    deck.box(...along(s,drain,-.815),.16,.18,.11,0x969b9d,0,yaw(s));
    if (s%24 === 0) {
      deck.box(...along(s,edge,-.69),.389,.932,.049,0x404649,0,yaw(s));
      deck.box(...along(s+.29,drain,-.44),.084,.22,.34,0x777d7a,0,yaw(s));
    }
    for (const y of [.45, .79, 1.12]) run(edge, floor + y, .057, .055, y > 1 ? 0x40576b : 0x8597a4);
    for (let j = 0; j < 8; j += 2) {
      deck.box(...along(s + j, edge, floor + .56), .075, 1.16, .078, steel, 0, yaw(s + j));
      deck.box(...along(s + j, edge, floor + .15), .165, .116, .181, 0x4f5e63, 0, yaw(s+j));
    }
    deck.box(...along(s, edge, floor + .94), .094, .19, .098, yellow, 0, yaw(s));
  }
  if (split || bellevue || baker || star || station?.name==='Federal Way Downtown' || station?.name==='Downtown Redmond' ||
      station?.name==='Angle Lake' || s % 24 !== 0 || height < 3.4 || airportPierGap(route, s) || riverAt(route,s)) return;
  if (crossing?.under && Math.abs(s - crossing.s) < (crossing.wide ? 12 : 8)) return;
  if (route.line === 2 && overFreeway(groundPoint(s, center), downtownFreeway(route), 3)) return;
  if (route.line === 2 && (Math.abs(route.geo.outbound(s)-6517) < 25 ||
      SOUTH_BELLEVUE.entries.some(([,z]) => Math.abs(route.geo.outbound(s+24)-SOUTH_BELLEVUE.center-z)<8))) return;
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

function channelDeck(deck,route,s,length) {
  const north = route.reverse ? 1 : -1;
  const offset = u => MID+north*u;
  // A beam bridge on paired concrete columns, with a separate deck for
  // westbound traffic and the I-90 Trail. Neither span floats on pontoons.
  for (const [a,b] of EAST_CHANNEL.spans) {
    const center = (a+b)/2, width = b-a;
    for (const u of [a+.49,b-.49]) {
      const at = t => groundPoint(t,offset(u),EAST_CHANNEL.soffit-freewayDrop(route,t));
      for (let j=0; j<length; j+=2) deck.beam(at(s+j),at(s+j+2),.64,.52,0x505963);
    }
    if (s%24) continue;
    const cap = EAST_CHANNEL.soffit-.41-freewayDrop(route,s), foot = EAST_CHANNEL.water-.63;
    deck.box(...point(s,offset(center),cap),width-1.15,1.06,2.52,concrete,0,yaw(s));
    for (const u of [a+2.35,b-2.35])
      deck.box(...point(s,offset(u),(cap+foot)/2),1.82,cap-foot,2.18,0xb5bebc,0,yaw(s));
  }
}

function channelPortal(b) {
  b.box(MID,7.21,0,11.72,.23,.24,0xabb4b6);
  for (const k of [-1,1]) {
    const x = MID+k*5.68, rail = k>0 ? 0 : OTHER;
    b.box(x,3.48,0,.23,7.35,.24,0x929fa6);
    b.box(x,.19,0,.42,.73,.42,concrete);
    b.beam([x,6.15,0],[x-k*.97,7.16,0],.15,.16,steel);
    b.rod([rail,7.18,0],[rail,6.17,0],.034,steel);
    b.rod([x,6.09,0],[rail,5.57,0],.036,steel);
    for (let i=0; i<4; i++) b.cyl(rail,6.31+i*.062,0,.087,.042,0x3a464b);
  }
}

// Offset the two rails and deck edges along their own normal. Offsetting
// along the cab's normal would narrow the gauge as the tracks diverge.
function otherDeck(route) {
  const axis = (s,h=0) => opposingPoint(route,s,route.height(s)+h);
  return (s,x,h) => {
    const p = axis(s,h);
    if (x === OTHER) return p;
    const [a,,b] = axis(s-1), [c,,d] = axis(s+1);
    const scale = (x-OTHER) / Math.hypot(d-b,c-a);
    p[0] -= (d-b)*scale;
    p[2] += (c-a)*scale;
    return p;
  };
}

function tracks(body, deck, bed, rails, walls, terrain, s, crossing, route, overpass, length) {
  const { area, station, elevated, flyover, cut, eastChannel } = terrain;
  const height = route.height(s);
  const at = route.geo.outbound(s + length/2);
  const sodo = route.line === 1 && area !== 'tunnel' && at >= 5020 && at < 5192;
  const busTunnel = station?.underground && station.side === 1;
  const raisedIsland = station?.name === 'South Bellevue' || station?.name === 'Wilburton';
  const paved = busTunnel || (route.line === 1 && !elevated && at >= 6570 && at < 7680) ||
    station?.level === 'At grade' && (station.area === 'street' || station.name === 'SODO');
  const run = (x, y, w, h, c) => strip(body, s - .025, s + length + .025, x, y, w, h, c);
  const approach = route.line===2 && at>6380 && at<6560;
  const split = route.geo.track.gap(s) || route.geo.track.gap(s+length);
  const opposite = split ? otherDeck(route) : point;
  if ((elevated || approach) && area !== 'lake') viaduct(deck, s, station, height, route, flyover, crossing, opposite);
  else if (split) {
    // Keep each foundation inside the ballast until the ramps clear
    // the two ground tracks. A full-width slab buries the inner rails.
    run(0, -.71, 3.48, .97, 0x575c63);
    strip(body, s, s + length, OTHER, -.71, 3.48, .97, 0x575c63, opposite);
  } else run(OTHER / 2, -.71, GUIDEWAY.width, .97, elevated ? 0x939fa9 : 0x575c63);
  if (!elevated && !split && height > .7) {
    const depth = height + .8;
    run(OTHER / 2, -.8 - depth / 2, 11.41, depth, 0x8e9da3);
  }
  if (busTunnel) run(MID,-.17,10.37,.22,0x787570);
  for (const x of [0, OTHER]) {
    const along = x === 0 ? point : opposite;
    if (sodo || paved) {
      run(x, -.134, 3.43, .183, 0xb7a38a);
      run(x, -.067, 1.35, .064, 0x99816d);
      for (let j = 0; j < 8; j += 2) {
        body.box(...point(s + j, x, -.033), 3.42, .011, .034, 0x6c655e, 0, yaw(s + j));
        for (const k of [-1, 1]) body.box(...point(s + j + .12, x + k * .49, -.03), .085, .016, .11, steel, 0, yaw(s + j));
      }
    } else if (eastChannel || raisedIsland || station?.name === 'Mount Baker') {
      if (raisedIsland) {
        const outer = x === 0 ? 1 : -1;
        run(x,-.185,.79,.095,0xa8a9a6);
        for (const offset of [1.61,1.76,1.91]) run(x+outer*offset,-.083,.115,.114,steel);
        for (let j=0; j<length; j+=2)
          body.box(...point(s+j,x+outer*1.76,-.021),.49,.04,.095,0xaab3b5,0,yaw(s+j));
      }
      for (const k of [-1,1]) {
        const rail = x+k*.72;
        run(rail,-.174,.51,.137,0x8b8c89);
        for (let j=0; j<length; j++) body.box(...point(s+j,rail,-.097),.41,.051,.21,0x484849,0,yaw(s+j));
      }
    } else if (area !== 'tunnel' || station) {
      strip(bed,s-.025,s+length+.025,x,-.239,3.48,.07,0x706a60,along);
      for (let j = 0; j < length; j++) {
        const a = s+j;
        if (along === point) body.box(...point(a,x,-.159),2.35,.105,.266,0xabaaa4,0,yaw(a));
        else body.beam(along(a,x-1.175,-.159),along(a,x+1.175,-.159),.266,.105,0xabaaa4);
        for (const k of [-1,1]) body.box(...along(a,x+k*.72,-.098),.391,.053,.197,0x544e46,0,yaw(a));
      }
    }
    for (const rail of [x - .72, x + .72]) {
      const rust = rails.layer(railRust);
      strip(rust, s, s + length, rail, -.102, .162, .025, 0x6f6257, along);
      strip(rust, s, s + length, rail, -.058, .065, .086, 0x80695a, along);
      strip(rails, s, s + length, rail, -.01, .085, .041, 0xbac2c6, along);
    }
    // The contact wire stays with the train when Orbit cuts away a tunnel roof.
    strip(body, s, s + length, x, CONTACT_HEIGHT, .035, .031, 0x303540, along);
    if (area !== 'tunnel') {
      strip(body, s, s + length, x, 6.17, .021, .022, 0x324451, along);
      body.cyl(...along(s, x, 5.86), .013, .64, steel);
    }
  }
  if (area === 'lake') {
    for (const side of [1, -1]) {
      const edge = side === 1 ? 2.38 : OTHER - 2.38;
      run(edge, -.18, .36, .65, concrete);
      run(edge+side*.23,-.102,.074,.096,0x333f42);
      run(edge+side*.51,-.169,.18,.155,0x6a7273);
      for (let j=0; j<length; j+=4) {
        if (!eastChannel || (route.reverse ? -side : side)>0)
          body.box(...point(s+j,edge+side*2.61,-.187),4.7,.049,.047,0x545d5e,0,yaw(s+j));
        body.box(...point(s+j,edge+side*.51,-.067),.25,.051,.084,0xadb5b1,0,yaw(s+j));
      }
      for (let j = 0; j < length; j += 4) body.box(...point(s + j, edge, .49), .067, .99, .067, steel);
      for (const y of [.52, .93]) run(edge, y, .068, .069, steel);
    }
  }
  if (s % 32 === 0 && area !== 'tunnel' && !station && !crossing && !overpass) {
    const branch = sodo && stadiumTurnout(route), marker = route.geo.outbound(s);
    if ((!branch || marker<branch.toe || marker>branch.rise) && Math.abs(s-route.junction.switchAt)>6) {
      body.transform = local(s);
      if (eastChannel) channelPortal(body);
      else {
        mast(body, 2.33, route.legs.some(l => l.signal === s) ? -.67 : 0);
        if (split) {
          const [x,,z] = opposite(s,OTHER);
          const [a,,c] = opposite(s-1,OTHER), [u,,v] = opposite(s+1,OTHER);
          body.transform = new T.Matrix4().makeRotationY(Math.atan2(a-u,c-v)).setPosition(x,height,z);
          mast(body,-2.33,0,-1);
        } else mast(body, OTHER - 2.33, 0, -1);
      }
      body.transform = null;
    }
  }
  if (station?.underground) return;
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
}

// Typical floor counts by station district, not proposed zoning maxima.
const redmondLevels = {
  redmond: [1, 2, 2, 3, 4, 5, 6, 6, 7],
  marymoor: [1, 1, 2, 3, 5, 5, 5, 6],
  campus: [3, 4, 4, 4, 5],
  overlake: [1, 2, 2, 4, 5, 6, 6, 7]
};

const roofCaps = { lynnwood: 11, federal: 11, industry: 10, stadium: 10, city: 35, airport: 42, spring: 42 };

function streetBlock(b, buildings, route, terrain, side, s, junctions, exclusions) {
  const { area } = terrain;
  const out = route.reverse ? -side : side;
  const chainage = Math.floor(route.geo.outbound(s + 4) / 8) * 8 + 4;
  if (inAirport(route, s + 4)) return;
  const marker = route.geo.outbound(s+28);
  if (marker>=4832 && marker<4978) return;
  if (out<0 && marker>=1398 && marker<1600) return;
  if (route.line===1 && (marker>=5345 && marker<5710 || marker>=6770 && marker<7020 ||
      out<0 && marker>=7020 && marker<7112 || marker>=7166 && marker<7370 ||
      marker>=7548 && marker<7586)) return;
  if ((marker>=1840 && marker<2170 || marker>=490 && marker<527) && out<0) return;
  if ((out > 0 && Math.abs(marker-2116)<23) ||
      (route.line === 1 && out < 0 && Math.abs(marker-10694)<23)) return;
  // The district's rail yard and ramps take the place of generic lots.
  if (route.line === 2 && ((out > 0 && chainage >= 4870 && chainage < 5144) ||
    Math.abs(chainage - RIZAL) < 19)) return;
  if (route.line === 2 && chainage >= 6468 && marker <= SOUTH_BELLEVUE.end) return;
  if (route.line === 2 && marker>=7744 && marker<LAKE_BELLEVUE+8) return;
  if (route.line === 2 && marker >= SPRING.start-8 && marker <= SPRING.end+8) return;
  if (route.line === 1 && (out > 0 ? chainage >= 4870 && chainage < 5456 :
    chainage >= 5016 && chainage < 5330)) return;
  if (route.line === 1 && marker > (out > 0 ? 8000 : 8024) && marker < 8080) return;
  const at = route.geo.outbound(chainage);
  // The lake mesh owns the sloping banks and waterfront homes. A flat
  // lot in the last street cell otherwise hangs out over the rocks.
  const channel = route.geo.eastChannel;
  if (channel && at>channel.deckStart-18 && at<channel.deckEnd+18) return;
  const parcel = route.geo.outbound(at+24);
  const r = random(Math.imul(Math.round(parcel / 8), 15485863) + out * 893287);
  const site = (u, height = 0) => groundPoint(at, MID + side * u, STREET_Y + height);
  const [edge, block, back] = route.geo.surfaceAt(at+24, side);
  const kind = frontage(route, at, side);
  const highway = expressway(route,at);
  const path = out < 0 ? trail520(route,at,highway) : null;
  const trail = path === null ? null : Math.abs(path);
  const room = (u, radius) => {
    if (trail !== null && Math.abs(u-trail)<radius+2.1) return false;
    if (route.line===2 && out<0 && chainage>=5054 && chainage<5144 && u-radius<31) return false;
    if (route.line===2 && out<0 && parcel>=SURREY_TURN-14 && parcel<6856 && u+radius>12) return false;
    if (junctions.some(j => j.frontage && Math.abs(j.s-at) < 26+radius &&
      Math.abs(side*u-j.frontage) < 6+radius)) return false;
    const [x,,z] = site(u);
    if (exclusions.some(site => site.occupies(x,z,radius))) return false;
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
  if (route.line === 1 && out > 0 && parcel >= 9804 && parcel < 9904) return;
  const field = route.line === 2 && out > 0 && Math.abs(parcel - 9612) < 38;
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
  const garden = random(parcel*3571 + out*1987);
  if (!terrain.station && !terrain.overpass && !terrain.cut && !field &&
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
  if (kind === 'bank' && frontage(route,at-6,side)==='bank' && frontage(route,at+6,side)==='bank') {
    plant(14, edge, .92);
    plant(19, block, 1);
  }
  if (kind === 'freeway' && !terrain.station && !terrain.overpass && !field && !terrain.cut) {
    if (highway && !highway.split && Math.abs(highway.offset)-highway.edge > 12 && room(9.19,2.11)) {
      if (garden() < .77) shrub(b,...site(9.19,.51),1.53,.76+garden(),3.76,garden()<.14);
      for (const dz of [-2.1,2.6]) verge(b,...groundPoint(at+dz,MID+side*8.23,STREET_Y),garden());
    }
    if ((highway?.number === 599 || highway?.number === 520 && parcel < 8750) && out < 0) {
      // The 42nd Avenue and North Creek ramps run beside wooded slopes.
      // Leave both the shoulders and ground-level cross streets clear.
      for (let u=12; u<Math.abs(highway.offset)-highway.edge-3.5; u+=6) {
        if (!room(u,3.4)) continue;
        shrub(b,...site(u,.86),3.92,1.7,4.34,garden()<.3);
        if (garden()<.69) (garden()<.65 ? fir : tree)(b,...site(u),6+garden()*9,garden());
      }
    }
  }
  if (trail !== null && trail < 62 && room(trail+5.13,2.6)) {
    shrub(b,...site(trail+5.13,.62),2.12,1.22,3.84);
    if (garden() < .69) fir(b,...site(trail+5.41),6+garden()*7,garden());
  }
  plant(23.4, block, .86);
  if (!field) plant(46, block, 1);
  plant(65.3, back, 1.21);
  if (field) return;
  // Short commercial blocks still have an access aisle and planting
  // strip even when a whole building cannot fit beside the intersection.
  if (kind === 'street' && (block[3] === 'shops' || block[3] === 'works' || block[3] === 'lot') &&
      room(23.7,2.12)) {
    const curb = (d,u,h) => groundPoint(at+d,MID+side*u,STREET_Y+h);
    b.beam(curb(-4,22.85,.031),curb(4,22.85,.031),1.98,.075,0xb5b6ad);
    if (parcel%24===12) {
      b.layer(asphalt).beam(curb(0,20.69,.055),curb(0,27,.055),5.5,.051,roadColor);
    } else if (garden()<.71) {
      b.box(...curb(0,23.3,.16),1.65,.27,5.61,0xa3a69a,0,yaw(at));
      b.box(...curb(0,23.3,.298),1.48,.08,5.4,0x73804c,0,yaw(at));
      shrub(b,...curb(0,23.3,.61),1.29,.86,4.8);
      if (garden()<.58) tree(b,...curb(0,23.3,.35),4.86+garden()*2.25,garden());
    }
  }
  if ((chainage - 12) % 24 || junctions.some(j => Math.abs(j.s - at) < 18)) return;
  const office = ['bellevue', 'spring', 'wilburton', 'airport', 'eastMain'].includes(area);
  const [count, small, ...heights] = route.geo.roofsAt(at+24, side);
  for (const far of [false, true]) {
    const cell = far ? back : block;
    const [trees, paved, roofs, use] = cell;
    const u = far ? 57 : 36;
    const radius = far ? 9 : 10;
    if (!room(u, radius) || use === 'water') continue;
    if (['park', 'wood', 'marsh', 'pitch', 'open'].includes(use)) {
      if (trees > 28) for (const dx of [-4, 0, 4]) plant(u + dx, cell, 1.05);
      continue;
    }
    const pos = site(u);
    if (use === 'lot' || !far && paved > 72 && roofs < 5 && r() < .74) {
      buildings.lot(...pos, yaw(at), r);
      continue;
    }
    if (out > 0 && (area === 'stadium' || area === 'airport')) continue;
    const plot = frontagePlot(route,at+24,side,far ? 226 : 110);
    if (!plot && r() > roofs/21+.22 && !redmondLevels[area]) {
      if (trees > 24) plant(u, cell, 1.2);
      continue;
    }
    if (!plot && redmondLevels[area]) {
      if (area === 'marymoor' && roofs < 5) continue;
      const levels = area === 'redmond' && out < 0 ? [1, 2, 2, 3, 4] : redmondLevels[area];
      const floors = Math.max(1, levels[Math.floor(r() * levels.length)] - (far ? 1 : 0));
      const glass = area === 'campus' || (area === 'overlake' && out < 0 && floors <= 5);
      buildings.lowRise(...pos, yaw(at), far ? 13 : 16, 15 + r() * 5, floors, glass, r());
      continue;
    }
    if (!count && !plot) continue;
    const pick = r() - (far ? .18 : 0);
    const sample = heights[pick < .22 ? 0 : pick < .61 ? 1 : pick < .91 ? 2 : 3];
    const home = plot ? plot.house && use !== 'works' && use !== 'shops' :
      sample < 8.8 && (use === 'homes' || use === 'mixed' && r()*100 < small);
    const measured = plot?.h || (home ? Math.min(8.8,sample ?? 4.8+2.7*r()) : sample ?? 7);
    const roof = Math.min(roofCaps[area] ?? 26, Math.max(3.5, measured));
    const angle = yaw(at)+(plot?.turn ?? 0);
    if (plot?.kind === 'w' || use === 'works' && roof <= 11) {
      buildings.warehouse(...pos, yaw(at), side, roof, r);
    } else if (home) {
      buildings.house(...pos, angle, roof, r(), plot?.color, plot?.kind);
      if (far || !room(26,4.5)) continue;
      const entry = [pos[0]-side*4.52*Math.cos(angle),pos[1]+.024,pos[2]+side*4.52*Math.sin(angle)];
      b.beam(site(21.8,.024),entry,1.3,.048,0xbab8aa);
      for (const k of [-1,1]) {
        const along = (u,z,y) => groundPoint(at+z*k,MID+side*u,STREET_Y+y);
        b.beam(along(23.21,1.7,.44),along(23.21,9.55,.44),.11,.83,0x988475);
        for (const z of [1.7,5.6,9.55]) b.box(...along(23.21,z,.53),.18,1.07,.18,0x63584c);
        shrub(b,...along(24.36,4,.55),1.29,1.04,3.3);
        tree(b,...along(26.19,8.31,0),4.3+garden()*3.5,garden());
      }
    } else {
      const glass = plot?.kind === 'o' || office || area === 'campus';
      const floors = Math.max(1, Math.round((roof-.7)/(glass ? 3.65 : 3.14)));
      const width = Math.min(far ? 13 : 16,Math.max(9,plot ? plot.width*.63 : 16));
      const depth = Math.min(far ? 14 : 18,Math.max(10,plot ? plot.depth*.66 : 16));
      const fit = Math.min(1,2*radius/Math.hypot(width,depth));
      buildings.lowRise(...pos, angle, width*fit, depth*fit, floors, glass, r(), roof, plot?.color);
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
  const light = new Parts(wires, unlit), bores = [];
  const walls = {};
  for (const side of [-1, 1]) {
    const wall = group(root);
    wall.name = `wall${side}`;
    walls[side] = new Parts(wall, masonry);
  }
  const buildings = [new Buildings(stationCover(root)),new Buildings(stationCover(root))];
  const land = [], bank = { '-1':[], '1':[] };
  const links = ground.blocks.links.filter(link => link.s > start-36 && link.s < start+CHUNK+36);
  const streets = ground.blocks.streets.concat(ground.blocks.sites).filter(r => Math.abs(r.s-start-CHUNK/2) < r.extent+CHUNK/2);
  const exclusions = overpasses.concat(ground.blocks.bases,streets,links);
  const pavement = roadSurface(root, route, start, start + CHUNK, junctions, land, exclusions, links);
  if (land.length) ground.drape(pavement, null, land);
  else if (pavement) surfaceFinish(pavement.material, 'asphalt');
  localFeatures(b, route, start, start + CHUNK, guides, junctions);
  if (route.line === 1) airportSwitches(b, route, start, start + CHUNK);
  for (let s = start, step; s < start + CHUNK; s += step) {
    step = trackStep(route,s);
    const mid = s + step/2, terrain = terrainAt(route, mid);
    const { area } = terrain;
    const crossing = junctions.find(j => Math.abs(j.s-mid) <= (j.freeway ? 18 : j.wide ? 16 : 11));
    const overhead = overpasses.find(o => Math.abs(o.s-mid) < o.half+7);
    tracks(b, deck, bed, rails, walls, terrain, s, crossing, route, overhead,step);
    if (route.line === 1) freightYard(b, route, s);
    if (terrain.station?.underground) continue;
    if (area === 'tunnel') {
      bores.push(s);
      const marker = route.geo.outbound(s+28);
      if (marker<2470) {
        // The bore is shallow in the compressed approach. Run the bank
        // out to grade rather than exposing a tube above the neighborhood.
        strip(top,s,s+8,MID,7.07,14.58,.21,0x718458);
        for (const k of [-1,1]) {
          const edge = a => point(a,MID+k*7.12,7.09);
          const toe = a => {
            const reach = Math.max(0,Math.min(10,(route.geo.outbound(a+24)-2152)*.45));
            return groundPoint(a,MID+k*(9.32+reach),STREET_Y-.08);
          };
          bank[k].push(...edge(s),...edge(s+8),...toe(s),...toe(s),...edge(s+8),...toe(s+8));
          strip(top,s,s+8,MID+k*7.12,7.22,.34,.45,concrete);
          if (marker>2168) {
            const [x,,z] = toe(s);
            shrub(walls[k],x,.56,z,3.29,1.68,4.86);
          }
          if (marker>2176) {
            const seed = random(marker*13+k);
            const p = point(s+4,MID+k*(2.42+seed()*3.3),7.04);
            (seed()<.64 ? fir : tree)(top,...p,5.16+seed()*6.84,seed());
            shrub(top,...point(s,MID+k*4.51,7.42),2.78,1.44,3.68);
          }
        }
      }
      if (!inBellevue(route,s+4)) {
        if (expressway(route,s+4)) highwayDetails(b,route,s,false,guides,overhead);
        // Only the exterior visible from a portal, never the deep stops.
        if (!crossing && (marker < 2250 || marker > 5050) &&
            (terrainAt(route,s-108).area !== 'tunnel' || terrainAt(route,s+116).area !== 'tunnel')) {
          for (const side of [-1,1]) {
            streetBlock(b,buildings[side>0 ? 0 : 1],route,terrain,side,s,junctions,exclusions);
          }
        }
      }
      const before = terrainAt(route,s-4), after = terrainAt(route,s+12);
      // Where a bore meets a station, the hall supplies its own end wall.
      const entrance = before.area !== 'tunnel' && !before.station?.underground;
      if (entrance || after.area !== 'tunnel' && !after.station?.underground) {
        const portal = entrance ? s : s + 8;
        if (inBellevue(route, portal)) {
          bellevuePortal(top, walls, portal, entrance, route);
          continue;
        }
        const edge = 3.27;
        const north = marker < 2250;
        if (north || marker > 5050) {
          const h = route.height(portal);
          const direction = entrance ? 1 : -1;
          // Anchor the portal in planted retaining cheeks on either side
          // of the abutment, including on the elevated Beacon Hill approach.
          for (const side of [-1,1]) {
            const fill = north ? walls[side] : new Parts(stationCover(root),masonry,true);
            const x = MID+side*8.96;
            for (let i=0; i<6; i++) {
              const a = portal+direction*(i*4+1.84);
              const top = Math.max(.62,route.height(a)+6.41-i*.59);
              fill.box(...groundPoint(a,x,(top-1.32)/2),3.76,top+1.32,4.71,concrete,0,yaw(a));
              fill.box(...groundPoint(a,x,top+.1),3.83,.22,4.78,0x717f56,0,yaw(a));
              shrub(fill,...groundPoint(a,x,top+.68),1.85,1.23,2.49,i%3===0);
            }
            if (h > 0) fill.box(...groundPoint(portal,x,h/2-.39),3.61,h+.98,2.62,concrete,0,yaw(portal));
            if (!north) fill.finish();
          }
        }
        if (north) {
          top.box(...point(portal,MID,7.04),21.72,1.29,2.54,concrete,0,yaw(portal));
          top.box(...point(portal,MID,7.74),21.93,.17,2.73,steel,0,yaw(portal));
          top.box(...point(portal,MID,6.82),15.53,.19,2.64,0x277c8c,0,yaw(portal));
        } else top.box(...point(portal, MID, 8.62), 29, 4.01, 2.35, 0x7c868d, 0, yaw(portal));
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
    highwayDetails(b, route, s, area === 'lake', guides, overhead,step);
    if (riverAt(route,s+1) || riverAt(route,s+7)) riverBridge(deck,route,s);
    if (area === 'lake') {
      if (terrain.eastChannel) {
        channelDeck(deck,route,s,step);
        continue;
      }
      for (const k of [-1,1]) {
        const x = MID+k*13;
        strip(deck,s,s+8,x,-1.58,25.78,.68,0xb4bcc4);
        strip(deck,s,s+8,x,-2.61,24.7,1.78,0x848580);
        strip(deck,s,s+8,x,-3.23,24.74,.27,0x4a5050);
        if (s%32 === 0) deck.box(...point(s,x,-2.54),24.77,1.47,.091,0x39454a,0,yaw(s));
      }
      continue;
    }
    if (!crossing && !overhead && !inAirport(route,s+4)) corridorDetails(b,route,s,terrain);
    const access = route.line===2 && SOUTH_BELLEVUE.entries.some(([,z]) =>
      Math.abs(route.geo.outbound(s+24)-SOUTH_BELLEVUE.center-z)<7);
    for (const side of [1, -1]) {
      if (crossing) continue;
      if (!overhead && !access) roadFurniture(b, side, s, frontage(route, s + 4, side));
      streetBlock(b, buildings[side > 0 ? 0 : 1], route, terrain, side, s, junctions, exclusions);
    }
  }
  if (bores.length) tunnelRuns(route,bores,b,top,light,walls);
  b.finish();
  deck.finish();
  bed.finish();
  rails.finish();
  top.finish();
  light.finish();
  for (const k of [-1,1]) {
    const vertices = bank[k];
    if (vertices.length) ground.drape(faces(walls[k].parent,vertices,Array(vertices.length/9).fill(0x779255)));
    walls[k].finish();
  }
  buildings.forEach(row => row.finish());
}

const stopNumbers = new Map();
function stopNumber({ points, color }) {
  if (!stopNumbers.has(points)) {
    const map = keep(texture(160, 128, (c, w, h) => {
      c.fillStyle = '#fff';
      c.font = '800 148px Inter, Arial, sans-serif';
      c.textAlign = 'center';
      c.fillText(points, w / 2, h * .92, w * .94);
    }));
    stopNumbers.set(points, keep(new T.MeshBasicMaterial({ map, color, transparent: true, opacity: .6, depthWrite: false })));
  }
  return stopNumbers.get(points);
}

function station(root, st, route, index, ground, showStopNumbers) {
  const b = new Parts(root, masonry, true);
  const roof = group(root);
  const up = new Parts(roof, lit, true);
  const side = st.side;
  const platforms = side < 0 ? [MID] : [3.485, OTHER - 3.485];
  const airport = route.line === 1 && st.code >= 63 && st.code <= 65;
  const bellevue = bellevueStop(route, st);
  let district;
  roof.name = airport ? 'station-cover' : 'cutaway';
  // Pioneer Square's suspended displays stay with the vault in Chase.
  roof.userData.showInChase = st.code === 52;
  if (st.ramp) district = technologyBridge(root, route, st.ramp);
  const {name, arrivals} = stationSigns(root, roof, b, up, st, route, platforms);
  const frame = stationFrame(root,route,st);
  platformEquipment(frame,st,route.height(st.s)-STREET_Y);
  const eastLink = route.line===2 && st.code>=54 && st.code<=62 && st.code!==58;
  if (eastLink && side<0) {
    // The island occupies the median. Carry the wires from outside the
    // tracks, between the nameboards, independently of canopy cutaways.
    for (const z of [-22,0,22]) {
      b.transform = local(st.s-24+z);
      mast(b,2.33,0);
      mast(b,OTHER-2.33,0,-1);
    }
    b.transform = null;
  }
  if (airport) airportPlatform(root, roof, route, st, name);
  else if (bellevue) bellevuePlatform(root, route, st, name);
  else if (st.underground) district = { clock:undergroundStation(root,route,st,name) };
  else {
    stationArchitecture(frame,route,st,name,st.level === 'Elevated' ? entranceIcon() : null);
    district = stationSite(frame,route,st,ground) ?? district;
  }
  const slabs = b.layer(platformDeck), domes = b.layer(tactile), edges = b.layer(platformEdge);
  const baker = st.name === 'Mount Baker';
  const eastSide = eastLink && side>0;
  const singleEdge = side > 0 && (st.underground || baker || eastSide || st.name==='Star Lake');
  for (const x of platforms) {
    const dir = x > 0 ? 1 : -1;
    const boardingEdges = singleEdge ? [-dir] : [-1,1];
    // Flexible yellow end markers stand beyond the last usable doorway.
    if (eastLink) for (const edge of boardingEdges) for (const z of [-34.5,34.5]) {
      const at = st.s-24+z;
      for (const dz of [-.17,0,.17]) b.box(...point(at+dz,x+edge*1.73,.84),.079,.61,.136,yellow,0,yaw(at));
    }
    for (let s = st.s - 64; s < st.s + 16; s += 8) {
      const run = (xx, y, w, h, c) => strip(b, s - .014, s + 8.014, xx, y, w, h, c);
      strip(edges,s-.014,s+8.014,x,-.11,3.84,1.23,concrete);
      strip(slabs,s,s+8,x,.496,3.87,.054,baker || eastSide ? 0x999c9e : st.underground ? 0xc9c8c3 : 0xbbb9b0);
      if (baker) run(x+.54*dir,.524,.122,.008,0xd9d2bf);
      if (eastSide) run(x+.59*dir,.524,.17,.009,0xdad9d2);
      for (const edge of boardingEdges) {
        strip(domes,s,s+8,x+edge*1.72,.535,.355,.04,0xffffff);
        run(x + edge * 1.472, .535, .061, .026, 0xeee9df);
        run(x+edge*1.92,.449,.053,.062,0x706e61);
        run(x+edge*1.924,.39,.027,.025,0x32373b);
      }
      b.box(...point(s, x, .528), 3.16, .013, .041, steel, 0, yaw(s));
      if (st.name === 'Stadium' || st.name === 'SODO') run(x+.33,.526,1.45,.013,0xaa7464);
    }
  }
  const markers = group(root);
  markers.name = 'stop-zone';
  const art = new Parts(markers, unlit);
  for (const side of [-1, 1]) {
    for (let z = -ZONE; z <= ZONE; z += 2)
      art.cyl(...point(st.s + z, side * 1.23, -.059), .112, .034, stopZone(z).color);
    for (const k of [-1, 1])
      art.beam(point(st.s + .37 * k, side * 1.44, -.041), point(st.s, side * 1.02, -.041), .146, .035, 0xb0ffe2);
  }
  if (showStopNumbers) for (const z of [-5, 0, 5]) {
    const s = st.s + z;
    panel(markers, stopNumber(stopZone(z)), ...point(s), .89, 2.5, yaw(s), -PI / 2);
  }
  if (index === route.stops.length - 1) {
    b.box(...point(st.s + 16, 0, .764), 2.35, .46, .274, 0xc63323);
    for (const dx of [-.77, .77]) b.box(...point(st.s + 16, dx, .39), .255, .87, .253, steel);
  }
  b.finish();
  art.finish();
  up.finish();
  return { ...district, arrivals };
}

const speedPlate = keep(new T.ExtrudeGeometry(roundedOutline(.36, .45, .054), {
  depth: .016, bevelEnabled: false, curveSegments: 5
}).translate(0, 0, .038));
const speedFaces = new Map();
function speedSign(root, b, s, limit) {
  if (!speedFaces.has(limit)) {
    const map = keep(texture(240, 300, (c, w, h) => {
      c.fillStyle = '#fff';
      c.beginPath();
      c.roundRect(0, 0, w, h, 18);
      c.fill();
      c.fillStyle = c.strokeStyle = '#101010';
      c.lineWidth = 8;
      c.beginPath();
      c.roundRect(9, 9, w - 18, h - 18, 10);
      c.stroke();
      c.textAlign = 'center';
      c.font = highwayFont(72);
      c.fillText('LIMIT', w / 2, 91);
      c.font = highwayFont(220);
      c.fillText(limit, w / 2, 245, w - 40);
    }));
    speedFaces.set(limit, keep(new T.MeshBasicMaterial({ map, alphaTest: .5 })));
  }
  const sign = place(group(root), s, 1.84, 2.07);
  b.cyl(...point(s, 1.84, 1.03), .038, 2.16, steel);
  b.add(speedPlate, ...sign.position, 1, 1, 1, 0xa4adb2, 0, sign.rotation.y);
  panel(sign, speedFaces.get(limit), 0, 0, .059, .72, .9);
}

function switchBlades(root, route) {
  const moving = group(root), blades = new Parts(moving);
  const s = route.junction.switchAt;
  pointBlades(blades,route);
  blades.finish();
  return (red, fraction) => {
    const offset = (route.line===1 ? .15 : -.15) * (red ? 1 - 2 * fraction : -1);
    moving.position.set(Math.cos(yaw(s)) * offset, 0, -Math.sin(yaw(s)) * offset);
  };
}

function signals(root, leg, index, route) {
  const b = new Parts(root);
  speedSign(root, b, leg.start + 25, leg.limit);
  speedSign(root, b, leg.slowAt, APPROACH_LIMIT);
  const s = leg.signal;
  const junction = leg.hazard === 'switch';
  const id = `S${String(index + 1).padStart(2, '0')}`;
  const plate = junction ? print(id, '#14191f', '#c8cbd0', 224, 96) : print(id, '#eeeeea', '#21272e', 224, 96);
  const setAspect = railSignal(root, s, plate, junction);
  const move = junction ? switchBlades(root, route) : null;
  if (junction) {
    const motor = leg.switchAt + (route.reverse ? -1 : 1);
    b.box(...point(motor, 1.68, .087), .57, .38, 1.05, 0xe1a22b, 0, yaw(motor));
  }
  if (leg.hazard) {
    const marker = junction ? leg.stopAt : s;
    b.box(...point(marker, 0, .063), 2.75, .033, .253, 0xffdb7b, 0, yaw(marker));
  }
  b.finish();
  return (red, fraction) => {
    setAspect(red);
    move?.(red, fraction);
  };
}

function roadTraffic(b, d, junctions, { move,intersection,cross }, eye) {
  if (d.leg?.hazard === 'traffic' && d.s >= d.leg.signal - 350) {
    const t = d.clearTime === null ? Math.max(0, d.holdTime - (SIGNAL_HOLD - 1.7)) : 1.7 + d.time - d.clearTime;
    cross(b, d.leg.obstacle, t);
  }
  const position = phase => d.s + ((phase - d.s) % 480 + 480) % 480 - 240;
  for (let i = 0; i < 32; i++) {
    const side = i % 2 ? 1 : -1, dir = i % 4 < 2 ? 1 : -1;
    const s = position(Math.floor(i / 4) * 60 + i % 4 * 15 + d.time * 11 * dir);
    // Ownership changes at the same two-meter cell edge as roadSurface;
    // the car itself still moves continuously inside the cell.
    const kind = frontage(d.route, 2*Math.floor(s/2)+1, side);
    if (kind === 'bank' || kind === 'trail' || kind === 'freeway' || terrainAt(d.route, s).area === 'tunnel') continue;
    const marker = d.route.geo.outbound(s+24);
    if (marker>1373 && marker<1388) continue;
    if (d.route.line===2 && marker>=9662 && marker<9774 && (d.route.reverse ? -side : side)>0) continue;
    if ((kind === 'median' && side !== dir) || (kind === 'busway' && i % 3)) continue;
    const lane = kind === 'median' ? (i % 8 < 4 ? 1 : -1) : dir;
    const lanePoint = groundPoint(s, roadCenter(side) + lane * 1.92, STREET_Y);
    const heading = yaw(s) + (dir > 0 ? 0 : PI);
    if (kind === 'busway') {
      const southbound = (dir > 0) !== d.route.reverse;
      bus(b, ...lanePoint, heading, i % 2, 1, i, southbound ? 'kent' : 'downtown');
    } else move(b, lanePoint, heading, i, i % 11 === 4, 0, i, 'street', eye);
  }
  for (let i = 0; i < 80; i++) {
    const dir = i % 2 ? 1 : -1, lane = Math.floor(i / 2) % 4;
    const s = position(Math.floor(i / 8) * 48 + (i * 17) % 31 + d.time * (24 - 2 * lane) * dir);
    const hwy = expressway(d.route, s);
    if (!hwy || lane >= hwy.lanes) continue;
    const x = MID + hwy.offset + dir * (hwy.median + hwy.stretch*(1 + LANE * (lane + .5)));
    const heading = (dir < 0 ? PI : 0) - Math.atan(hwy.slope);
    // Four track meters cover less pavement on the inside of the Lynnwood bend.
    const rise = dir*(freewayDrop(d.route,s-2)-freewayDrop(d.route,s+2));
    const grade = rise ? Math.atan2(rise,hwy.stretch*(4+x*Math.sin(yaw(s+2)-yaw(s-2)))) : 0;
    move(b, groundPoint(s,x,STREET_Y-freewayDrop(d.route,s)), yaw(s)+heading,
      i+lane*5, lane > 1 && i%7 === 0, grade, 32+i, 'freeway', eye);
  }
  for (const j of junctions) {
    if (!j.under || j.shortSide || Math.abs(j.s - d.s) > 180 || expressway(d.route, j.s)) continue;
    // Only the King County pool includes Metro. NE 205th is the boundary.
    const king = d.route.geo.outbound(j.s+24) >= 596;
    if (j.freeway) {
      const [x, , z] = j.freeway;
      for (let i = 0; i < 36; i++) {
        const k = i % 2 ? 1 : -1, lane = Math.floor(i / 2) % 3;
        const distance = d.time * (24 - 2 * lane) + i * 9 + lane * 15;
        const along = (distance % 312 - 156) * k;
        intersection(b, [x - k * (2.4 + 3.6 * lane), STREET_Y + .115, z + 52 + along],
          k > 0 ? PI : 0, 112+i, Math.floor(distance/312), king, eye);
      }
    } else for (const k of [-1, 1]) {
      const s = j.s - k * 2;
      const distance = d.time * (7 + k) + j.s * 1.53 + k * 14 + 11000;
      const x = MID + (distance % 100 - 50) * k;
      intersection(b, groundPoint(s, x, STREET_Y), yaw(s) - k * PI / 2,
        200+j.s*2+k, Math.floor(distance/100), king, eye);
    }
  }
}

const localCamera = new T.Vector3();
function districtTraffic(district, time, camera, move) {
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
      move(vehicles, position, Math.atan2(-dx,-dz), lane + 5*i, (lane + i) % 13 === 0, grade, key,
        speed >= 16 && length >= 140 ? 'regional' : 'street', eye);
    }
  }
  vehicles.finish();
}

export class World {
  constructor(parent, route, aerial, marks) {
    this.root = group(parent);
    this.items = new Map();
    this.route = route;
    this.junctions = intersections(route);
    this.overpasses = overheadRoads(route);
    this.guides = guideLocations(route);
    this.crossings = route.geo.sections.filter(s => s.kind === 'lake')
      .map(span => lakeCrossing(this.root,route,span,this.overpasses));
    this.traffic = new Parts(this.root, lit, true, 192);
    this.fleet = trafficFleet();
    this.moveWorkCar = workCar(this.root);
    this.moveTrains = opposingTraffic(this.root, route, marks);
    this.ground = new MetroGround(this.root, route, aerial, this.overpasses, this.junctions);
    for (const bank of this.ground.blocks.banks)
      this.crossings.push(riverBend(this.root,bank,this.overpasses.concat(this.ground.blocks.streets)));
    this.landscape = new Landscape(this.root, route, this.ground);
    this.block = null;
  }

  stream(d, reach) {
    const block = Math.floor(d.s / CHUNK);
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
        road: result?.paths ? result : null, clock: result?.clock, arrivals: result?.arrivals, markers: obj.getObjectByName('stop-zone'),
        roof: obj.getObjectByName('cutaway'),
        covers, ceiling: obj.getObjectByName('ceiling'),
        left: obj.getObjectByName('wall-1'), right: obj.getObjectByName('wall1') });
    };
    const start = (block - Math.max(4,reach)) * CHUNK, end = (block + Math.max(6,reach+1)) * CHUNK;
    this.trackStart = start;
    this.trackEnd = end;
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
    for (const site of this.ground.blocks.bases) {
      if (site.s+site.extent < start || site.s-site.extent >= end) continue;
      need(site.name, o => buildBusBase(o, this.route, site));
    }
    for (const street of this.ground.blocks.streets) {
      if (street.s+street.extent < start || street.s-street.extent >= end) continue;
      need(`${street.name}:${street.marker}`,o=>buildExtensionRoad(o,street));
    }
    for (const site of this.ground.blocks.sites) {
      if (site.s+site.extent < start || site.s-site.extent >= end) continue;
      need(site.name,o=>buildExtensionBlock(o,this.route,site,this.ground.blocks.streets));
    }
    this.route.stops.forEach((st, i) => {
      const margin = st.code===44 ? 345 : this.route.line===1 && [55,58,60,61].includes(st.code) ? 305 :
        st.ramp || st.code===45 ? 245 : st.code===40 || st.code>=65 ? 205 :
        st.name === 'Spring District' ? 170 : st.name === 'South Bellevue' ? 155 : 78;
      if (st.s-24+margin > start && st.s-24-margin < end)
        need(`stop${i}`, o => station(o, st, this.route, i, this.ground, !d.training && i > d.origin));
    });
    d.legs.forEach((leg, i) => {
      if (leg.end > start && leg.start < end) need(`signal${i}`, o => signals(o, leg, i, this.route));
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
    this.stream(d, orbit ? Math.ceil((range+offset)/CHUNK) : 0);
    this.moveWorkCar(d);
    this.moveTrains(d, this.trackStart, this.trackEnd);
    this.ground.update(camera.position,range);
    const shore = orbit ? range+offset : 240;
    for (const {start,end,root} of this.crossings)
      root.visible = !enclosed && d.s >= start-shore && d.s <= end+shore;
    const nearby = nearBellevue(d.route, d.s);
    this.ground.mesh.visible = !(nearby && enclosed);
    const portal = mode === 3 && nearby && (underground || terrainAt(d.route, d.s).area === 'tunnel');
    const northgate = d.route.geo.outbound(d.s)<2250;
    const exposeTunnel = mode === 3 && (!northgate || underground) && (!inBellevue(d.route, d.s) || portal);
    const target = this.items.get(`stop${d.next}`);
    for (const item of this.items.values()) {
      item.clock?.(d.time);
      item.arrivals?.(d);
      if (item.markers) item.markers.visible = item === target;
      if (item.roof) item.roof.visible = mode === 0 || mode === 2 || (mode === 1 && item.roof.userData.showInChase);
      for (const { part } of item.covers) part.visible = !portal;
      if (item.ceiling) item.ceiling.visible = !exposeTunnel;
      if (item.left) item.left.visible = !exposeTunnel || cameraSide >= 0;
      if (item.right) item.right.visible = !exposeTunnel || cameraSide <= 0;
    }
    d.legs.forEach((leg, i) => {
      const setSignal = this.items.get(`signal${i}`)?.setSignal;
      if (!setSignal) return;
      const red = leg.hazard && (i + 1 > d.next || (d.leg === leg && d.red));
      setSignal(red, d.leg === leg ? d.holdTime / SIGNAL_HOLD : 0);
    });
    const b = this.traffic;
    b.begin();
    roadTraffic(b, d, this.junctions, this.fleet, camera.position);
    b.finish();
    this.landscape.update(d,enclosed,underground,orbit ? range+offset : 0);
    if (mode !== 0 && mode !== 2) this.landscape.cutaway(camera,d.s,this.items,mode,northgate);
    for (const { road } of this.items.values()) {
      if (road?.root.visible && !enclosed) districtTraffic(road,d.time,camera,this.fleet.move);
    }
    const district = this.landscape.airport ?? this.landscape.bellevue;
    if (this.landscape.root.visible && district?.root.visible) districtTraffic(district, d.time, camera, this.fleet.move);
  }
}
