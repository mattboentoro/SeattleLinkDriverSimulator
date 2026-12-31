import { airportDistrict, basemap, bellevueStop, inBellevue, inExtension, inSeattleDistrict, landmarks, project, stadiumDistrict } from './geography.js';
import { clamp } from './drive.js';
import atlas from './metro-atlas.json' with { type: 'json' };
import { highwayLabels, routeShield, streetsFor } from './road-guides.js';

const places = [
  ['SEATTLE', 47.612, -122.331], ['BELLEVUE', 47.612, -122.19],
  ['REDMOND', 47.678, -122.128], ['LYNNWOOD', 47.827, -122.307],
  ['SHORELINE', 47.755, -122.35], ['KIRKLAND', 47.682, -122.198],
  ['RENTON', 47.48, -122.21], ['BURIEN', 47.47, -122.35],
  ['KENT', 47.38, -122.235], ['FEDERAL WAY', 47.313, -122.335],
  ['Mercer Island', 47.552, -122.228], ['Lake Washington', 47.616, -122.261],
  ['Puget Sound', 47.545, -122.461], ['Lake Sammamish', 47.609, -122.091],
  ['Lake Union', 47.64, -122.335], ['Elliott Bay', 47.601, -122.376],
  ['Green Lake', 47.678, -122.338], ['Union Bay', 47.65, -122.277]
].map(([name, lat, lon]) => ({ name, xy: project(lat, lon) }));

