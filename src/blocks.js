import { ShapeUtils, Vector2 } from 'three';
import { inBellevue, inExtension, inSeattleDistrict } from './geography.js';
import stationBlocks from './station-blocks.json' with { type: 'json' };
import { BLOCK_Y, EAST_CHANNEL, FRONTAGE_HALF, MID, OUTER, OUTLET_RADIUS, RIM, RAINIER_AVE, RIZAL, SOUTH_BELLEVUE, STREET_Y,
  TERRACE_CUT_END, downtownFreeway, expressway, freewayDrop, frontage, intersections, overFreeway,
  riverAt, riverBanks, roadCenter, roadReservation } from './roads.js';
import { CURB, LANE, MOUTH, WALK, asphalt, gold, paint, sidewalk } from './pavement.js';
import { terrainAt } from './routes.js';
import { PI, Parts, dispose, faces, group, mix, random } from './gfx.js';
import { stone, woodland } from './vegetation.js';
import { ultra } from './quality.js';
import { distantCar } from './vehicles.js';
import { glazing, masonry, siding, surfaceFinish } from './surfaces.js';
import { campusFootprint } from './technology.js';
import { extensionRoads } from './extension-roads.js';
import { extensionBlocks } from './extension-blocks.js';
import { overheadRoads } from './overpasses.js';
import { busBases } from './bus-bases.js';
import { gable, hip } from './scenery.js';

const { size, step, tiles } = stationBlocks;
const scale = .6, span = size * scale;
const grid = new Map(tiles.map(t => [t[0]+','+t[1], t]));
const clapboard = [0xe0d3ad, 0xc3c6b3, 0xa6b0b9, 0xbda68b, 0x91a4ae];
const brick = [0xa56850, 0xc09975, 0xcbc2af, 0x8e9697, 0xd6d3c1];
const roof = [0x393f44, 0x52585c, 0x767779, 0x9d9c94, 0xd9d7cb, 0x955c42];

// Close to the cab the lots must fit between the modeled roads and
// crossings. Use the building nearest that side of the actual alignment
// for its type, height and bearing, even between the background samples.
export function frontagePlot(route, s, side, distance) {
  const [east,south] = route.geo.locate(s), a = route.geo.direction(s,12);
  const x = east+Math.cos(a)*side*distance, z = south-Math.sin(a)*side*distance;
  const reach = distance*.44;
  let best = reach*reach, plot;
  for (let i=Math.floor((x-reach)/size); i<=Math.floor((x+reach)/size); i++)
    for (let j=Math.floor((z-reach)/size); j<=Math.floor((z+reach)/size); j++) {
      const tile = grid.get(i+','+j);
      if (!tile) continue;
      for (const k of [3,4]) for (const [u,v,w,d,degrees,h,kind,tone] of tile[k]) {
        const dist = (i*size+u-x)**2+(j*size+v-z)**2;
        if (dist >= best) continue;
        best = dist;
        const angle = degrees*PI/180-a;
        const along = Math.abs(Math.sin(angle)) > Math.SQRT1_2;
        plot = { house:k===4, h, kind, color:roof[tone], width:along ? d : w, depth:along ? w : d,
          turn:angle-Math.round(angle/(PI/2))*(PI/2) };
      }
    }
  return plot;
}

// Mid-leg anchors preserve neighborhoods that would otherwise disappear
// when a 9 km leg becomes 630 m. Use the same partitions and samples in
// either direction; never move the scenery with the train.
function anchors(route) {
  const centers = [];
  function add(s, stop) {
    const [x,,z] = route.geo.track.point(s-24, MID);
    const angle = route.geo.track.yaw(s-24)-route.geo.direction(s, stop ? 10 : 22);
    const marker = route.geo.outbound(s);
    const extension = inExtension(route,marker) || inSeattleDistrict(route,marker);
    centers.push({ x, z, xy: route.geo.locate(s), stop, extension, angle, c:Math.cos(angle), t:Math.sin(angle), edges: [] });
  }
  for (const stop of route.stops) if (!stop.underground) add(stop.s,stop);
  for (const { start, length, end } of route.legs) {
    let meters = 0, [x,z] = route.geo.locate(start);
    for (let m=start; m<end; m+=24) {
      const [u,v] = route.geo.locate(Math.min(end,m+24));
      meters += Math.hypot(x-u,z-v);
      x = u;
      z = v;
    }
    const segments = Math.max(2, Math.ceil(length/176), Math.min(Math.ceil(meters/585), Math.floor(length/80)));
    for (let i = 1; i < segments; i++) {
      const s = start + length*i/segments;
      // GIS sections use map chainage. Only the custom Bellevue tunnel
      // has its limits specified in the shifted platform frame.
      const area = terrainAt(route,inBellevue(route,s-24) ? s-24 : s).area;
      if (area !== 'lake' && area !== 'tunnel') add(s);
    }
  }
  for (const a of centers) for (const b of centers) {
    if (a === b) continue;
    const dx = b.x-a.x, dz = b.z-a.z, d = Math.hypot(dx,dz);
    if (d < 3200) a.edges.push({ x:(dx*a.c-dz*a.t)/d, z:(dz*a.c+dx*a.t)/d, limit:d/2 });
  }
  return centers;
}

