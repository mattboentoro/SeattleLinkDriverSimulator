import { airportAt, crossingCenter, geography, inBellevue, platformAt, stationCrossingAt } from './geography.js';
import { streetsFor } from './road-guides.js';

// Station name, published two-digit stop code, scenery, platform level,
// door side and inbound game leg. Codes 59 and 62 are skipped on the 1 Line.
const trunk = [
  ['Lynnwood City Center', 40, 'lynnwood', 'Elevated', -1],
  ['Mountlake Terrace', 41, 'forest', 'Elevated', -1, 425, 40],
  ['Shoreline North/185th', 42, 'north', 'At grade', 1, 510, 45, 'work'],
  ['Shoreline South/148th', 43, 'forest', 'Elevated', -1, 390, 40],
  ['Pinehurst', 44, 'north', 'Elevated', 1, 345, 35],
  ['Northgate', 45, 'northgate', 'Elevated', -1, 335, 35],
  ['Roosevelt', 46, 'city', 'Underground', -1, 465, 40, 'work'],
  ['U District', 47, 'city', 'Underground', -1, 345, 35],
  ['University of Washington', 48, 'city', 'Underground', -1, 340, 35],
  ['Capitol Hill', 49, 'city', 'Underground', -1, 490, 45],
  ['Westlake', 50, 'city', 'Underground', 1, 405, 40, 'work'],
  ['Symphony', 51, 'city', 'Underground', 1, 265, 30],
  ['Pioneer Square', 52, 'city', 'Underground', 1, 285, 30],
  ['International District/Chinatown', 53, 'city', 'Underground · partial lid', 1, 315, 35]
];

const south = [
  ['Stadium', 54, 'stadium', 'At grade', -1, 340, 30],
  ['SODO', 55, 'industry', 'At grade', 1, 400, 35, 'traffic'],
  ['Beacon Hill', 56, 'street', 'Underground', -1, 395, 35],
  ['Mount Baker', 57, 'street', 'Elevated', 1, 390, 35],
  ['Columbia City', 58, 'street', 'At grade', 1, 430, 35, 'traffic'],
  ['Othello', 60, 'street', 'At grade', 1, 380, 35],
  ['Rainier Beach', 61, 'street', 'At grade', -1, 390, 30, 'traffic'],
  ['Tukwila International Boulevard', 63, 'forest', 'Elevated', 1, 630, 55],
  ['SeaTac/Airport', 64, 'airport', 'Elevated', -1, 475, 45],
  ['Angle Lake', 65, 'airport', 'Elevated', -1, 380, 40],
  ['Kent Des Moines', 66, 'forest', 'Elevated', -1, 560, 50, 'work'],
  ['Star Lake', 67, 'north', 'Elevated', 1, 475, 45],
  ['Federal Way Downtown', 68, 'federal', 'Elevated', -1, 465, 40]
];

const east = [
  ['Judkins Park', 54, 'street', 'At grade', -1, 370, 35],
  ['Mercer Island', 55, 'island', 'Open cut', -1, 710, 55],
  ['South Bellevue', 56, 'forest', 'Elevated', -1, 600, 50],
  ['East Main', 57, 'eastMain', 'At grade', 1, 365, 35, 'work'],
  ['Bellevue Downtown', 58, 'bellevue', 'Open cut', 1, 310, 30],
  ['Wilburton', 59, 'wilburton', 'Elevated', -1, 345, 35],
  ['Spring District', 60, 'spring', 'Open cut', 1, 390, 40],
  ['BelRed', 61, 'street', 'At grade', 1, 390, 35, 'traffic'],
  ['Overlake Village', 62, 'overlake', 'At grade', 1, 455, 45],
  ['Redmond Technology', 63, 'campus', 'At grade', -1, 360, 35],
  ['Marymoor Village', 64, 'marymoor', 'At grade', -1, 490, 45, 'work'],
  ['Downtown Redmond', 65, 'redmond', 'Elevated', -1, 405, 40]
];

export const lines = {
  1: { color: '#008b58', bright: '#35d897', short: 'Federal Way', stops: [...trunk, ...south] },
  2: { color: '#1377d4', bright: '#53bcff', short: 'Redmond', stops: [...trunk, ...east] }
};

// The original traffic legs anchor their roads. All other sites use the
// mapped street centers, including 132nd at the far end of BelRed.
function crossingSites(route) {
  const names = route.line === 1 ? ['S Columbian Way', 'S Orcas St', 'S Graham St', 'S Cloverdale St'] :
    route.reverse ? ['NE Spring Blvd'] : ['130th Ave NE'];
  const sites = streetsFor(route.line).filter(([, name]) => names.includes(name))
    .map(([anchor, , , street = anchor]) => crossingCenter(platformAt(route, street)));
  if (route.line === 2 && route.reverse)
    sites.push(stationCrossingAt(route, route.stops.find(stop => stop.name === 'BelRed')));
  for (const leg of route.legs) {
    const choices = sites.filter(s => s > leg.start && s < leg.end);
    if (leg.hazard === 'traffic') choices.unshift(crossingCenter(leg.obstacle));
    if (!choices.length) continue;
    leg.crossings = choices;
    // Keep the 25 mph board and the speed change beyond the far curb.
    leg.slowAt = Math.max(leg.slowAt, Math.max(...choices) + 7);
  }
}