const line = (ctx, pts) => {
  ctx.moveTo(...pts[0]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(...pts[i]);
};

function drawAerial(ctx, image, scale, [cx, cz], w, h) {
  const left = cx - w / (2 * scale), top = cz - h / (2 * scale);
  const right = 2 * cx - left, bottom = 2 * cz - top;
  ctx.save();
  ctx.fillStyle = '#233f4b';
  for (const r of [atlas.north, atlas.south, atlas.east, atlas.seattle, atlas.bellevue]) {
    const x = Math.max(left, r.west), z = Math.max(top, r.north);
    const dx = Math.min(right, r.west + r.width * r.meters) - x;
    const dz = Math.min(bottom, r.north + r.height * r.meters) - z;
    if (dx <= 0 || dz <= 0) continue;
    ctx.globalAlpha = 1;
    ctx.fillRect(x, z, dx, dz);
    ctx.globalAlpha = Math.min(.43, (scale - .05) * 3.6);
    ctx.drawImage(image, r.x + (x-r.west) / r.meters, r.y + (z-r.north) / r.meters,
      dx / r.meters, dz / r.meters, x, z, dx, dz);
  }
  ctx.restore();
}

// The close-up map and the 3D blocks use the same OSM features. Keep the
// map in full-size meters, and only build paths for tiles in the viewport.
const neighborhoodPaths = new WeakMap();
const neighborhoodZoom = .15;
function drawNeighborhoods(c, scale, [cx,cz], w, h, { size, tiles }) {
  const reachX = w/(2*scale)+size, reachZ = h/(2*scale)+size;
  const visible = [];
  for (const tile of tiles) {
    const [col,row,roads,blocks,homes] = tile, x = col*size, z = row*size;
    if (Math.abs(x+size/2-cx)>reachX || Math.abs(z+size/2-cz)>reachZ) continue;
    let paths = neighborhoodPaths.get(tile);
    if (!paths) {
      paths = Array.from({length:8},() => new Path2D());
      for (const [kind,u,v,a,b] of roads) {
        paths[kind].moveTo(x+u,z+v);
        paths[kind].lineTo(x+a,z+b);
      }
      const buildings = paths[0];
      for (const lots of [blocks,homes]) for (const [u,v,width,depth,angle,,,,ring] of lots) {
        if (ring) {
          buildings.moveTo(x+u+ring[0],z+v+ring[1]);
          for (let j=2; j<ring.length; j+=2) buildings.lineTo(x+u+ring[j],z+v+ring[j+1]);
        } else {
          const a = angle*Math.PI/180, cos = Math.cos(a), sin = Math.sin(a);
          for (const [i,k] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
            const dx = i*width/2, dz = k*depth/2;
            const px = x+u+dx*cos+dz*sin, pz = z+v-dx*sin+dz*cos;
            if (i===-1 && k===-1) buildings.moveTo(px,pz);
            else buildings.lineTo(px,pz);
          }
        }
        buildings.closePath();
      }
      neighborhoodPaths.set(tile,paths);
    }
    visible.push(paths);
  }
  c.fillStyle = '#526e7b';
  for (const paths of visible) c.fill(paths[0]);
  for (const [kind,width,color] of [[6,1.8,'#6c9986'],[5,3.1,'#5b7479'],[1,6,'#637d84'],
    [2,9,'#739198'],[3,12,'#7d979e'],[7,6,'#7d979e'],[4,15,'#91a3a3']]) {
    c.strokeStyle = color;
    c.lineWidth = Math.max(.7/scale,width);
    for (const paths of visible) c.stroke(paths[kind]);
  }
}

function drawBellevue(c, scale, stroke) {
  const d = basemap.bellevueDistrict;
  const shape = (points, fill) => {
    c.beginPath();
    line(c, points);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  };
  for (const park of [d.park, d.isan]) shape(park, '#387560');
  for (const verge of d.verges) shape(verge, '#386352');
  for (const lot of d.lots) shape(lot, '#485d69');
  for (const drive of d.drives) stroke(drive, '#83989b', Math.max(.78, scale*4.1));
  shape(d.lake, '#0b293e');
  for (const street of d.streets) stroke(street, '#526e79', Math.max(1.1, 11 * scale));
  for (const road of d.freeway) stroke(road, '#879395', 21 * scale);
  for (const ramp of d.ramps) stroke(ramp, '#72888f', Math.max(1, 6 * scale));
  stroke(d.eastrail, '#6cd49e', Math.max(1.35, 5 * scale));
  stroke(d.transitCenter, '#8eb9bf', 19 * scale);
  for (const [blocks, color] of [[d.blocks, '#45616e'], [d.eastMain, '#586f7a'], [d.wilburton, '#5a7783'],
    [d.frontage, '#78929a'],
    [d.medical, '#647f91'], [d.towers, '#89a6b7']]) {
    for (const [x, z, w, h, height] of blocks) {
      c.fillStyle = height > 135 ? '#b4ced4' : color;
      c.fillRect(x - w / 2, z - h / 2, w, h);
    }
  }
  if (scale <= neighborhoodZoom) {
    c.fillStyle = '#51727b';
    for (const [x, ...row] of d.homes) for (const z of row) c.fillRect(x - 7, z - 9, 14, 18);
  }
  shape(d.cityHall, '#b47962');
  shape(d.meydenbauer, '#af9b7a');
  shape(d.plaza, '#9abbbe');
  if (scale > .17) {
    shape(d.southGarage,'#89a6b7');
    shape(d.garagePond,'#0b293e');
    for (const side of [-1, 1]) {
      stroke([[9685 + 8 * side,-883],[9679 + 8 * side,-991]], '#b7d9e0', 5 * scale);
      stroke([[9567,-1694 + 8 * side],[9683,-1694 + 8 * side]], '#b7d9e0', 5 * scale);
    }
    stroke([[10240,-1970],[10246,-2085]], '#b7d9e0', 21 * scale);
  }
}

function drawAirport(c, scale, stroke) {
  const { runways, terminal, north, south, arrivals, walkway, garage, spirals, curb, links, lots, roads,
    tower, bowLake, angleLake } = airportDistrict;
  const shape = (points, fill) => {
    c.beginPath();
    line(c, points);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  };
  shape(bowLake, '#0b293e');
  shape(angleLake, '#0b293e');
  for (const [x, z, u, v] of runways) {
    stroke([[x,z],[u,v]], '#6a828e', 46 * scale);
    c.setLineDash([22,22]);
    stroke([[x,z],[u,v]], '#c9d9dd', Math.max(.6, 3 * scale));
    c.setLineDash([]);
  }
  for (const lot of lots) shape(lot, '#4c6677');
  for (const path of roads) stroke(path, '#58727e', Math.max(1.1, 13 * scale));
  for (const building of [terminal, north, south, arrivals]) shape(building, '#72909d');
  stroke(curb, '#9aa5a2', 12 * scale);
  stroke(walkway, '#b7ccd7', Math.max(1.4, 11 * scale));
  shape(garage, '#576e83');
  c.fillStyle = '#8ca4ad';
  for (const p of spirals) {
    c.beginPath();
    c.arc(...p, 13, 0, 2 * Math.PI);
    c.fill();
  }
  c.fillRect(tower[0] - 10, tower[1] - 10, 20, 20);
  for (const path of links) stroke(path, '#b2d9da', Math.max(1.3, 5 * scale));
}

function drawStadiums(c, scale, stroke) {
  const shape = (points, fill, outline) => {
    c.beginPath();
    line(c, points);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    if (outline) {
      c.strokeStyle = outline;
      c.lineWidth = .95 / scale;
      c.stroke();
    }
  };
  const { football, ballpark, roof, garage, eventCenter, railway, busway, trail, ramps, parks, blocks, royalBrougham } = stadiumDistrict;
  for (const p of parks) shape(p, '#28564e');
  for (const p of blocks) shape(p, '#395662');
  for (const lots of [stadiumDistrict.buildings, stadiumDistrict.industrial]) {
    for (const [x, y, w, h, , type] of lots) {
      c.fillStyle = type === 'garage' ? '#637984' : '#405d67';
      c.fillRect(x - w / 2, y - h / 2, w, h);
    }
  }
  stroke([[-1067,120],[-1067,1820]], '#576e7a', scale * 21);
  stroke([[-996,1080],[-996,1540]], '#526973', scale * 10);
  stroke([[-1250,1078],[-680,1080]], '#687a82', scale * 18);
  stroke([[-973,1062],[-972,1104],[-964,1114]], '#92b8c4', scale * 7);
  for (const p of [eventCenter, garage]) shape(p, '#536773', '#637b86');
  stroke(railway, '#142c3e', 37 * scale);
  for (const offset of [-13, 0, 13])
    stroke(railway.map(([x, z]) => [x + offset, z]), '#788994', Math.max(.68, 3.5 * scale));
  stroke(royalBrougham, '#7c8585', scale * 14);
  stroke(busway, '#a2715b', 9 * scale);
  stroke(trail, '#61b78b', Math.max(1.3, scale * 6));
  for (const ramp of ramps) stroke(ramp, '#647d85', Math.max(.95, scale * 10));
  shape(football, '#306195', '#8ea8c9');
  shape([[-924,431],[-822,431],[-822,648],[-924,648]], '#172b40');
  shape([[-904,483],[-845,483],[-845,595],[-904,595]], '#53935b');
  shape(ballpark, '#283b42', '#93a4a9');
  shape([[-988,904],[-903,904],[-865,947],[-865,1006],[-988,1006]], '#42815c');
  shape([[-988,966],[-948,966],[-948,1006],[-988,1006]], '#bd8057');
  shape(roof, '#8e9ba5', '#b0bdc2');
  if (scale > .1) {
    shape(stadiumDistrict.unionPlaza,'#997b70');
    for (const r of stadiumDistrict.stairRoofs) shape(r,'#316965','#8eb9bf');
  }
}

export class RailMap {
  constructor(canvas, select, { aerial, stationBlocks, loadDetails }) {
    this.canvas = canvas;
    this.aerial = aerial;
    this.stationBlocks = stationBlocks;
    this.loadDetails = loadDetails;
    this.ctx = canvas.getContext('2d');
    this.select = select;
    this.pointers = new Map();
    this.roads = [basemap.streets, basemap.arterials, basemap.roads].map(lines => {
      const path = new Path2D();
      for (const pts of lines) line(path, pts);
      return path;
    });
    this.bind();
    new ResizeObserver(() => {
      if (this.routes && canvas.clientWidth) this.resize();
    }).observe(canvas);
  }

  show(routes, drive) {
    this.routes = routes;
    // The two branches reuse the same stop codes after Chinatown. Keep
    // each shared station once, but retain both branches and their pins.
    this.stops = routes.flatMap((r, i) => i ? r.stops.filter(st => st.services.length === 1) : r.stops);
    this.terminals = new Set(routes.flatMap(r => [r.stops[0], r.stops.at(-1)]));
    // streetsFor returns the same entries for the shared corridor.
    this.streetLabels = new Map();
    for (const r of routes) for (const street of streetsFor(r.line))
      this.streetLabels.set(street, r.geo.locate(r.geo.outbound(street[0])));
    this.tracks = routes.map(r => r.geo.points);
    if (routes.length > 1) {
      // The tracks split several survey points beyond the last shared stop.
      const [one, two] = this.tracks;
      const split = one.findIndex(([x, y], i) => x !== two[i][0] || y !== two[i][1]);
      this.shared = one.slice(0, split);
      this.tracks = this.tracks.map(points => points.slice(split - 1));
    }
    this.drive = drive;
    this.index = drive?.next ?? -1;
    this.focused = null;
    this.center = null;
    this.resize();
    if (drive) {
      const { route } = drive;
      const at = route.geo.outbound(drive.s);
      if (at >= 4915 && at <= (route.line === 1 ? 5255 : 5285)) this.focusDistrict(route);
      else if (route.line === 1 && at >= 8190 && at <= 9200)
        this.focus(route.geo.locate(drive.s), Math.min(this.w / 2310, this.h / 2220, .21));
      else if (inBellevue(route, drive.s)) this.focusBellevue(route.geo.locate(drive.s));
      else if (inExtension(route,at) || inSeattleDistrict(route,at)) this.focusExtension(route.geo.locate(drive.s));
      else this.focus(route.geo.locate(drive.s), .05);
    }
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!w || !h) return;
    this.w = w;
    this.h = h;
    this.dpr = Math.min(devicePixelRatio, 2.5);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    const points = this.routes.flatMap(r => r.geo.points);
    const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
    this.base = Math.max(.001, Math.min((w - 91) / (Math.max(...xs) - Math.min(...xs)),
      (h - 81) / (Math.max(...ys) - Math.min(...ys))));
    this.middle = [(Math.max(...xs) + Math.min(...xs)) / 2, (Math.max(...ys) + Math.min(...ys)) / 2];
    if (!this.center || this.overview) this.fit();
    else this.draw();
  }
  fit() {
    this.overview = true;
    this.focused = null;
    this.center = this.middle.slice();
    this.scale = this.base;
    this.draw();
  }
  focus(xy, scale = .085) {
    this.center = xy.slice();
    this.overview = false;
    this.scale = Math.max(this.scale, scale);
    this.draw();
  }
  focusStop(stop) {
    const route = this.routes.find(r => r.stops.includes(stop));
    const marker = route.geo.outbound(stop.s);
    if (stop.code === 53 || stop.code === 54) this.focusDistrict(route);
    else if (inExtension(route,marker) || inSeattleDistrict(route,marker)) this.focusExtension(stop.xy);
    else if (stop.name === 'South Bellevue') this.focus(stop.xy, Math.min(this.w/1180,this.h/1060,.48));
    else if (bellevueStop(route, stop)) this.focusBellevue(stop.xy);
    else if (route.line === 1 && stop.code >= 63 && stop.code <= 65) {
      const [x, y] = stop.xy;
      this.scale = this.base;
      this.focus([x + (stop.code === 65 ? 250 : -210), y],
        Math.min(this.w / 1520, this.h / 1420, .35));
    } else this.focus(stop.xy);
  }
  focusExtension(xy) {
    this.focus(xy,Math.min(this.w/1240,this.h/1120,.47));
  }
  focusBellevue([x, z]) {
    this.scale = this.base;
    const downtown = x < 9830 && z < -1410;
    if (downtown) this.focus([9620,-1500], Math.min((this.w - 30) / 1780, (this.h - 74) / 1180, .4));
    else this.focus([x - 140, z + (x > 9830 ? 100 : -245)], Math.min(this.w / 1370, this.h / 1170, .48));
  }
  focusDistrict(route) {
    const east = route.line === 2;
    this.scale = this.base;
    this.focus(east ? [-20, 705] : [-700, 705],
      Math.min((this.w - 140) / (east ? 2340 : 1490), (this.h - 75) / 1230, .38));
  }
  zoom(factor, x = this.w / 2, y = this.h / 2) {
    const old = this.scale;
    this.scale = clamp(old * factor, this.base, .59);
    this.center[0] += (x - this.w / 2) * (1 / old - 1 / this.scale);
    this.center[1] += (y - this.h / 2) * (1 / old - 1 / this.scale);
    this.overview = false;
    this.draw();
  }
  xy([x, y]) {
    return [this.w / 2 + (x - this.center[0]) * this.scale, this.h / 2 + (y - this.center[1]) * this.scale];
  }
  bind() {
    const canvas = this.canvas, pts = this.pointers;
    const pos = e => {
      const rect = canvas.getBoundingClientRect();
      return [e.clientX - rect.left, e.clientY - rect.top];
    };
    const distance = () => {
      const [a, b] = pts.values();
      return Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1]));
    };
    canvas.onwheel = e => {
      e.preventDefault();
      this.zoom(Math.exp(-e.deltaY * .0028), ...pos(e));
    };
    canvas.onpointerdown = e => {
      canvas.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, pos(e));
      this.click = pts.size === 1 ? pos(e) : null;
    };
    canvas.onpointermove = e => {
      const prev = pts.get(e.pointerId);
      if (!prev) return;
      const [x, y] = pos(e), before = pts.size === 2 ? distance() : 0;
      pts.set(e.pointerId, [x, y]);
      if (before) {
        const [a, b] = pts.values();
        this.zoom(distance() / before, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
        return;
      }
      if (this.click && Math.hypot(x - this.click[0], y - this.click[1]) > 5) this.click = null;
      this.center[0] = clamp(this.center[0] - (x - prev[0]) / this.scale, -17200, 22500);
      this.center[1] = clamp(this.center[1] - (y - prev[1]) / this.scale, -27500, 36000);
      this.overview = false;
      this.draw();
    };
    canvas.onpointerup = e => {
      pts.delete(e.pointerId);
      if (!this.click) return;
      const [x, y] = pos(e);
      let nearest = null, radius = 16;
      for (const mark of this.hits) {
        const d = Math.hypot(mark.x - x, mark.y - y);
        if (d < radius) { radius = d; nearest = mark; }
      }
      if (nearest?.stop !== undefined) this.select(nearest.stop);
      else if (nearest) {
        this.focused = nearest.pin;
        this.focus(nearest.pin.xy, .136);
      }
    };
    canvas.onpointercancel = canvas.onlostpointercapture = e => pts.delete(e.pointerId);
    document.getElementById('zoom-in').onclick = () => this.zoom(1.75);
    document.getElementById('zoom-out').onclick = () => this.zoom(1 / 1.75);
    document.getElementById('zoom-fit').onclick = () => this.fit();
    document.getElementById('downtown').onclick = () => {
      this.focused = null;
      this.scale = this.base;
      this.focus(project(47.6061, -122.3361), Math.min(this.h / (this.w < 420 ? 5100 : 4500), this.w / 4570));
    };
  }

  draw() {
    const { ctx: c, w, h, dpr, routes, scale } = this;
    const [route, second] = routes;
    const showSouth = route.line === 1, showEast = route.line === 2 || !!second;
    this.hits = [];
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = '#233f4b';
    c.fillRect(0, 0, w, h);
    c.save();
    c.translate(...this.xy([0, 0]));
    c.scale(scale, scale);
    c.lineJoin = c.lineCap = 'round';
    if (scale > .05) {
      if (this.aerial) drawAerial(c, this.aerial, scale, this.center, w, h);
      else if (this.loadDetails) {
        const load = this.loadDetails;
        this.loadDetails = null;
        load().then(({aerial,stationBlocks}) => {
          this.aerial = aerial;
          this.stationBlocks = stationBlocks;
          this.draw();
        }).catch(error => {
          this.loadDetails = load;
          document.getElementById('map-note').textContent = `Could not load map details: ${error.message}`;
        });
      }
    }
    const { north, south, east } = basemap.extensionDistricts;
    const districts = [north];
    if (showSouth) districts.push(south);
    if (showEast) districts.push(east);
    const fill = (rings,color) => {
      c.fillStyle = color;
      for (const ring of rings) {
        c.beginPath();
        line(c,ring);
        c.closePath();
        c.fill();
      }
    };
    if (scale > .04) for (const district of districts) {
      fill(district.parks,'#386352');
      fill(district.water,'#0b293e');
    }
    c.fillStyle = '#0b293e';
    c.strokeStyle = '#315368';
    c.lineWidth = 1 / scale;
    for (const rings of basemap.water) {
      c.beginPath();
      for (const pts of rings) {
        line(c, pts);
        c.closePath();
      }
      c.fill('evenodd');
      c.stroke();
    }
    if (scale > .027) {
      c.strokeStyle = '#314e59';
      c.lineWidth = clamp(7 * scale, .68, 2.2) / scale;
      c.stroke(this.roads[0]);
    }
    c.strokeStyle = '#3c5964';
    c.lineWidth = Math.min(2.9, .55 + 14 * scale) / scale;
    c.stroke(this.roads[1]);
    c.strokeStyle = '#506b74';
    c.lineWidth = Math.min(4.2, 1 + 19 * scale) / scale;
    c.stroke(this.roads[2]);
    if (scale > neighborhoodZoom && this.stationBlocks) drawNeighborhoods(c,scale,this.center,w,h,this.stationBlocks);
    const stroke = (pts, col, width) => {
      c.beginPath();
      line(c, pts);
      c.strokeStyle = col;
      c.lineWidth = width / scale;
      c.stroke();
    };
    if (scale > .04) drawStadiums(c, scale, stroke);
    if (scale > .1) for (const district of districts) {
      if (district.buildings) fill(district.buildings,'#678796');
      fill(district.garages,'#89a6b7');
      for (const drive of district.drives) stroke(drive,'#8eb9bf',Math.max(1.1,scale*6));
      if (district.bridge) stroke(district.bridge,'#bde3db',Math.max(1.6,scale*5));
    }
    if (showSouth && scale > .017) drawAirport(c, scale, stroke);
    if (showEast && scale > .055) drawBellevue(c, scale, stroke);
    if (this.drive) stroke(basemap.routes[2 - route.line].points, route.line === 1 ? '#397bb5' : '#24846e', 2.35);
    for (const points of this.tracks) stroke(points, '#071c2d', 7.3);
    if (second) {
      stroke(this.shared, '#071c2d', 9.3);
      c.save();
      c.translate(-1.6 / scale, 0);
      stroke(this.shared, route.bright, 3.4);
      c.translate(3.2 / scale, 0);
      stroke(this.shared, second.bright, 3.4);
      c.restore();
    }
    for (const [i, points] of this.tracks.entries()) stroke(points, routes[i].bright, 4.3);
    if (scale > .09) stroke(stadiumDistrict.metroBridge, '#b0c7ce', Math.max(1.2, scale * 3));
    for (const r of routes) for (const section of r.geo.sections) {
      if (section.kind !== 'tunnel') continue;
      stroke(section.points, '#272a47', 5);
      c.setLineDash([5 / scale, 5 / scale]);
      stroke(section.points, '#d5b5ff', 3);
      c.setLineDash([]);
    }
    c.restore();
    const reserved = [[w - 50, 0, w, 135], [0, 0, 120, 44], [0, h - 32, 100, h], [w - 221, h - 19, w, h]];
    const visible = (x, y) => x >= -6 && x <= w + 6 && y >= -6 && y <= h + 6;
    const dot = (x, y, radius, inner, outer, strokeWidth, right) => {
      c.beginPath();
      c.arc(x, y, radius, 0, Math.PI * 2);
      c.fillStyle = inner;
      c.fill();
      c.strokeStyle = outer;
      c.lineWidth = strokeWidth;
      c.stroke();
      if (right) {
        c.beginPath();
        c.arc(x, y, radius, -Math.PI / 2, Math.PI / 2);
        c.strokeStyle = right;
        c.stroke();
      }
    };
    const label = (name, x, y, fill, size, side = 1, dy = 0, weight = 600) => {
      c.font = `${weight} ${size}px Inter, sans-serif`;
      c.textBaseline = 'middle';
      c.textAlign = 'left';
      const width = c.measureText(name).width;
      const positions = side ? [side, -side] : [0];
      for (const dir of positions) {
        const left = dir > 0 ? x + 10 : dir < 0 ? x - width - 10 : x - width / 2;
        const rect = [left - 3, y - size * .65 + dy - 2, left + width + 3, y + size * .65 + dy + 2];
        const [a, b, u, v] = rect;
        if (a < 4 || b < 4 || u > w - 4 || v > h - 4) continue;
        if (reserved.some(r => a < r[2] && u > r[0] && b < r[3] && v > r[1])) continue;
        c.lineWidth = 3.6;
        c.lineJoin = 'round';
        c.strokeStyle = '#102938';
        c.strokeText(name, left, y + dy);
        c.fillStyle = fill;
        c.fillText(name, left, y + dy);
        reserved.push(rect);
        return true;
      }
      return false;
    };
    const dots = [];
    const radius = clamp(2.4 + scale * 95, 2.8, 5);
    for (const [i, st] of this.stops.entries()) {
      const [x, y] = this.xy(st.xy);
      if (!visible(x, y)) continue;
      const current = i === this.index;
      const tone = st.underground ? '#d5b5ff' : (second && st.services[0] === 2 ? second : route).bright;
      const shared = second && !st.underground && st.services.length > 1;
      if (current) dot(x, y, radius + 6, '#07182899', '#ffffffae', 1.75);
      dot(x, y, current ? radius + 1.4 : radius, current ? '#fff' : '#0b2231', tone, 2.1, shared && second.bright);
      reserved.push([x - 5, y - 5, x + 5, y + 5]);
      this.hits.push({ x, y, stop: i });
      dots.push({ x, y, st, current });
    }
    const pins = [];
    for (const pin of landmarks) {
      const [x, y] = this.xy(pin.xy);
      if (!visible(x, y)) continue;
      if (scale < .025 && !['needle', 'football', 'campus', 'airport', 'bellevue', 'husky'].includes(pin.kind)) continue;
      if (scale < .012 && !['needle', 'football', 'campus', 'airport'].includes(pin.kind)) continue;
      const r = scale < .02 ? 3.5 : 4.5;
      c.save();
      c.translate(x, y);
      c.rotate(Math.PI / 4);
      c.fillStyle = '#ffcd75';
      c.strokeStyle = '#3d3326';
      c.lineWidth = 1.4;
      c.fillRect(-r, -r, r * 2, r * 2);
      c.strokeRect(-r, -r, r * 2, r * 2);
      c.restore();
      reserved.push([x - 4, y - 4, x + 4, y + 4]);
      this.hits.push({ x, y, pin });
      pins.push({ pin, x, y });
    }
    const stationLabel = ({ st, current, x, y }, priority) => {
      const name = w < 420 ? st.name.replace('International District/Chinatown', 'Intl. District').replace('International Boulevard', 'Int’l Blvd') : st.name;
      const color = current ? '#fff' : '#e2f0fa', size = current ? 12 : 10.8, weight = current ? 790 : 580;
      if (!label(name, x, y, color, size, 1, 0, weight) && priority)
        label(name, x, y, color, size, 0, -18, weight);
    };
    const main = dots.filter(d => d.current || this.terminals.has(d.st));
    for (const dot of main) stationLabel(dot, true);
    pins.sort((a, b) => Number(b.pin === this.focused) - Number(a.pin === this.focused));
    for (const { pin, x, y } of pins) {
      const stadium = pin.kind === 'football' || pin.kind === 'ballpark';
      const dx = stadium ? Math.max(0, 115 * scale - 6) : 0;
      if (dx && label(pin.name, x - dx, y, '#ffd683', 10.4, -1)) continue;
      const side = pin.kind === 'cityHall' && scale > .23 ? 1 : -1;
      if (!label(pin.name, x, y, '#ffd683', 10.4, side) && (stadium || pin === this.focused))
        label(pin.name, x, y, '#ffd683', 11, 0, -22);
    }
    for (const dot of dots) if (!main.includes(dot)) stationLabel(dot);
    if (scale > .1) for (const district of districts) {
      for (const [name,x,z] of district.labels)
        label(name,...this.xy([x,z]),'#bed6dc',10.3,0);
    }
    if (showEast && scale > .1) {
      for (const [name, x, z] of [['Lake Bellevue',10398,-2230],
        ['Bellevue Way SE',9727,1650],['112th Ave SE',9678,1710],['SE 27th Pl',9548,1546],
        ['South Bellevue Garage',9785,1500],['Mercer Slough Nature Park',10031,1440],
        ['Overlake',9995,-2210],['Isan Park',9618,-1072],['Eastrail',10220,-1820],
        ['Meydenbauer Center',9627,-1773],['Transit Center',9381,-1729],
        ['NE 8th St',10030,-1926],['Main St',9420,-1124],['112th Ave SE',9730,-773],
        ['116th Ave NE',10099,-1501],['NE 6th St',9770,-1722],['Hilton Bellevue',9854,-801],
        ['Hotel 116',10002,-1785],['Lake Bellevue Dr',10423,-2097],['120th Ave NE',10492,-1761],
        ['Lincoln Center',9945,-1631],['Whole Foods',10179,-2027],
        ['NE 4th St',9320,-1530],['110th Ave NE',9496,-1270]]) {
        label(name, ...this.xy([x,z]), name === 'Eastrail' ? '#91e4b6' : '#bad8df', 10.4,
          name === 'Meydenbauer Center' || name === 'South Bellevue Garage' ? 1 : 0);
      }
      if (scale > .23) for (const [x, z, , , , , name] of basemap.bellevueDistrict.towers) {
        if (name) label(name, ...this.xy([x,z]), '#daebf5', 10, name === 'The Bravern' ? 1 : -1);
      }
    }
    if (showSouth && scale > .088) {
      for (const [name, xy] of [['Control tower', airportDistrict.tower], ['Angle Lake Park', [1945,19165]],
        ['Bow Lake', [2016,17972]], ['Rental cars', [2008,15425]], ['SEA garage', [1550,17410]],
        ['N gates',[1310,16820]], ['S gates',[1336,17925]], ['International Arrivals',[1690,17820]],
        ['C Concourse',[1300,17225]], ['Main terminal',[1305,17394]],
        ['S 176th St',[2092,17161]], ['S 188th St',[1895,18430]], ['S 200th St',[1812,19772]],
        ['Airport Expressway',[1511,16160]]]) {
        label(name, ...this.xy(xy), '#bed6dc', 10.3, 0);
      }
    }
    if (scale > .08) for (const [[, name, other], point] of this.streetLabels) {
      const [x,y] = this.xy(point);
      label(name,x,y,'#c2d5df',10.3,-1);
      if (other) label(other,x,y,'#c2d5df',10.3);
    }
    if (scale > .019) for (const [number,east,south,exit,name] of highwayLabels) {
      const [x,y] = this.xy([east,south]);
      if (x < 30 || y < 18 || x > w-30 || y > h-18) continue;
      const u = [x+18,x-18].find(u => !reserved.some(([a,b,c,d]) =>
        u+14 > a && u-14 < c && y+13 > b && y-13 < d));
      if (u === undefined) continue;
      routeShield(c,number,u,y,20);
      reserved.push([u-13,y-11,u+13,y+11]);
      if (name && scale > .085)
        label(exit ? `Exit ${exit} · ${name}` : name,u+Math.sign(u-x)*6,y,'#e1e6d9',10,Math.sign(u-x));
    }
    for (const item of places) {
      const [x, y] = this.xy(item.xy);
      if (visible(x, y)) label(item.name, x, y, item.name === item.name.toUpperCase() ? '#9bb8c6' : '#7badcf', 10.4, 0, 0, 650);
    }
    if (this.drive) {
      const [x, y] = this.xy(route.geo.locate(this.drive.s));
      c.save();
      c.translate(x, y);
      c.rotate(-route.geo.direction(this.drive.s, 5));
      c.beginPath();
      c.moveTo(0, -12); c.lineTo(8, 9); c.lineTo(0, 5); c.lineTo(-8, 9); c.closePath();
      c.fillStyle = '#fff';
      c.strokeStyle = '#072136';
      c.lineWidth = 2;
      c.fill();
      c.stroke();
      c.restore();
    }
    const miles = [5, 2, 1, .5, .25, .1, .05].find(m => m * scale * 1609 < Math.min(86, w / 3)) ?? .05;
    const bar = miles * 1609.344 * scale;
    c.fillStyle = '#ecf9ff';
    c.font = '600 10px Inter, sans-serif';
    c.textAlign = 'center';
    c.fillText('N', 104, 20);
    c.beginPath();
    c.moveTo(104, 24); c.lineTo(109, 38); c.lineTo(104, 35); c.lineTo(99, 38); c.closePath();
    c.fill();
    c.fillText(`${miles} mi`, 15 + bar / 2, h - 21);
    c.fillRect(15, h - 13, bar, 1.5);
    c.fillRect(15, h - 17, 1.5, 5);
    c.fillRect(15 + bar, h - 17, 1.5, 5);
  }
}