// The foreground renderer owns the roadbed and first two rows of lots.
// Reserve the wider, hand-built districts in their own coordinate frames.
function footprint(route, centers, exclusions, banks) {
  const { point, yaw } = route.geo.track;
  const plots = [];
  const campus = route.line === 2 && campusFootprint(route);
  const reserve = (code, bounds, angleOffset = 0, hasTerrain = false) => {
    const { x, z, stop } = centers.find(a => a.stop?.code === code);
    const angle = yaw(stop.s - 24) + (route.reverse ? 0 : PI) + angleOffset;
    const c = Math.cos(angle), s = Math.sin(angle);
    plots.push((u,v,r) => {
      // A negative inset removes the ground mesh under custom terrain.
      // Parks, station approaches and yards still need that ground.
      if (r < 0 && !hasTerrain) return false;
      const a = (u-x)*c - (v-z)*s, b = (u-x)*s + (v-z)*c;
      return bounds.some(([w,e,n,s]) => a > w-r && a < e+r && b > n-r && b < s+r);
    });
  };
  reserve(40,[[-173,-58,-96,90]]);
  reserve(41,[[-147,-83,-36,56],[65,116,-22,34]]);
  reserve(43,[[-145,-52,-39,39]]);
  reserve(44,[[25,248,-273,-98],[-151,-76,-239,-93],[-145,-84,51,107],
    [-197,-162,87,108],[27,77,151,171],[96,129,150,177],[106,127,185,214]]);
  reserve(45,[[-224,-65,-100,157],[47,173,-163,137]]);
  reserve(42,[[-141,-66,-85,31]]);
  if (route.line === 1) {
    reserve(66,[[-200,-66,-42,71]]);
    reserve(68,[[-143,-65,-64,68],[-143,-39,75,141]]);
    reserve(54,[[54,78,-55,96],[22,138,100,375],[-83,-27,117,368]]);
    reserve(55,[[53,139,-222,36]]);
    reserve(58,[[70,165,-43,46],[69,152,165,240]]);
    reserve(60,[[68,105,-36,45],[66,135,66,117],[-113,-68,64,121]]);
    reserve(61,[[70,133,-99,105],[-131,-90,-117,-90]]);
    reserve(57,[[68,161,-12,81]]);
    reserve(64, [[-477,120,-379,314],[117,264,-348,-224],[-103,101,310,471],[37,308,156,374]],0,true);
    reserve(64, [[436,493,-532,-386],[420,472,-418,-350],[348,526,-356,-218],[372,449,-225,-112],
      [427,471,-138,-25],[441,486,-58,59],[454,512,33,137],[217,565,-241,-175],
      [132,210,-429,-349],[200,277,-382,-348],[200,351,-356,-227],[235,272,-179,-106]]);
  } else {
    reserve(65,[[-127,-65,-77,117],[70,115,-40,64]]);
    const freeway = downtownFreeway(route);
    plots.push((x,z,r) => r >= 0 && overFreeway([x,0,z],freeway,r+4));
    reserve(57,[[14,105,-117,67],[-127,-30,-125,68]]);
    reserve(62,[[47,71,-66,98]]);
    reserve(64,[[-76,-25,-63,-31]]);
    const park = centers.find(c => c.stop?.name === 'Judkins Park');
    const road = RAINIER_AVE-route.geo.outbound(park.stop.s);
    const angle = yaw(park.stop.s-24)+(route.reverse ? 0 : PI);
    const c = Math.cos(angle), t = Math.sin(angle);
    plots.push((x,z,r) => Math.abs((x-park.x)*c-(z-park.z)*t) < 76+Math.max(0,r) &&
      Math.abs((x-park.x)*t+(z-park.z)*c-road) < 28+Math.max(0,r));
    reserve(58, [[-395,347,-159,138],[-220,18,110,314],[42,162,-312,319],[170,335,-244,-158]],-PI/2,true);
    reserve(58, [[300,374,-316,-270],[343,395,-279,-120]],-PI/2);
    for (const { start, end, kind } of route.geo.sections) {
      if (kind !== 'lake') continue;
      const mid = (start+end)/2, [cx,,cz] = point(mid, MID), angle = yaw(mid);
      const c = Math.cos(angle), s = Math.sin(angle);
      plots.push((x,z,r) => Math.abs((x-cx)*s+(z-cz)*c) < (end-start)/2+40+r &&
        Math.abs((x-cx)*c-(z-cz)*s) < 447+r);
    }
  }
  const id = route.stops.find(st => st.code === 53);
  const [cx,,cz] = point(id.s, MID), k = route.line === 1 ? .43 : .24;
  plots.push((x,z,r) => x > cx-1180*k-r && x < cx+65*k+r && z > cz-85*k-r && z < cz+1725*k+r);

  // Bin track samples once. An offset measured against just the closest
  // platform would miss the inside of a curve, or a second stretch of rail.
  const bins = new Map(), cell = 192;
  const key = (x,z) => Math.floor(z/cell)*1024 + Math.floor(x/cell);
  const add = (p, width, minRadius = 0) => {
    const sample = [p[0],p[2],width,minRadius];
    for (const dx of [-cell,0,cell]) for (const dz of [-cell,0,cell]) {
      const i = key(p[0]+dx,p[2]+dz);
      if (!bins.has(i)) bins.set(i, []);
      bins.get(i).push(sample);
    }
  };
  for (let s = -800; s < route.stops.at(-1).s+800; s += 12) {
    const river = riverAt(route,s) || riverAt(route,s-6) || riverAt(route,s+6);
    add(point(s,MID),river ? 94 : RIM);
    const highway = expressway(route,s);
    if (highway && !highway.split) {
      const cut = freewayDrop(route,s) > 0;
      // The 25 m terrain inset would leave just 21 m for the 20 m half-width
      // at the bus island. Allow 10 m beyond the shoulder for the sloping
      // grid, using the perpendicular width rather than the diagonal span.
      const clearance = cut && route.geo.outbound(s+24) < TERRACE_CUT_END ? highway.edge/highway.stretch + 10 : 0;
      add(point(s,MID+highway.offset),cut ? 46 : highway.edge+6,clearance);
    }
  }
  if (route.line===2) {
    const s = route.geo.outbound(RIZAL), [x,,z] = point(s,MID);
    const heading = yaw(s)+(route.reverse ? 0 : PI), c = Math.cos(heading), t = Math.sin(heading);
    for (const end of [-1,1]) for (let d=76; d<=166; d+=10) {
      const u = -end*d, v = end<0 ? 0 : 38.4+(d-80)*.5;
      add([x+c*u+t*v,0,z-t*u+c*v],23);
    }
  }
  for (const {path} of banks) for (let i=1; i<path.length; i++) {
    const [x,z,w] = path[i-1], [u,v,h] = path[i];
    const n = Math.ceil(Math.hypot(u-x,v-z)/8);
    for (let j=0; j<=n; j++) add([mix(x,u,j/n),0,mix(z,v,j/n)],mix(w,h,j/n)+5);
  }
  return (x,z,r) => {
    if (r >= 0 && (campus && campus(x,z,r) || exclusions.some(site => site.occupies(x,z,r)))) return true;
    if (plots.some(test => test(x,z,r))) return true;
    return bins.get(key(x,z))?.some(([u,v,width,minRadius]) =>
      (u-x)**2+(v-z)**2 < Math.max(minRadius,width+r)**2) ?? false;
  };
}

