import data from './map-data.json' with { type: 'json' };
import rooflines from './rooflines.json' with { type: 'json' };
import surface from './surface.json' with { type: 'json' };
import { bellevueDistrict } from './bellevue-data.js';
import { extensionDistricts } from './extension-data.js';
import { crossStreets, highwayGuides, highwayLabels } from './road-guides.js';

// Local east/south coordinates in meters, shared by the map and 3D scenery.
export const project = (lat, lon) => [(lon + 122.32) * 75140, (47.6 - lat) * 111200];

// District roads and structures are centered on the platforms, not on the
// operator's stopping mark 24 m beyond each midpoint in either direction.
export const platformAt = (route, marker) => route.geo.outbound(marker) - 24;

// The simulation and road mesh use the same two-meter cross sections,
// including station streets whose offsets reverse with the journey.
export const crossingCenter = s => 2 * Math.round(s / 2);
export const stationCrossings = {
  'Lynnwood City Center': [9, '46th Ave W'],
  'Mountlake Terrace': [6, '236th St SW'],
  'Shoreline South/148th': [63, 'NE 145th St'],
  Pinehurst: [44, 'NE 130th St'],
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

export function stationCrossingAt(route, stop) {
  const [offset] = stationCrossings[stop.name];
  return crossingCenter(stop.s - 24 + (route.reverse ? -offset : offset));
}

export const inExtension = (route, marker) => marker <= 2250 || marker >= (route.line === 1 ? 9200 : 9100);
export const inSeattleDistrict = (route, marker) => route.line===1 &&
  (marker>=5150 && marker<=5800 || marker>=6700 && marker<8080);
export const airportAt = platformAt;
export const inBellevue = (route, s) => {
  const marker = route.geo.outbound(s + 24);
  return route.line === 2 && marker >= 6856 && marker < 7744;
};
export const nearBellevue = (route, s) => {
  const at = route.geo.outbound(s);
  return route.line === 2 && at > 6390 && at < 8180;
};
export const bellevueStop = (route, stop) => route.line === 2 && stop.code >= 57 && stop.code <= 59;
export const inAirport = (route, s) => {
  const marker = route.geo.outbound(s + 24);
  return route.line === 1 && marker >= 8080 && marker < 9232;
};

// Simplified OpenStreetMap footprints and centerlines, in the same meters
// as the rail alignment. The eight ramp cores sit on the garage's east face.
export const airportDistrict = {
  runways: [[919,15147,896,18771], [676,15145,660,18006], [159,15143,145,17729]],
  tower: [1400,16044],
  bowLake: [[1934,17768],[1960,17854],[1946,17955],[1908,18023],[1905,18084],[1973,18138],
    [2053,18090],[2115,18024],[2112,17973],[2101,17930],[2029,17798],[1999,17792],[1957,17793]],
  angleLake: [[2223,19087],[2384,19005],[2463,18981],[2642,19041],[2741,19032],[2771,18747],
    [2805,18617],[2878,18570],[3002,18615],[2997,18983],[2952,19259],[2889,19305],[2793,19282],
    [2696,19282],[2480,19375],[2272,19399],[2127,19431],[2046,19466],[1975,19430],[1995,19337],
    [2045,19209],[2073,19132],[2141,19093]],
  terminal: [[1583,17100],[1476,17256],[1371,17371],[1372,17400],[1529,17606],[1640,17752],
    [1707,17890],[1688,17965],[1653,17898],[1655,17803],[1340,17512],[1244,17540],
    [1229,17698],[1198,17692],[1209,17545],[1274,17476],[1244,17422],[1249,17346],
    [1205,17256],[1179,17144],[1202,17088],[1232,17088],[1226,17183],[1239,17240],
    [1323,17285],[1464,17150],[1551,17067]],
  north: [[1209,16783],[1244,16742],[1414,16875],[1373,16929]],
  south: [[1257,17917],[1408,17880],[1417,17931],[1269,17967]],
  arrivals: [[1524,17628],[1683,17714],[1739,17782],[1739,17883],[1687,17889],[1685,17809],[1649,17742]],
  walkway: [[1417,17923],[1653,17878]],
  garage: [[1402,17390],[1413,17365],[1535,17244],[1664,17244],[1672,17263],[1590,17355],
    [1580,17390],[1590,17426],[1717,17573],[1717,17610],[1605,17610],[1413,17414]],
  spirals: [[1670,17271],[1626,17317],[1599,17346],[1584,17372],[1584,17410],[1599,17437],
    [1626,17465],[1670,17510]],
  links: [[[1735,17158],[1803,17154]], [[1735,17183],[1719,17197],[1668,17248],[1545,17247],[1497,17294]]],
  curb: [[1465,16586],[1472,16689],[1499,16744],[1653,16902],[1698,16983],[1695,17066],
    [1657,17106],[1478,17260],[1388,17363],[1381,17404],[1414,17469],[1606,17625],[1675,17671],[1736,17720],[1799,17745]],
  roads: [
    [[3079,14971],[2896,15125],[2780,15209],[2626,15244],[2504,15235],[2019,15172],[1928,15168],[1746,15120],[1622,15047]],
    [[2407,14793],[2303,15082],[2248,15232],[2124,15604],[1929,16188],[1815,16553],[1772,16838],
      [1784,17208],[1806,17745],[1839,18399],[1851,18797],[1826,19156],[1777,19710],[1748,20067]],
    [[1928,15168],[1825,15195],[1787,15325],[1766,15399],[1679,15543],[1540,15738],[1476,15868],
      [1451,16109],[1452,16246],[1463,16583]],
    [[1770,17485],[1762,17341],[1743,16896],[1724,16753],[1645,16658],[1570,16583],[1500,16454],
      [1483,16204],[1501,15874],[1585,15722],[1735,15556],[1898,15364],[1920,15290],[1904,15184],[1870,15129]],
    [[1606,19915],[1600,19718],[1640,19492],[1659,19419],[1658,19146],[1645,18792],[1657,18397],[1666,18273],[1674,18137],[1722,18041]],
    [[1611,15539],[1706,15602],[2134,15604]], [[1403,16609],[1805,16606],[2219,16581]],
    [[1777,17208],[2104,17212]], [[817,18389],[1657,18397],[2021,18403],[2489,18410]],
    [[1639,18792],[1859,18797],[2501,18810]], [[1503,19711],[1681,19715],[1784,19716],[2325,19721]]
  ],
  lots: [
    [[2353,15076],[2357,15008],[2520,15008],[2510,15149],[2487,15149]],
    [[1879,15464],[2045,15294],[2137,15382],[2009,15544],[1968,15555]],
    [[1520,16029],[1601,16029],[1601,16549],[1520,16549]],
    [[1572,19601],[1622,19560],[1644,19560],[1644,19598],[1608,19598],[1608,19694],[1571,19694]]
  ]
};

// Simplified OSM outlines in the map's east/south meters. The open roof
// sits over the tracks east of the diamond, outside the ballpark footprint.
export const stadiumDistrict = {
  unionPlaza: [[-620,108],[-585,108],[-584,285],[-620,282],[-620,238],[-629,238],[-629,229],[-620,229]],
  stairRoofs: [
    [[-607,118],[-607,135],[-613,135],[-613,111],[-604,111],[-604,108],[-597,108],
      [-597,111],[-588,111],[-588,136],[-595,136],[-595,118]],
    [[-588,166],[-595,166],[-594,142],[-588,142]],
    [[-608,227],[-614,227],[-614,203],[-608,203]],
    [[-596,227],[-596,203],[-589,203],[-589,227]]
  ],
  football: [[-788,368],[-920,367],[-920,415],[-951,432],[-976,456],[-989,481],[-989,603],
    [-970,629],[-931,657],[-884,670],[-852,668],[-821,658],[-794,641],[-771,618],[-760,555],
    [-761,516],[-772,459],[-789,439],[-811,424],[-793,395]],
  ballpark: [[-815,858],[-855,1062],[-1035,1061],[-1053,1047],[-1050,872],[-1032,872],[-1032,916],
    [-1011,879],[-996,859]],
  roof: [[-847,859],[-761,859],[-791,1066],[-872,1066]],
  eventCenter: [[-976,661],[-854,684],[-878,815],[-881,830],[-974,829]],
  garage: [[-850,662],[-799,671],[-789,711],[-811,828],[-878,815]],
  railway: [[-722,225],[-727,433],[-735,544],[-756,688],[-781,838],[-781,1083],[-780,1280],
    [-782,1540],[-801,1750],[-864,1940]],
  // Generalized building centers, footprint dimensions and modeled floors.
  // Keep these separate from the irregular stadium and rail-yard outlines.
  buildings: [
    [-1037,161,36,35,6],[-997,161,31,34,6],[-939,161,33,33,2],[-900,161,33,33,7],
    [-821,134,74,75,8],[-1098,165,37,24,7],[-1142,148,37,55,8],
    [-1028,214,45,25,6],[-1028,271,45,84,6],[-1029,334,44,28,3],[-1028,363,46,28,3],
    [-1028,400,46,41,6],[-1027,456,43,68,9],[-1034,547,35,28,3],[-1028,573,46,22,4],
    [-1028,604,46,38,4],[-1032,671,41,38,4],[-1029,707,45,19,6],[-1028,736,46,34,4],
    [-1029,810,46,40,9,"hotel"],[-1118,220,73,39,7],[-1102,294,38,96,6],
    [-988,263,30,84,9],[-932,254,57,68,10],[-861,260,60,70,18],[-796,260,39,63,13],
    [-1140,341,34,78,2,"shed"],[-1118,888,26,55,3,"brick"],[-1119,943,27,54,3,"brick"],
    [-1140,952,11,28,1],[-1116,1016,24,90,3],[-1092,1019,21,37,2],
    [-1093,1050,20,24,2],[-1177,1021,21,83,2],
    [-939,1194,59,173,5,"garage"],[-814,1195,25,198,3,"shed"],[-893,1127,31,22,2],
    [-1105,1141,45,83,6,"glass"],[-1106,1238,45,108,6,"glass"],[-1029,1157,45,20,6],
    [-1030,1193,45,18,2],[-1030,1220,45,35,2],[-1030,1248,45,19,2],[-1030,1274,45,30,3],
    [-1165,1120,40,53,4],[-1220,1122,51,59,5],[-1198,1186,95,60,2,"shed"],
    [-1344,1085,41,36,3],[-1415,1097,22,18,1,"shed"],[-1372,1133,24,30,2],
    [-1428,1229,132,102,3,"shed"],[-720,1272,38,42,2],[-720,1361,38,74,2],[-720,1418,38,31,1],
    [-1103,1342,39,38,3],[-1104,1394,45,32,2],[-1104,1434,45,36,4],[-1104,1479,45,47,2],
    [-1030,1342,46,36,3],[-1030,1370,46,19,2],[-1021,1425,31,18,2],[-1034,1441,24,10,1],
    [-1036,1509,23,24,1],[-1021,1595,24,39,1],
    [-950,1360,39,72,2],[-957,1453,51,109,3,"shed"],[-879,1453,16,82,2,"shed"],
    [-1104,1646,46,153,3,"shed"],[-1030,1708,47,67,3],[-964,1735,47,341,3,"shed"],
    [-1104,1800,45,67,7],[-1029,1825,47,54,4],[-876,1625,21,120,3,"shed"],
    [-1196,2135,101,190,6],[-816,2118,110,148,4],[-1029,2073,46,93,3]
  ],
  industrial: [
    [-623,1228,80,31,2],[-605,1273,46,31,2],[-648,1348,31,49,2],[-639,1387,47,15,2],
    [-507,1258,71,75,2],[-305,1238,78,95,3],[-385,1424,94,198,3],[-519,1426,57,199,3],
    [-297,1462,21,123,3],[-610,1477,55,89,2],[-624,1722,82,91,3],[-399,1660,68,190,3],
    [-649,1410,31,10,1],[-651,1496,25,49,2],[-639,1583,50,37,2],
    [-513,1688,59,91,3],[-310,1898,66,195,3],[-397,1942,72,81,3],[-218,1901,67,32,2]
  ],
  ramps: [
    [[-232,774],[-385,830],[-443,846],[-510,859],[-592,866],[-639,861],[-666,850],[-689,834],
      [-708,812],[-722,787],[-731,746],[-731,711],[-726,664],[-702,646],[-680,643]],
    [[-233,795],[-385,850],[-477,870],[-576,887],[-618,900],[-663,921],[-696,949],[-717,983],
      [-728,1027],[-761,1071],[-782,1077]],
    [[-441,853],[-258,822],[-208,838],[-167,872],[-141,928],[-136,1037]],
    [[-242,777],[-116,695],[-87,624],[-79,508],[-60,394]],
    [[-57,432],[-48,552],[-32,583],[-8,607],[23,623],[201,594]]
  ],
  royalBrougham: [[-1150,846],[-686,846],[-540,845],[-323,845],[-201,804]],
  busway: [[-561,845],[-558,897],[-552,953],[-551,1050],[-553,1153],[-567,1259],[-569,1308],
    [-569,1541],[-569,1780],[-569,2012],[-569,2246]],
  trail: [[-527,845],[-527,859],[-530,892],[-530,1182],[-538,1243],[-544,1274],
    [-546,1541],[-545,1779],[-546,2012],[-546,2246],[-546,2413]],
  metroBridge: [[-561,977],[-561,953],[-522,952]],
  blocks: [
    [[-663,449],[-630,449],[-630,530],[-663,530]],
    [[-554,511],[-496,555],[-511,575],[-569,531]],
    [[-665,544],[-624,544],[-617,571],[-665,571]],
    [[-641,809],[-583,809],[-583,830],[-666,830],[-666,809]],
    [[-519,883],[-495,874],[-492,883],[-466,883],[-465,890],[-518,890]],
    [[-522,999],[-522,893],[-467,893],[-467,995],[-469,999]],
    [[-627,996],[-589,995],[-589,1047],[-627,1047],[-654,1051],[-654,1026]],
    [[-459,862],[-335,855],[-245,873],[-160,1059],[-457,1059]]
  ],
  parks: [
    [[195,671],[198,935],[14,935],[15,856],[48,746],[81,711],[139,662],[190,637]],
    [[279,637],[348,629],[411,727],[510,870],[537,951],[472,944],[440,944],[415,830]],
    [[479,725],[502,693],[561,789],[639,962],[689,1040],[664,1069],[639,1039],[522,813]],
    [[854,854],[923,820],[1000,811],[1034,953],[980,1010],[892,932]]
  ]
};
export const basemap = {
  ...data, rooflines, surface, stadiumDistrict, airportDistrict, bellevueDistrict, extensionDistricts,
  crossStreets, highwayGuides, highwayLabels,
  attribution: `${data.attribution} Station blocks, streets, parking and district details: © OpenStreetMap contributors (ODbL 1.0). Tree cover: USDA FPAC-BC NAIP 2023. Roof statistics: Microsoft Global ML Building Footprints (https://cdla.dev/permissive-2-0/) and OpenStreetMap contributors. Surface profiles: OpenStreetMap contributors (ODbL), USDA FPAC-BC NAIP 2023, USGS 3DEP, © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium (https://doi.org/10.5281/zenodo.7254221, https://creativecommons.org/licenses/by/4.0/).`
};
export const landmarks = [
  ['Space Needle', 47.620506, -122.349304, 'needle'],
  ['Seattle Great Wheel', 47.606167, -122.342500, 'wheel'],
  ['Lumen Field', 47.595339, -122.331639, 'football'],
  ['T-Mobile Park', 47.591364, -122.332428, 'ballpark'],
  ['Husky Stadium', 47.650374, -122.301836, 'husky'],
  ['SEA Main Terminal', 47.44346, -122.30235, 'airport'],
  ['Bellevue Downtown Park', 47.612537, -122.204302, 'bellevue'],
  ['Marymoor Park', 47.659048, -122.113503, 'park'],
  ['Microsoft Visitor Center', 47.642317, -122.13677, 'campus'],
  ['Pike Place Market', 47.609486, -122.341674, 'market'],
  ['Columbia Center', 47.604498, -122.330717, 'tower'],
  ['Smith Tower', 47.602011, -122.331733, 'smith'],
  ['King Street Station', 47.59845, -122.329954, 'clock'],
  ['Bellevue City Hall', 47.61444, -122.192337, 'cityHall'],
  ['Mount Rainier', 46.8523, -121.7603, 'mountain']
].map(([name, lat, lon, kind]) => ({ name, kind, xy: project(lat, lon) }));

const delta = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const interpolate = (a, b, t) => a + (b - a) * t;

// Positions on the full-size, north-up map. Only the game clock and driving
// distances are compressed. Each platform remains a fixed geographic anchor.
export function geography(line, stops, reverse, junction) {
  const { points, stations, spans } = data.routes[line - 1];
  const meters = [0], progress = [];
  for (let i = 1; i < points.length; i++) {
    meters.push(meters[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  }
  const ordered = reverse ? stops.slice().reverse() : stops;
  const end = stops.at(-1).s;
  const outbound = s => reverse ? end - s : s;
  const fit = (a,b,from,to) => {
    for (let k = a; k <= b; k++)
      progress[k] = interpolate(from,to,(meters[k]-meters[a])/(meters[b]-meters[a]));
  };
  let channelIndex = -1, surveyAt = outbound;
  for (const [i, st] of ordered.entries()) {
    st.xy = points[stations[i]];
    if (i === 0) continue;
    const a = stations[i - 1], b = stations[i], from = ordered[i - 1].s;
    if (st.name !== 'South Bellevue') {
      fit(a,b,from,st.s);
      continue;
    }
    // Fit the 678 m OSM span separately. The climb to South Bellevue
    // needs more room than the shallow cut at Mercer Island.
    channelIndex = spans.findIndex(([u,v,kind]) => kind==='lake' && u>=a && v<=b);
    const [west,east] = spans[channelIndex], dir = reverse ? -1 : 1;
    const island = from + dir*105, enatai = island + dir*300;
    fit(a,west,from,island);
    fit(west,east,island,enatai);
    fit(east,b,enatai,st.s);
    // The surface survey was sampled before the change of scale.
    surveyAt = s => {
      if ((s-from)*(s-st.s)>=0) return outbound(s);
      const [lo,hi,t] = segment(s);
      const distance = interpolate(meters[lo],meters[hi],t)-meters[a];
      return outbound(interpolate(from,st.s,distance/(meters[b]-meters[a])));
    };
  }
  const sections = spans.map(([a, b, kind]) => ({
    start: Math.min(progress[a], progress[b]), end: Math.max(progress[a], progress[b]),
    kind: kind === 'tunnel' && meters[b] - meters[a] < 125 ? 'underpass' : kind,
    points: points.slice(a, b + 1)
  }));
  const eastChannel = sections[channelIndex];
  // The island joint falls halfway through an eight-meter track span.
  // Align both approaches to the same four-meter grid on the return run.
  if (eastChannel) {
    eastChannel.deckStart = Math.round(eastChannel.start/4)*4;
    eastChannel.deckEnd = Math.round(eastChannel.end/4)*4;
  }
  function channelRamp(s) {
    if (!eastChannel) return 0;
    const inset = Math.min(s-eastChannel.deckStart,eastChannel.deckEnd-s);
    return Math.max(0,Math.min(1,inset/64));
  }
  function segment(s) {
    let a = 0, b = points.length - 1;
    while (b - a > 1) {
      const i = Math.floor((a + b) / 2);
      if (reverse ? progress[i] >= s : progress[i] <= s) a = i;
      else b = i;
    }
    const t = Math.min(1, Math.max(0, (s - progress[a]) / (progress[b] - progress[a])));
    return [a, b, t];
  }
  function locate(s) {
    const [a, b, t] = segment(s);
    return [interpolate(points[a][0], points[b][0], t), interpolate(points[a][1], points[b][1], t)];
  }
  function mapProgress(origin, s) {
    const [a, b, t] = segment(s);
    const start = stations[stops[origin].id];
    const path = reverse ? points.slice(b, start + 1).reverse() : points.slice(start, a + 1);
    path.push(locate(s));

    // Use the same surveyed distance for the list, even where the game compresses a leg unevenly.
    const next = stations.findIndex(index => index >= b);
    const from = meters[stations[next - 1]], to = meters[stations[next]];
    const position = next - 1 + (interpolate(meters[a], meters[b], t) - from) / (to - from);
    return { path, position: reverse ? stops.length - 1 - position : position };
  }
  const profiles = rooflines.shared.concat(rooflines.branches[line - 1]);
  const flank = side => (reverse ? -side : side) > 0 ? 1 : 0;
  function roofsAt(s, side) {
    // Samples are in real meters from Lynnwood, with left/right relative
    // to outbound travel. Reversing the run must not swap neighborhoods.
    const [a, b, t] = segment(s);
    const index = Math.round(interpolate(meters[a], meters[b], t) / rooflines.spacing);
    return profiles[index][flank(side)];
  }
  // The aerial survey was sampled along the full-size alignment at each
  // eight-meter game interval. Its two sides are fixed relative to Lynnwood.
  const samples = surface.shared.concat(surface.branches[line - 1]);
  function surfaceAt(s, side) {
    const index = Math.round(Math.max(0, Math.min(end, surveyAt(s))) / surface.step);
    return samples[index][flank(side)];
  }
  function direction(s, radius) {
    const [x, z] = locate(s - radius), [x1, z1] = locate(s + radius);
    return Math.atan2(x - x1, z - z1);
  }
  return { points, sections, eastChannel, channelRamp, locate, mapProgress, direction, roofsAt, surfaceAt, outbound,
    track: track(stops,direction,line,reverse,junction) };
}

// Both views of the junction use the same straight 1 Line axis and the
// same pair of outward sweeps, with zero lateral speed at either end.
export const leadLength = 38, leadWidth = 5.76;
export function flyoverSpread(distance) {
  const t = Math.max(0,Math.min(1,distance/leadLength));
  return leadWidth * (t < .5 ? 2*t*t : 1 - 2*(1-t)**2);
}

// A full-size curve shrunk to a few meters can put a car through a platform.
// Preserve its headings but spread the turn over the open track on either side.
function track(stops, direction, line, reverse, junction) {
  const dir = reverse ? -1 : 1;
  const [x,z] = stops.find(st=>st.code===53).xy, [u,v] = stadiumDistrict.royalBrougham[2];
  const axis = Math.atan2(u-x,v-z) - (reverse ? 0 : Math.PI);
  const keys = [];
  for (const st of stops) {
    const angle = st.code===53 ? axis : direction(st.s, 10);
    if (st.s===junction.end) {
      // Finish the merge before turning toward Judkins Park. The return
      // journey has a shorter arc because the cab follows the inside rail.
      if (line===2) {
        const start = junction.switchAt + dir*56;
        const from = {s:start,a:axis}, to = {s:start+dir*(reverse ? 90 : 110),a:reverse ? keys.at(-1).a : angle};
        if (reverse) keys.push(to,from);
        else keys.push(from,to);
      } else keys.push({s:junction.switchAt+dir*80,a:axis});
    } else if (keys.length) {
      const last = keys.at(-1);
      const span = st.s - 70 - last.s;
      const steps = Math.max(2, Math.round(span / 72));
      const step = span / steps;
      const end = last.a + delta(last.a, angle);
      const limit = Math.max(.011 * step, Math.abs(end - last.a) / steps);
      for (let i = 1; i < steps; i++) {
        const s = last.s + i * step;
        const prev = keys.at(-1).a;
        const a = prev + delta(prev, direction(s + 24, 32));
        const remaining = (steps - i) * limit;
        keys.push({ s, a: Math.max(prev - limit, end - remaining, Math.min(prev + limit, end + remaining, a)) });
      }
    }
    keys.push({ s: st.s - 70, a: angle }, { s: st.s + 20, a: angle });
  }
  const length = stops.at(-1).s;
  const xs = new Float64Array(length + 1), zs = new Float64Array(length + 1), angles = new Float64Array(length + 1);
  for (let i = 0, k = 0; i <= length; i++) {
    while (keys[k + 1].s < i) k++;
    const a = keys[k], b = keys[k + 1];
    angles[i] = a.a + delta(a.a, b.a) * ((i - a.s) / (b.s - a.s));
    if (i) {
      const mid = angles[i] - .5 * delta(angles[i - 1], angles[i]);
      xs[i] = xs[i - 1] - Math.sin(mid);
      zs[i] = zs[i - 1] - Math.cos(mid);
    }
  }
  const index = s => Math.min(length - 1, Math.max(0, Math.floor(s)));
  function bearing(s) {
    const i = index(s);
    return angles[i] + delta(angles[i], angles[i + 1]) * (s - i);
  }
  function yaw(s) {
    const d = dir*(s-junction.switchAt);
    if (line!==2 || d<=0 || d>=leadLength) return bearing(s);
    return axis-dir*Math.atan(4*leadWidth*Math.min(d,leadLength-d)/leadLength**2);
  }
  const across = Math.cos(axis), along = -Math.sin(axis);
  function position(s,offset,height,angle) {
    const i = index(s);
    const shift = line===2 ? flyoverSpread(dir*(s-junction.switchAt)) : 0;
    return [interpolate(xs[i],xs[i+1],s-i) + across*shift + offset*Math.cos(angle),height,
      interpolate(zs[i],zs[i+1],s-i) + along*shift - offset*Math.sin(angle)];
  }
  function point(s,offset=0,height=0) {
    return position(s,offset,height,yaw(s));
  }
  // Use the common tangent for the street grid and opposite deck. The
  // local curvature of the points must not fold the banks over the tracks.
  function gap(s) {
    if (line!==2) return 0;
    const d = dir*(s-junction.switchAt), taper = reverse ? 92 : 130;
    if (d<=0 || d>=leadLength+taper) return 0;
    return 2*flyoverSpread(d<=leadLength ? d : leadLength*(1-(d-leadLength)/taper));
  }
  function ground(s,offset=0,height=0) {
    return position(s,offset-gap(s)/2,height,bearing(s));
  }
  return { point, yaw, ground, gap };
}