export function makeRoute(line, reverse = false) {
  const data = lines[line];
  const stops = [], legs = [];
  let s = 0;
  for (let i = 0; i < data.stops.length; i++) {
    const id = reverse ? data.stops.length - 1 - i : i;
    const [name, code, area, level, side] = data.stops[id];
    if (i) {
      const segment = reverse ? id + 1 : id;
      const [, , , , , length, limit, hazard] = data.stops[segment];
      const start = s;
      s += length;
      // Outbound trains face the points. Hold incoming trains before
      // the converging rails, not at the far end of the turnout.
      const junction = segment === trunk.length;
      let signal = Math.round(start + length * .52), switchAt;
      if (junction) {
        switchAt = reverse ? s - (line === 1 ? 138 : 78) : start + (line === 1 ? 124 : 41);
        signal = switchAt - (reverse ? 42 : 1);
      }
      legs.push({
        start, end: s, length, limit, hazard: junction ? 'switch' : hazard,
        signal, switchAt, stopAt: signal - 5, obstacle: junction ? signal : signal + 12,
        slowAt: s - 76, from: stops[i - 1].area, to: area
      });
    }
    const services = id < trunk.length ? [1, 2] : [line];
    const stop = { name, code, services, area, level, s, id, side, underground: level.startsWith('Underground') };
    if (name === 'Redmond Technology') {
      // The stopping point is 24 m past the middle of the 80 m island.
      // The bridge always approaches the platform from its physical south end.
      const direction = reverse ? -1 : 1, foot = s - 24;
      stop.ramp = { direction, top: foot - direction * 36, foot };
    }
    stops.push(stop);
  }
  const junction = legs.find(leg => leg.hazard === 'switch');
  const route = {
    line, reverse, stops, legs, junction,
    geo: geography(line, stops, reverse, junction), color: data.color, bright: data.bright,
    destination: stops.at(-1).name, sign: reverse ? 'Lynnwood' : data.short
  };
  crossingSites(route);
  route.height = elevationProfile(route);
  return route;
}

export function platformDestinations(stop, towardLynnwood) {
  return stop.services.map(line => {
    const stops = lines[line].stops;
    const north = stop.code === stops.at(-1)[1] || (towardLynnwood && stop.code !== stops[0][1]);
    const [name, code] = stops.at(north ? 0 : -1);
    return { name, line, code, airport: line === 1 && (north ? stop.code > 64 : stop.code < 64) };
  });
}

export const DECK_HEIGHT = 9.4;
export const CHINATOWN_LID = 15;