const halfWidths = [0,2.1,3.3,4.4,5,1.56,.91,2.22];
// At shared OSM nodes even a narrow side road must cover the sidewalk
// of a wider arterial. Keep trails lower than vehicle pavement.
const roadHeight = .1;
const roadSteps = length => Math.ceil(length/4);

// Match a cross street to a visible, at-grade sample beyond its shoulder.
// An unprojected map coordinate can belong to a different leg at a bend.
function streetLinks(route, junctions, tiles, reserved) {
  const { point, yaw } = route.geo.track, links = [];
  const outlets = junctions.filter(j => j.name && !['236th St SW','NE 145th St','NE 130th St','Northgate Way','NE 103rd St',
    'NE 100th St','S 236th St','S 240th St','S 317th St','S 320th St'].includes(j.name));
  // A station's access street can end at the edge of the detailed site,
  // well before the next cross street. Only turn out if a mapped road is
  // actually available on the same side, never across a freeway or trail.
  for (const stop of route.stops) {
    if (stop.underground) continue;
    for (const dir of [-1,1]) {
      const end = stop.s-24+dir*(FRONTAGE_HALF-stop.s%2);
      if (junctions.some(j => Math.abs(j.s-end)<28)) continue;
      for (const side of [-1,1]) {
        if (frontage(route,end-dir,side)!=='street' || frontage(route,end+dir,side)!=='bank') continue;
        const s = end+dir*OUTLET_RADIUS;
        if (riverAt(route,s) || terrainAt(route,s).area==='tunnel') continue;
        outlets.push({s,shortSide:-side,turn:dir});
      }
    }
  }
  for (const {s,shortSide,turn} of outlets) {
    const hwy = expressway(route,s), c = Math.cos(yaw(s)), t = Math.sin(yaw(s));
    for (const side of [-1,1]) {
      if (side===shortSide || hwy && hwy.offset*side>0 || frontage(route,s,side,hwy)==='freeway') continue;
      const [ax,,az] = point(s,MID+side*RIM);
      const [cx,,cz] = point(s,MID+side*(OUTER+6));
      if (reserved(cx,cz,2)) continue;
      let best = turn ? 49 : 42, join;
      for (const tile of tiles) {
        const { center, edges } = tile;
        const du = cx-tile.x, dv = cz-tile.z;
        const px = du*center.c-dv*center.t, pz = du*center.t+dv*center.c;
        // A segment can extend half its length beyond the tile containing
        // its midpoint. Don't scan the rest of the route for a local join.
        if (px < -72 || px > span+72 || pz < -72 || pz > span+72) continue;
        for (const [kind,u,v,w,d,h0,h1] of tile.record[2]) {
          if (kind===4 || kind>5 || h0 || h1) continue;
          if (Math.abs((u+w)*scale/2-px)>72 || Math.abs((v+d)*scale/2-pz)>72) continue;
          const n = roadSteps(Math.hypot(w-u,d-v)*scale), half = halfWidths[kind];
          for (let j=0; j<n; j++) {
            const f = (j+.5)/n, a = mix(u,w,f)*scale, b = mix(v,d,f)*scale;
            const x = tile.x+a*center.c+b*center.t, z = tile.z-a*center.t+b*center.c;
            const dx = x-cx, dz = z-cz;
            const across = (dx*c-dz*t)*side, along = dx*t+dz*c;
            if (across < -4 || Math.abs(along) > (across+18)*.87) continue;
            const score = Math.hypot(across,along*1.35)+(kind===5 ? (turn ? 12 : 5) : 0);
            if (score >= best || edges.some(e => a*e.x+b*e.z >= e.limit-half*.5) ||
                reserved(x,z,half*.5) || reserved((ax+x)/2,(az+z)/2,4)) continue;
            best = score;
            join = {s,side,x,z,width:Math.min(4,half),y:BLOCK_Y+roadHeight+.024};
          }
        }
      }
      if (!join) continue;
      const beyond = roadReservation(ax,az,join.x,join.z,6);
      if (!turn) {
        links.push({...join,occupies:beyond});
        continue;
      }
      const [bx,,bz] = point(s,roadCenter(side)+side*OUTLET_RADIUS);
      const [dx,,dz] = point(s-turn*OUTLET_RADIUS,roadCenter(side));
      const corner = roadReservation(dx,dz,bx,bz,10);
      const approach = roadReservation(bx,bz,ax,az,7);
      links.push({...join,turn,occupies:(x,z,r) => corner(x,z,r) || approach(x,z,r) || beyond(x,z,r)});
    }
  }
  return links;
}

function roomFor({x,z,center,edges},reserved) {
  return (u,v,r) => edges.every(e => u*e.x+v*e.z < e.limit-r) &&
    !reserved(x+u*center.c+v*center.t,z-u*center.t+v*center.c,r);
}

function clipStreets(roads,open) {
  const runs = [];
  for (const [kind,u,v,w,d,h0=0,h1=0] of roads) {
    const ax = u*scale, az = v*scale, dx = (w-u)*scale, dz = (d-v)*scale;
    const length = Math.hypot(dx,dz), half = halfWidths[kind];
    const count = roadSteps(length);
    // A bridge clipped by a custom district or a neighborhood boundary
    // must taper to grade, not end with its deck in the air.
    const rise = t => {
      let h = mix(h0,h1,t)*scale/10;
      while (h > .001 && !open(ax+t*dx,az+t*dz,half+h*4)) h = Math.max(0,h-.4);
      return h;
    };
    let start = -1;
    for (let i = 0; i <= count; i++) {
      const t = (i+.5)/count;
      if (i < count && open(ax+t*dx, az+t*dz, half*.5)) {
        if (start < 0) start = i/count;
      } else if (start >= 0) {
        const end = i/count;
        runs.push([kind,ax+dx*start,az+dz*start,ax+dx*end,az+dz*end,rise(start),rise(end)]);
        start = -1;
      }
    }
  }
  return runs;
}

// Adjacent fixed samples can represent blocks hundreds of real meters
// apart. Stitch in the playable frame once, before either tile streams.
function joinBlocks(tiles,streets,reserved,links) {
  const nodes = new Map(), bins = new Map(), joins = [], driveways = [];
  const key = (x,z) => Math.floor(x/32)+Math.floor(z/32)*4096;
  const index = node => {
    const cell = key(node.x,node.z);
    if (!bins.has(cell)) bins.set(cell,[]);
    bins.get(cell).push(node);
  };
  for (const tile of tiles) {
    if (!tile.center.extension) continue;
    const open = roomFor(tile,reserved), {c,t} = tile.center;
    // I-5, SR 520 and their approaches already have a continuous alignment.
    // A second motorway from a rotated sample ends in the middle of town.
    tile.runs = clipStreets(tile.record[2].filter(([kind])=>kind!==4 && kind!==7),open);
    tile.ends = [];
    function end(kind,u,v,a,b,h) {
      const x = tile.x+u*c+v*t, z = tile.z-u*t+v*c;
      const id = Math.round(x*100)+Math.round(z*100)*4194304;
      if (nodes.has(id)) {
        const other = nodes.get(id);
        other.degree++;
        return other;
      }
      const len = Math.hypot(u-a,v-b);
      const dx = ((u-a)*c+(v-b)*t)/len, dz = ((v-b)*c-(u-a)*t)/len;
      const node = {tile,x,z,u,v,dx,dz,kind,h,degree:1,neighbors:[]};
      nodes.set(id,node);
      if (!h) index(node);
      return node;
    }
    for (const run of tile.runs) {
      const [kind,u,v,a,b,h,j] = run;
      const first = end(kind,u,v,a,b,h), last = end(kind,a,b,u,v,j);
      first.neighbors.push({run,next:last});
      last.neighbors.push({run,next:first});
    }
  }
  for (const node of nodes.values()) {
    if (node.degree!==1) continue;
    node.cut = !roomFor(node.tile,reserved)(node.u,node.v,halfWidths[node.kind]+5);
    // A clipped bridge needs a ground-level abutment, not a floating cap.
    if (node.h && node.cut) {
      const {run} = node.neighbors[0];
      run[node.u===run[1] && node.v===run[2] ? 5 : 6] = 0;
      node.h = 0;
    }
  }
  // Discard islands left by cutting a curved ramp or a parking aisle
  // twice. Never remove a street that owns a foreground connection.
  const removed = new Set();
  for (const node of nodes.values()) {
    if (node.visited || !node.cut || node.degree!==1) continue;
    const pending = [node], island = new Set();
    let length = 0, attached = false;
    while (pending.length) {
      const n = pending.pop();
      if (n.visited) continue;
      n.visited = true;
      if (n.degree===1 && !n.cut) attached = true;
      for (const {run,next} of n.neighbors) {
        if (island.has(run)) continue;
        island.add(run);
        length += Math.hypot(n.x-next.x,n.z-next.z);
        if (!next.visited) pending.push(next);
      }
    }
    if (length>44 || attached || links.some(l=>Math.hypot(l.x-node.x,l.z-node.z)<length+4)) continue;
    for (const run of island) removed.add(run);
  }
  for (const tile of tiles) if (tile.runs) {
    tile.runs = tile.runs.filter(r=>!removed.has(r));
    // Allow a side street to meet the middle of a long block. Matching
    // only endpoints leaves a gap where the next sample has no junction.
    const {c,t} = tile.center;
    for (const [kind,u,v,a,b,h,j] of tile.runs) {
      if (h || j) continue;
      const count = Math.ceil(Math.hypot(a-u,b-v)/7);
      for (let i=1; i<count; i++) {
        const p = mix(u,a,i/count), q = mix(v,b,i/count);
        index({tile,kind,x:tile.x+p*c+q*t,z:tile.z-p*t+q*c});
      }
    }
  }
  for (const {samples,half,divided,rampSide} of streets) {
    if (divided || rampSide) continue;
    const {path} = samples;
    for (let i=0; i<path.length; i++) {
      const {x,y,z} = path[i];
      if (y>=STREET_Y+.2) continue;
      const a = path[Math.max(i-1,0)], b = path[Math.min(i+1,path.length-1)];
      const dx = b.x-a.x, dz = b.z-a.z, length = Math.hypot(dx,dz);
      index({x,y,z,half,nx:-dz/length,nz:dx/length,terminal:i===0 || i===path.length-1});
    }
  }
  for (const tip of nodes.values()) {
    if (tip.degree!==1 || tip.joined || removed.has(tip.neighbors[0].run)) continue;
    const {x,z,kind,tile} = tip, {c,t} = tile.center;
    const end = tip.end = {u:tip.u,v:tip.v,kind,h:tip.h,cut:tip.cut};
    tile.ends.push(end);
    if (!tip.cut) continue;
    const cell = key(x,z), path = kind===6;
    let best = path ? 17 : 32, target;
    for (const i of [-1,0,1]) for (const j of [-4096,0,4096]) {
      for (const n of bins.get(cell+i+j) ?? []) {
        if (n.tile?.center===tile.center || n.joined || n.neighbors?.some(e=>removed.has(e.run) || e.next.h) ||
            path !== (n.kind===6)) continue;
        const u = n.x-x, v = n.z-z, length = Math.hypot(u,v);
        if (!length || length>best || !n.tile && length>16) continue;
        const forward = (u*tip.dx+v*tip.dz)/length;
        const back = n.degree===1 ? -(u*n.dx+v*n.dz)/length : .6;
        if (forward<.15 || back<0) continue;
        const score = length*(1.8-.45*forward-.35*back);
        if (score>=best || n.tile && (reserved(x+u*.25,z+v*.25,1) ||
            reserved(x+u*.5,z+v*.5,1) || reserved(x+u*.75,z+v*.75,1))) continue;
        if (!n.tile && driveways.some(near=>near(x+u*.25,z+v*.25,0) || near(x+u*.5,z+v*.5,0))) continue;
        target = n;
        best = score;
      }
    }
    if (!target) continue;
    tip.joined = true;
    if (target.degree===1) {
      target.joined = true;
      if (target.end) target.end.cut = false;
    }
    const u = target.x-x, v = target.z-z;
    end.to = [tip.u+u*c-v*t,(target.y ?? BLOCK_Y+(path ? .064 : roadHeight))-BLOCK_Y,tip.v+v*c+u*t];
    if (!target.tile) {
      // Reach street grade at the near curb, not halfway across the
      // traffic lane. Oblique joins need a longer flat landing.
      const across = target.terminal ? Math.hypot(u,v) : Math.abs(u*target.nx+v*target.nz);
      end.ramp = Math.max(.1,1-(target.half+.15)/across);
      driveways.push(roadReservation(x,z,target.x,target.z,halfWidths[kind]));
    }
    joins.push({x,z,occupies:roadReservation(x,z,target.x,target.z,halfWidths[kind]+.74)});
  }
  return joins;
}