// The road stays at street level. Smooth the compressed rail heights over
// 128 m, with flat buffers at platforms, grade crossings and the lake bridges.
function elevationProfile(route) {
  const length = route.stops.at(-1).s;
  const heights = new Float64Array(length + 1);
  const fill = (a, b, h) => heights.fill(h, Math.max(0, Math.floor(a)), Math.ceil(b) + 1);
  const flats = [];
  for (const { start, end, kind } of route.geo.sections) {
    if (kind === 'bridge') fill(start, end, DECK_HEIGHT);
    if (kind === 'tunnel') fill(start, end, -3.7);
    if (kind === 'lake') flats.push({ a: Math.floor(start / 8) * 8, b: Math.ceil(end / 8) * 8, h: 0 });
  }
  // Clear both carriageways of I-5, including the longer northbound ramp
  // where the station's flat section ends before the freeway crossing.
  const freeway = route.geo.outbound(366);
  flats.push({ a: freeway - 24, b: freeway + 24, h: DECK_HEIGHT });
  // Short spans can disappear entirely in the smoothing window. Hold
  // the deck above both curbs in the same frame as the streets below.
  const streets = route.line === 1 ? [[5798,5857],[9997],[10322]] : [[8568,8730],[9545]];
  for (const [start,end=start] of [[101,140],[251],[1054,1106],...streets]) {
    const x = platformAt(route,start), y = platformAt(route,end);
    flats.push({ a: Math.min(x,y)-8, b: Math.max(x,y)+8, h: DECK_HEIGHT });
  }
  // Keep the East Link flyover above I-5. Smoothing this short bridge
  // against Chinatown's below-grade platform used to flatten it inbound.
  if (route.line === 2) {
    const crossing = route.geo.outbound(5094);
    flats.push({ a: crossing - 36, b: crossing + 36, h: DECK_HEIGHT });
    const approach = route.geo.outbound(5210);
    flats.push({ a: approach, b: approach, h: 0 });
  } else {
    // From the SR 518 flyover, descend into the expressway median under
    // S 160th and the return ramp, then climb over S 170th to the mezzanine.
    const at = marker => airportAt(route, marker);
    const [a, b] = [at(8430), at(8546)].sort((a, b) => a - b);
    flats.push({ a, b, h: 0 });
    flats.push({ a: at(8633), b: at(8633), h: DECK_HEIGHT });
    flats.push({ a: Math.min(at(8880), at(9050)), b: Math.max(at(8880), at(9050)), h: DECK_HEIGHT });
    flats.push({ a: at(9246)-12, b: at(9246)+12, h: DECK_HEIGHT });
  }
  const radii = [48, 16], buffer = radii[0] + radii[1];
  for (const st of route.stops) {
    const deck = st.name === 'Tukwila International Boulevard' ? 15.4 : st.name === 'SeaTac/Airport' ? 13.6 : DECK_HEIGHT;
    // Spring District has a street-level plaza directly above the wire.
    const h = st.name === 'Spring District' ? -7.5 :
      st.level === 'Elevated' ? deck : st.underground || st.level === 'Open cut' ? -3.7 : 0;
    // Keep the curbs of S Lander and the BelRed crossings level with the rails.
    const before = st.name === 'BelRed' ? 63 : st.name === 'Spring District' ? 128 : 0;
    const after = st.name === 'SODO' ? 63 : st.name === 'BelRed' ? 95 : st.name === 'Spring District' ? 94 : 0;
    flats.push({ a: st.s-24-Math.max(48,route.reverse ? after : before),
      b: st.s-24+Math.max(46,route.reverse ? before : after), h });
  }
  for (const leg of route.legs)
    if (leg.hazard === 'traffic') flats.push({ a: leg.obstacle - 10, b: leg.obstacle + 10, h: 0 });
  flats.sort((a, b) => a.a - b.a);
  // Smooth each gap independently. Otherwise the buffer of a deep cut
  // can bleed across a short level crossing and put a step in the rails.
  for (const [i, { a, b, h }] of flats.entries()) {
    fill(a, b, h);
    const next = flats[i + 1];
    if (!next || next.a <= b) continue;
    const gap = heights.subarray(b,next.a+1);
    if (next.a - b <= 2 * buffer) {
      for (let j = 1; j < gap.length-1; j++) {
        const t = j / (gap.length-1);
        gap[j] = h + (next.h - h) * t * t * (3 - 2 * t);
      }
      continue;
    }
    gap.fill(h,0,buffer+1);
    gap.fill(next.h,-buffer-1);
    for (const radius of radii) {
      const samples = gap.slice();
      const at = j => samples[Math.max(0, Math.min(samples.length-1, j))];
      let sum = 0;
      for (let j = -radius; j <= radius; j++) sum += at(j);
      for (let j = 0; j < gap.length; j++) {
        gap[j] = sum / (2 * radius + 1);
        sum += at(j + radius + 1) - at(j - radius);
      }
    }
  }
  return s => {
    const i = Math.max(0, Math.min(length - 1, Math.floor(s)));
    return heights[i] + (heights[i + 1] - heights[i]) * Math.max(0, Math.min(1, s - i));
  };
}

// Only split a track cell that straddles a bridge joint. Road shading,
// piers and the rail bed must change at the same cross-section.
export function trackStep(route,s) {
  const channel = route.geo.eastChannel;
  const mid = Math.floor(s/8)*8+4;
  return channel && (mid===channel.deckStart || mid===channel.deckEnd) ? 4 : 8;
}

export function terrainAt(route, s) {
  const station = route.stops.find(stop => s >= stop.s - 72 && s < stop.s + 22);
  const marker = route.geo.outbound(s + 24);
  // The short bores at Union Station are measured from the platform,
  // not from the stopping mark on either side of it.
  const sample = marker >= 4800 && marker < 5078 ? s + 24 : s;
  const section = route.geo.sections.find(range => sample >= range.start && sample < range.end);
  const leg = route.legs.find(l => s >= l.start && s < l.end);
  let area = station?.area ?? (leg ? (s < leg.start + leg.length * .5 ? leg.from : leg.to) :
    s < 0 ? route.stops[0].area : route.stops.at(-1).area);
  const flyover = route.line === 2 && marker >= 7270 && marker < 7664;
  let elevated = flyover || route.height(s) > 2;
  const partial = station?.underground && station.level !== 'Underground';
  const cut = station?.level === 'Open cut' || partial;
  // Northgate's compressed viaduct needs to reach the ground before
  // entering the portal, even on the longer return approach.
  const tunnel = inBellevue(route, s) ? marker >= 7016 && marker < 7224 :
    section?.kind === 'tunnel' && (marker >= 2250 || route.height(s) <= 0);
  const covered = partial ? Math.abs(s-station.s+24)<CHINATOWN_LID : station ? station.underground : tunnel;
  if (covered) {
    area = 'tunnel';
    elevated = false;
  } else if (!station && section?.kind === 'lake') {
    area = 'lake';
    elevated = true;
  } else if (leg?.hazard === 'traffic' && Math.abs(s - leg.obstacle) < 62) {
    area = 'street';
    elevated = false;
  }
  return { area, station, elevated, flyover, cut, eastChannel: area==='lake' && section===route.geo.eastChannel,
    overpass: !station && section?.kind === 'underpass' };
}