function streets(root, b, runs, ends, rng) {
  const vertices = [], colors = [], verges = [];
  for (const [kind,ax,az,bx,bz,h0,h1] of runs) {
    const dx = bx-ax, dz = bz-az, length = Math.hypot(dx,dz), half = halfWidths[kind];
    const trail = kind === 6, motorway = kind === 4, divided = kind >= 2 && kind <= 4;
    const height = trail ? .064 : roadHeight;
    const corner = (t,offset,y) => [ax+dx*t+dz*offset/length,y,az+dz*t-dx*offset/length];
    verges.push(roadReservation(ax,az,bx,bz,half));
    const a = height+h0, c = height+h1;
    const A = (off,h=0) => corner(0,off,a+h), C = (off,h=0) => corner(1,off,c+h);
    const strip = (r,h,color,off=0,lap=0) => {
      const p = corner(-lap/length,off-r,a+h), q = corner(-lap/length,off+r,a+h);
      const u = corner(1+lap/length,off+r,c+h), v = corner(1+lap/length,off-r,c+h);
      vertices.push(...p,...q,...u,...p,...u,...v);
      colors.push(color,color);
    };
    strip(half+(trail ? .21 : .58),0,trail ? 0x86946d : 0xb2b3ab,0,.48);
    strip(half,.015,trail ? 0x838680 : asphalt,0,.58);
    if (divided || trail) strip(trail ? .036 : .079,.03,motorway ? paint : gold);
    if (kind === 3 || motorway || kind === 7) for (const k of [-1,1])
      strip(.057,.03,motorway && k < 0 ? gold : paint,k*(half-.31));
    if (Math.max(a,c) > .25) {
      b.beam(A(0,-.34),C(0,-.34),2*half+1.09,.64,0x8d918e);
      for (const k of [-1,1]) {
        const off = k*(half+.36);
        b.beam(A(off,.24),C(off,.24),.16,.54,0xc8caca);
        b.beam(A(off,.64),C(off,.64),.082,.09,0x43515c);
      }
      if (a > .7) {
        b.box(...A(0,-(a+.6)/2),half*.82,a-.32,.84,0x9da4a2,0,Math.atan2(dx,dz));
        b.beam(A(-half,-.72),A(half,-.72),.91,.33,0x939897);
      }
    }
    if (divided && length > 14 && rng() < .7) {
      const side = rng() < .5 ? -1 : 1;
      distantCar(b,...corner(.5,side*half*.51,(a+c)/2+.024),
        Math.atan2(dx,dz)+(side>0 ? PI : 0),Math.floor(rng()*1e6));
    }
  }
  for (const {u,v,kind,to,h,cut,ramp=1} of ends ?? []) {
    const path = kind===6, w = halfWidths[kind], y = (path ? .064 : roadHeight)+h;
    const shade = path ? 0x838680 : asphalt;
    if (to) {
      const [x,top,z] = to, dx = x-u, dz = z-v, length = Math.hypot(dx,dz);
      const at = (t,r,h) => [u+dx*t+dz*r/length,mix(y,top,Math.min(t/ramp,1))+h,v+dz*t-dx*r/length];
      const strip = (from,end,r,h,color) => {
        const a = at(from,-r,h), c = at(from,r,h), d = at(end,r,h), e = at(end,-r,h);
        vertices.push(...a,...c,...d,...a,...d,...e);
        colors.push(color,color);
      };
      strip(0,ramp,w+.48,0,0xb2b3ab);
      strip(0,ramp,w,.019,shade);
      if (ramp<1) strip(ramp,1+.45/length,w,.019,shade);
      else b.cyl(x,top-.018,z,w,.082,shade);
    }
    // At a park, river or rail reservation a street that cannot continue
    // finishes in a paved turning head, not a square slice of bridge deck.
    const r = to || path || !cut ? w : w+1.68;
    verges.push((x,z,radius) => (x-u)**2+(z-v)**2<(r+radius)**2);
    b.cyl(u,y-.067,v,r+.53,.131,0xb2b3ab);
    b.cyl(u,y-.02,v,r,.085,shade);
  }
  if (vertices.length) surfaceFinish(faces(root,vertices,colors).material,'asphalt');
  return verges;
}

function playingField(b, x, z, w, d, angle, sport) {
  if (w > d) {
    [w,d] = [d,w];
    angle += PI/2;
  }
  const court = /tennis|pickleball|basketball/.test(sport);
  const turf = court ? 0x46757e : sport === 'skateboard' ? 0x989e99 : 0x53854b;
  b.box(x,.012,z,w,.051,d,turf,0,angle);
  const c = Math.cos(angle), t = Math.sin(angle);
  const mark = (u,v,width,depth,h = .021,color = 0xe2e3d5) =>
    b.box(x+u*c+v*t,.042+h/2,z-u*t+v*c,width,h,depth,color,0,angle);
  if (/^(baseball|softball)/.test(sport)) {
    const r = w*.23, v = -d*.5+r*1.38;
    b.cyl(x+v*t,.047,z+v*c,r*1.23,.02,0xb4845d);
    b.box(x+v*t,.067,z+v*c,r,.02,r,turf,0,angle+PI/4);
    for (const k of [-1,1]) {
      mark(k*r,v,.46,.46,.074);
      mark(0,v+k*r,.46,.46,.074);
    }
  } else if (court || /soccer|football|futsal/.test(sport)) {
    for (const k of [-1,1]) {
      mark(0,k*(d/2-.48),w-.9,.089);
      mark(k*(w/2-.48),0,.089,d-.9);
      if (sport.includes('soccer')) {
        mark(0,k*d*.33,w*.56,.094);
        for (const end of [-1,1]) mark(end*w*.28,k*(d*.415-.24),.094,d*.17-.48);
      }
      if (sport.includes('basketball')) {
        mark(0,k*(d/2-.51),.12,.12,2.42,0x42515a);
        b.box(x+k*(d/2-.51)*t,2.44,z+k*(d/2-.51)*c,1.21,.72,.09,0xe3e4dc,0,angle);
      }
    }
    const net = /tennis|pickleball/.test(sport);
    mark(0,0,w-.9,.091,net ? .65 : .021);
    if (sport.includes('american_football'))
      for (let i=-4; i<=4; i++) if (i) mark(0,i*d/10,w-.9,.071);
  }
}

function populate(root, tile, reserved, links) {
  const { x, z, edges, center, record: [col,row,roads,blocks,houses,cover,fields] } = tile;
  const rng = random(Math.imul(col, 73693) + row*2089);
  const pick = colors => colors[Math.floor(rng()*colors.length)];
  const available = roomFor(tile,reserved);
  const b = new Parts(root,masonry), windows = b.layer(glazing);
  root.position.set(x, BLOCK_Y, z);
  root.rotation.y = center.angle;
  const verges = streets(root,b,tile.runs ?? clipStreets(roads,available),tile.ends,rng);
  const nearby = links.filter(link => (link.x-x)**2+(link.z-z)**2 < (span*1.5+90)**2);
  const open = (u,v,r) => available(u,v,r) &&
    !nearby.some(link => link.occupies(x+u*center.c+v*center.t,z-u*center.t+v*center.c,r));

  // Test the actual street-facing dimensions rather than a circumscribed
  // circle. A long building can sit beside the corridor without crossing it.
  const fit = (u,v,w,d,a) => {
    if (!open(u,v,1)) return 0;
    const c = Math.cos(a), t = Math.sin(a);
    let k = 1;
    for (const e of edges) {
      const width = w*Math.abs(e.x*c-e.z*t)+d*Math.abs(e.z*c+e.x*t);
      k = Math.min(k, 2*(e.limit-u*e.x-v*e.z-.5)/width);
    }
    for (; k>=.55; k-=.17) {
      if (open(u,v,k*Math.hypot(w,d)/2)) return k;
      const along = d > w, full = k*Math.max(w,d), across = k*Math.min(w,d);
      const n = Math.ceil(full/across);
      let clear = true;
      for (let i=0; i<n; i++) {
        const offset = full*((i+.5)/n-.5);
        if (!open(u+offset*(along ? t : c),v+offset*(along ? c : -t),.5*Math.hypot(across,full/n))) {
          clear = false;
          break;
        }
      }
      if (clear) return k;
    }
    return 0;
  };
  const caps = [], colors = [];
  for (const [u,v,w,d,degrees,h,kind,tone,outline] of blocks) {
    const px = u*scale, pz = v*scale, a = degrees*PI/180;
    const k = fit(px,pz,w*scale,d*scale,a);
    if (!k) continue;
    const width = w*scale*k, depth = d*scale*k, height = Math.max(4,h*.72);
    const glass = h > 32 || kind === 'o', shed = kind === 'w' || h <= 10 && w*d > 1200;
    const wall = glass ? 0x819da9 : shed ? 0xbebeb6 : pick(brick);
    const floors = shed ? 1 : Math.min(23, Math.max(1, Math.round(h/3.65)));
    const dy = height/floors;
    if (outline && k===1) {
      const ring = [];
      for (let j=0; j<outline.length; j+=2) ring.push(new Vector2(px+outline[j]*scale,pz+outline[j+1]*scale));
      if (ring.every(p => open(p.x,p.y,.4))) {
        for (const tri of ShapeUtils.triangulateShape(ring,[])) {
          for (const j of tri) caps.push(ring[j].x,height,ring[j].y);
          colors.push(roof[tone]);
        }
        for (let i=0; i<ring.length; i++) {
          const p = ring[i], q = ring[(i+1)%ring.length];
          const edge = (batch,y,w,h,color) => batch.beam([p.x,y,p.y],[q.x,y,q.y],w,h,color);
          edge(b,height/2-.16,.31,height+.31,wall);
          edge(b,height,.46,.26,0xc1c4bf);
          if (p.distanceTo(q)>3) edge(windows,height*.52,.34,height*(shed ? .24 : .79),0x425f70);
        }
        continue;
      }
    }
    b.box(px,height/2-.15,pz,width,height+.3,depth,wall,0,a);
    for (let i = 0; i < floors; i++)
      windows.box(px,dy*(i+(shed ? .72 : .52)),pz,width+.09,dy*(glass ? .78 : shed ? .17 : .48),depth+.09,
        glass ? 0x3f6a83 : 0x526672,0,a);
    if (floors > 1) {
      const c = Math.cos(a), s = Math.sin(a);
      for (let u=-width/2+2.6; u<width/2; u+=4.2)
        b.box(px+u*c,height/2,pz-u*s,.36,height,depth+.18,0xbaafa2,0,a);
      for (let v=-depth/2+2.6; v<depth/2; v+=4.2)
        b.box(px+v*s,height/2,pz+v*c,width+.18,height,.36,0xbbb7a9,0,a);
    }
    b.box(px,height+.14,pz,width+.36,.28,depth+.36,roof[tone],0,a);
    b.box(px,height+.6,pz,Math.min(7,width*.31),.96,Math.min(9,depth*.33),0x828b89,0,a);
    if (kind === 's' || kind === 'a') b.box(px,2.65,pz,width+1.47,.22,depth+1.47,0x4a5e69,0,a);
    if (shed) for (const side of [-1,1]) {
      const x = px+Math.cos(a)*width*.29*side, z = pz-Math.sin(a)*width*.29*side;
      b.box(x,height+.39,z,.98,.23,depth*.81,0xbcccd1,0,a);
    }
  }
  if (caps.length) surfaceFinish(faces(root,caps,colors).material,'concrete');
  for (const [u,v,w,d,degrees,meters,kind,tone] of houses) {
    const px = u*scale, pz = v*scale, bearing = degrees*PI/180;
    const k = fit(px,pz,w*scale,d*scale,bearing);
    if (!k) continue;
    const a = bearing+(w>d ? PI/2 : 0), width = Math.min(w,d)*scale*k, depth = Math.max(w,d)*scale*k;
    const two = meters ? meters >= 6 : rng() > .55;
    const h = meters ? Math.max(2.6,meters*.73-1) : two ? 4.52 : 2.72;
    const eave = Math.min(1.92,width*.265), tint = pick(clapboard);
    b.layer(siding).box(px,h/2-.15,pz,width,h+.3,depth,tint,0,a);
    for (const y of two ? [.28,.77] : [.56])
      windows.box(px,h*y,pz,width+.08,1.02,depth+.08,0x425b6c,0,a);
    b.box(px,h,pz,width+.41,.16,depth+.49,0xe3ded1,0,a);
    if (kind) b.add(kind===1 ? gable : hip,px,h+(kind===1 ? 0 : eave/2),pz,
      width+.59,eave,depth+.64,roof[tone],0,a);
    else b.box(px,h+.15,pz,width+.52,.22,depth+.56,roof[tone],0,a);
    b.box(px,h*.47,pz,.93,h*.93,depth+.15,0x795c4c,0,a);
    b.box(px,h*.47,pz,width+.15,h*.93,.81,0xd9c8ad,0,a);
    if (rng() < .42) b.box(px+.24*width*Math.cos(a),h+.42,pz-.24*width*Math.sin(a),.69,2.48,.81,0x956b56,0,a);
  }
  for (const [i,[u,v,w,d,degrees,sport]] of fields.entries()) {
    // A shared soccer/football field may have two OSM pitch outlines.
    if (i && fields[i-1][0] === u && fields[i-1][1] === v) continue;
    const px = u*scale, pz = v*scale, a = degrees*PI/180;
    const k = fit(px,pz,w*scale,d*scale,a);
    if (k) playingField(b,px,pz,w*scale*k,d*scale*k,a,sport);
  }
  const pitch = step*scale, cols = size/step;
  for (let i = 0; i < cover.length; i++) {
    const kind = cover[i];
    if (kind === ' ') continue;
    const px = (i%cols+.5)*pitch, pz = (Math.floor(i/cols)+.5)*pitch;
    const parking = kind === 'p' || kind === 'a';
    if (!open(px,pz,parking ? pitch/2 : 3)) continue;
    if (parking) {
      b.box(px,.01,pz,pitch,.039,pitch,0x727777);
      if (kind === 'a') continue;
      for (let j = -1.5; j <= 1.5; j++) {
        b.box(px+j*2.48,.047,pz,.083,.031,4.5,0xe0e2dc);
        if (j < 1.5 && rng() < .61)
          distantCar(b,px+j*2.48+1.24,.033,pz,rng() < .5 ? 0 : PI,Math.floor(rng()*1e6));
      }
    } else {
      // Second-growth Puget lowland forest: mostly Douglas fir, cedar and
      // hemlock, 20-35 m tall, with alder and maple at the edges.
      for (let j = 0; j < (kind === 'f' ? (ultra ? 5 : 3) : 1); j++) {
        const evergreen = rng() < (kind === 'f' ? .82 : .4);
        const u = px+rng()*5-2.5, v = pz+rng()*5-2.5;
        const height = evergreen ? 8+rng()*(kind === 'f' ? 22 : 12) : 5+rng()*7, seed = rng();
        // The aerial sample is clear, but a randomized tree can move
        // several meters from the sample, into a street or its connector.
        const radius = (evergreen ? .25 : .44)*height;
        if (open(u,v,radius) && !verges.some(occupied => occupied(u,v,radius)))
          woodland(b,u,0,v,height,evergreen,seed);
      }
    }
  }
  b.finish();
  root.traverse(o => { o.castShadow = false; });
}

// The shortened East Channel occupies much of the real hillside. Fit the
// connected 110th/112th blocks as a unit rather than clipping each street
// to a different mid-leg anchor. The first bend on 112th is the tie point.
export function southBellevueBlocks(frame,route,stop,ground) {
  const [center,z] = SOUTH_BELLEVUE.entries[1], x = center+MOUTH+LANE;
  const east = 9678, south = 1564, across = .2, along = .123;
  const district = group(frame);
  district.name = 'Enatai';
  district.position.set(x+6.2,0,z-5.8);
  district.rotation.y = (route.reverse ? 0 : PI)-route.geo.direction(stop.s,10);
  district.scale.set(across/scale,.45,along/scale);
  const c = Math.cos(district.rotation.y), s = Math.sin(district.rotation.y);
  const west = 9273, north = 876, eastEdge = 9818, southEdge = 2220;
  const inside = (u,v) => u>=(v<1605 ? west : 9470) && u<=(v<1670 ? 9680 : eastEdge) &&
    v>north && v<southEdge;
  const reserved = (u,v,r) => {
    if (!inside(east+u/scale,south+v/scale)) return true;
    const left = district.position.x+(u*across*c+v*along*s)/scale;
    const forward = district.position.z+(v*along*c-u*across*s)/scale;
    return left-r*across/scale < (forward > -24 ? 51 : 40);
  };
  for (let i=Math.floor(west/size); i<=Math.floor(eastEdge/size); i++)
    for (let j=Math.floor(north/size); j<=Math.floor(southEdge/size); j++) {
      const [, ,ways,buildings,houses,cover] = grid.get(i+','+j);
      const a = i*size, b = j*size;
      const roads = ways.filter(([kind,u,v,w,d]) => kind<=2 && inside(a+u,b+v) && inside(a+w,b+d));
      // Several detached homes on these streets have just building=yes.
      const lots = houses.concat(buildings.filter(([,,w,d,,h]) => w*d<900 && h<10)
        .map(([u,v,w,d,angle,h,,tone]) => [u,v,w,d,angle,h,2,tone]));
      const tile = group(district);
      populate(tile,{x:(a-east)*scale,z:(b-south)*scale,center:{angle:0,c:1,t:0},edges:[],
        record:[i,j,roads,[],lots,cover,[]]},reserved,[]);
      tile.position.y = .086-district.scale.y*(roadHeight+.015);
    }

  const project = (u,v) => {
    const dx = u-district.position.x, dz = v-district.position.z;
    return [east+(dx*c-dz*s)/across,south+(dx*s+dz*c)/along];
  };
  // The outbound bend brings the I-90 Trail up against the southwest
  // corner of the bank. Taper that corner away from the two bridge decks.
  const corner = route.reverse ? [[-99,60],[-96,94]] : [[-99,68,65],[-96,94,60]];
  const bank = [...corner,[-81,118],[-69,129],[-63,130],[-33,120],[-9,113],
    [14,135],[27,133],[60,120],[82,110],[103,105],[109,54]];
  const land = [], colors = [], shoreline = new Parts(frame), rng = random(1564);
  const toe = EAST_CHANNEL.water-STREET_Y-.5;
  const row = ([z,x,inner=44],t) => [mix(inner,x,t),.018,z];
  const foot = ([z,,inner=44]) => [inner-4,toe,z-4];
  const edge = ([z,x]) => [x+5,toe,z];
  const strip = (a,b,u,v,tint) => {
    land.push(...a,...b,...v,...a,...v,...u);
    colors.push(tint,tint);
  };
  for (let j=1; j<bank.length; j++) {
    const a = bank[j-1], b = bank[j];
    for (let k=0; k<5; k++) {
      const u = k/5, t = (k+1)/5;
      strip(row(a,u),row(b,u),row(a,t),row(b,t),0x77935b);
    }
    strip(row(a,1),row(b,1),edge(a),edge(b),0x9d947e);
    if (j<=2) strip(foot(a),foot(b),row(a,0),row(b,0),0x9d947e);
    const length = Math.hypot(b[1]-a[1],b[0]-a[0]);
    for (let d=0;d<length;d+=1.5+rng()) {
      const x = mix(a[1],b[1],d/length), z = mix(a[0],b[0],d/length);
      stone(shoreline,x+4.72,toe+.91,z,.83+rng()*.86,rng());
      if (rng()<.58) woodland(shoreline,x-.53,0,z,4+7*rng(),rng()<.69,rng());
    }
  }
  shoreline.finish();
  strip(foot(bank[0]),row(bank[0],0),edge(bank[0]),row(bank[0],1),0x9d947e);
  const slope = faces(frame,land,colors);
  ground?.drape(slope,null,null,project);

  // Taper from the full-width crosswalk to the unmarked residential road.
  const vertices = [], tints = [];
  const turn = (u,j) => {
    const t = j/12, v = Math.sign(u)*(halfWidths[1]+(Math.abs(u)>CURB ? .58 : 0))*across/scale;
    const endX = district.position.x-c*v, endZ = district.position.z+s*v;
    const control = endX+(z+u-endZ)*s/c;
    return [mix(mix(x,control,t),mix(control,endX,t),t),.086,mix(z+u,endZ,t*t)];
  };
  for (const [l,r,tint] of [[-WALK,-CURB,sidewalk],[-CURB,CURB,asphalt],[CURB,WALK,sidewalk]])
    for (let j=0; j<12; j++) {
      vertices.push(...turn(l,j),...turn(r,j),...turn(r,j+1),...turn(l,j),...turn(r,j+1),...turn(l,j+1));
      tints.push(tint,tint);
    }
  // SE 34th bends into 113th Avenue and joins the south approach at
  // SE 30th Street. This is not a dead-end ramp beside the wetland.
  const dx = (9816-east)*across, dz = (1834-south)*along;
  const feed = (u,t) => [mix(33.95+1.21*u,district.position.x+dx*c+dz*s,t),
    mix(.121,.098,t),mix(-54.28+u,district.position.z+dz*c-dx*s+u*.43,t)];
  for (const [l,r,tint] of [[-2.1,-.076,asphalt],[-.076,.076,gold],[.076,2.1,asphalt]]) {
    const a = feed(l,0), b = feed(r,0), u = feed(l,1), v = feed(r,1);
    vertices.push(...a,...b,...v,...a,...v,...u);
    tints.push(tint,tint);
  }
  surfaceFinish(faces(frame,vertices,tints).material,'asphalt');
}

export class StationBlocks {
  constructor(parent, route, overpasses = overheadRoads(route), junctions = intersections(route)) {
    this.root = group(parent);
    this.centers = anchors(route);
    this.bases = busBases(route);
    this.banks = riverBanks(route);
    this.streets = extensionRoads(route,junctions,overpasses);
    this.sites = extensionBlocks(route,this.streets,overpasses.concat(this.bases),junctions);
    this.reserved = footprint(route,this.centers,overpasses.concat(this.bases,this.streets,this.sites),this.banks);
    this.tiles = [];
    for (const center of this.centers) {
      const { x, z, xy, edges, c, t } = center;
      for (const record of tiles) {
        const u = (record[0]*size-xy[0])*scale, v = (record[1]*size-xy[1])*scale;
        if (Math.abs(u+span/2) > 1570 || Math.abs(v+span/2) > 1570) continue;
        const local = [];
        const outside = edges.some(e => {
          const limit = e.limit-u*e.x-v*e.z;
          if (limit < -span*(Math.max(-e.x,0)+Math.max(-e.z,0))-40) return true;
          if (limit < span*(Math.max(e.x,0)+Math.max(e.z,0))+40) local.push({ ...e, limit });
          return false;
        });
        if (!outside) this.tiles.push({ x:x+u*c+v*t, z:z-u*t+v*c, record, center, edges:local });
      }
    }
    this.links = streetLinks(route,junctions,this.tiles,this.reserved);
    this.approaches = this.links.concat(joinBlocks(this.tiles,this.streets,this.reserved,this.links));
  }
  // Project an entire background quad with one anchor; interpolating
  // between distant districts would smear the photograph at the boundary.
  projection(x,z) {
    let nearest, best = Infinity;
    for (const center of this.centers) {
      const d = (x-center.x)**2+(z-center.z)**2;
      if (d < best) {
        best = d;
        nearest = center;
      }
    }
    const { x:cx, z:cz, xy, c, t } = nearest;
    return (u,v) => [xy[0]+((u-cx)*c-(v-cz)*t)/scale, xy[1]+((v-cz)*c+(u-cx)*t)/scale];
  }
  update(x,z,range) {
    this.root.visible = range > 0;
    if (!range) return;
    const cx = Math.round(x/64)*64, cz = Math.round(z/64)*64, far = Math.ceil(range/64)*64;
    if (this.x === cx && this.z === cz && this.far === far) return;
    this.x = cx;
    this.z = cz;
    this.far = far;
    for (const tile of this.tiles) {
      const { c, t } = tile.center, u = cx-tile.x, v = cz-tile.z;
      const dx = Math.max(0, Math.abs(u*c-v*t-span/2)-span/2);
      const dz = Math.max(0, Math.abs(v*c+u*t-span/2)-span/2);
      if (dx*dx+dz*dz < (far+90)**2) {
        if (!tile.root) {
          tile.root = group(this.root);
          populate(tile.root, tile, this.reserved, this.approaches);
        }
      } else if (tile.root) {
        dispose(tile.root);
        tile.root = null;
      }
    }
  }
}
