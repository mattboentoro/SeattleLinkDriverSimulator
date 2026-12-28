import { ConeGeometry } from 'three';
import { basemap } from './geography.js';
import { BLOCK_Y, MID, RAINIER_AVE, expressway, freewayDrop, riverAt } from './roads.js';
import { terrainAt } from './routes.js';
import { PI, Parts, dispose, faces, group, keep, random } from './gfx.js';
import { woodland } from './vegetation.js';
import { distantCar } from './vehicles.js';
import { glazing, masonry, siding, surfaceFinish } from './surfaces.js';
import { campusFootprint } from './technology.js';

const { size, step, tiles } = basemap.stationBlocks;
const scale = .6, span = size * scale;
const hip = keep(new ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(PI / 4));
const clapboard = [0xe0d3ad, 0xc3c6b3, 0xa6b0b9, 0xbda68b, 0x91a4ae];
const brick = [0xa56850, 0xc09975, 0xcbc2af, 0x8e9697, 0xd6d3c1];
const roof = [0x525b63, 0x666461, 0x3d494f, 0x836356, 0x565961];

// Mid-leg anchors preserve neighborhoods that would otherwise disappear
// when a 9 km leg becomes 630 m. Use the same partitions and samples in
// either direction; never move the scenery with the train.
function anchors(route) {
  const centers = [];
  function add(s, stop) {
    const [x,,z] = route.geo.track.point(s-24, MID);
    centers.push({ x, z, xy: route.geo.locate(s), stop, edges: [] });
  }
  for (const stop of route.stops) if (!stop.underground) add(stop.s,stop);
  for (const { start, length } of route.legs) {
    const segments = Math.max(2, Math.round(length/180));
    for (let i = 1; i < segments; i++) {
      const s = start + length*i/segments;
      const area = terrainAt(route,s).area;
      if (area !== 'lake' && area !== 'tunnel') add(s);
    }
  }
  for (const a of centers) for (const b of centers) {
    if (a === b) continue;
    const dx = b.x-a.x, dz = b.z-a.z, d = Math.hypot(dx,dz);
    if (d < 2400) a.edges.push({ x: dx/d, z: dz/d, limit: d/2 });
  }
  return centers;
}

// The foreground renderer owns the roadbed and first two rows of lots.
// Reserve the wider, hand-built districts in their own coordinate frames.
function footprint(route, centers, overpasses) {
  const { point, yaw } = route.geo.track;
  const plots = [];
  const campus = route.line === 2 && campusFootprint(route);
  const reserve = (code, bounds, angleOffset = 0) => {
    const { x, z, stop } = centers.find(a => a.stop?.code === code);
    const angle = yaw(stop.s - 24) + (route.reverse ? 0 : PI) + angleOffset;
    const c = Math.cos(angle), s = Math.sin(angle);
    plots.push((u,v,r) => {
      const a = (u-x)*c - (v-z)*s, b = (u-x)*s + (v-z)*c;
      return bounds.some(([w,e,n,s]) => a > w-r && a < e+r && b > n-r && b < s+r);
    });
  };
  reserve(43,[[-116,-55,-49,-10]]);
  reserve(45,[[-140,-68,19,68]]);
  if (route.line === 1) {
    reserve(64, [[-477,120,-379,314],[117,264,-348,-224],[-103,101,310,471],[37,308,156,374]]);
  } else {
    reserve(62,[[47,71,-66,98]]);
    const park = centers.find(c => c.stop?.name === 'Judkins Park');
    const road = RAINIER_AVE-route.geo.outbound(park.stop.s);
    const angle = yaw(park.stop.s-24)+(route.reverse ? 0 : PI);
    const c = Math.cos(angle), t = Math.sin(angle);
    plots.push((x,z,r) => Math.abs((x-park.x)*c-(z-park.z)*t) < 76+Math.max(0,r) &&
      Math.abs((x-park.x)*t+(z-park.z)*c-road) < 28+Math.max(0,r));
    reserve(58, [[-395,347,-159,138],[-220,18,110,314],[42,162,-312,319],[170,335,-244,-158]],-PI/2);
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
  const bins = new Map(), cell = 128;
  const key = (x,z) => Math.floor(z/cell)*1024 + Math.floor(x/cell);
  const add = (p, width) => {
    for (const dx of [-cell,0,cell]) for (const dz of [-cell,0,cell]) {
      const i = key(p[0]+dx,p[2]+dz);
      if (!bins.has(i)) bins.set(i, []);
      bins.get(i).push([p[0],p[2],width]);
    }
  };
  for (let s = -800; s < route.stops.at(-1).s+800; s += 12) {
    const river = riverAt(route,s) || riverAt(route,s-6) || riverAt(route,s+6);
    add(point(s,MID),river ? 94 : 68);
    const highway = expressway(route,s);
    if (highway && !highway.split) {
      const width = freewayDrop(route,s) ? 46 : highway.edge+6;
      add(point(s,MID+highway.offset),width);
    }
  }
  return (x,z,r) => {
    if (r >= 0 && (campus && campus(x,z,r) || overpasses.some(road => road.occupies(x,z,r)))) return true;
    if (plots.some(test => test(x,z,r))) return true;
    return bins.get(key(x,z))?.some(([u,v,width]) => width+r>0 && (u-x)**2+(v-z)**2 < (width+r)**2) ?? false;
  };
}

function populate(root, tile, reserved) {
  const { x, z, edges, record: [col,row,roads,blocks,houses,cover] } = tile;
  const rng = random(Math.imul(col, 73693) + row*2089);
  const pick = colors => colors[Math.floor(rng()*colors.length)];
  const open = (u,v,r) => edges.every(e => u*e.x+v*e.z < e.limit-r) && !reserved(x+u,z+v,r);
  const b = new Parts(root,masonry), windows = b.layer(glazing), vertices = [], colors = [];
  root.position.set(x, BLOCK_Y, z);
  for (const [kind,u,v,w,d] of roads) {
    const ax = u*scale, az = v*scale, dx = (w-u)*scale, dz = (d-v)*scale;
    const length = Math.hypot(dx,dz), half = [0,2.1,3.3,4.4,5][kind];
    const count = Math.ceil(length/7), height = .04*kind;
    const corner = (t,offset,y) => [ax+dx*t+dz*offset/length,y,az+dz*t-dx*offset/length];
    const strip = (a,c,r,h,color) => {
      const p = corner(a,-r,h), q = corner(a,r,h), u = corner(c,r,h), v = corner(c,-r,h);
      vertices.push(...p,...q,...u,...p,...u,...v);
      colors.push(color,color);
    };
    let start = -1;
    for (let i = 0; i <= count; i++) {
      const t = (i+.5)/count;
      if (i < count && open(ax+t*dx, az+t*dz, 0)) {
        if (start < 0) start = i/count;
      } else if (start >= 0) {
        const end = i/count;
        strip(start-.5/length,end+.5/length,half+.63,height,0xabaea5);
        strip(start-.6/length,end+.6/length,half,height+.013,0x555f65);
        if (kind > 1) strip(start,end,.092,height+.024,kind === 4 ? 0xece9d8 : 0xddb462);
        if (kind > 1 && (end-start)*length > 14 && rng() < .7) {
          const t = (start+end)/2, side = rng() < .5 ? -1 : 1;
          distantCar(b,...corner(t,side*half*.51,height+.021),Math.atan2(dx,dz),Math.floor(rng()*1e6));
        }
        start = -1;
      }
    }
  }
  if (vertices.length) surfaceFinish(faces(root,vertices,colors).material,'asphalt');
  for (const [u,v,w,d,degrees,h] of blocks) {
    const px = u*scale, pz = v*scale, a = degrees*PI/180;
    if (!open(px,pz,Math.hypot(w,d)*scale*.5)) continue;
    const width = w*scale, depth = d*scale, height = Math.max(4,h*scale);
    const glass = h > 32;
    b.box(px,height/2,pz,width,height,depth,glass ? 0x809aa7 : pick(brick),0,a);
    const floors = Math.min(23, Math.max(1, Math.round(h/3.65)));
    const dy = height/floors;
    for (let i = 0; i < floors; i++)
      windows.box(px,dy*(i+.52),pz,width+.09,dy*(glass ? .78 : .48),depth+.09,glass ? 0x3f6a83 : 0x526672,0,a);
    if (floors > 1) {
      const c = Math.cos(a), s = Math.sin(a);
      for (let u=-width/2+2.6; u<width/2; u+=4.2)
        b.box(px+u*c,height/2,pz-u*s,.36,height,depth+.18,0xbaafa2,0,a);
      for (let v=-depth/2+2.6; v<depth/2; v+=4.2)
        b.box(px+v*s,height/2,pz+v*c,width+.18,height,.36,0xbbb7a9,0,a);
    }
    b.box(px,height+.14,pz,width+.36,.28,depth+.36,pick([0xb7b8ac,0xdfddce,0x899397]),0,a);
    b.box(px,height+.6,pz,width*.31,.96,depth*.33,0x828b89,0,a);
  }
  for (const [u,v,w,d,degrees] of houses) {
    const px = u*scale, pz = v*scale, a = degrees*PI/180;
    if (!open(px,pz,Math.hypot(w,d)*scale*.5)) continue;
    const h = rng() < .55 ? 2.67 : 4.35;
    b.layer(siding).box(px,h/2,pz,w*scale,h,d*scale,pick(clapboard),0,a);
    windows.box(px,h*.62,pz,w*scale+.08,1.02,d*scale+.08,0x516575,0,a);
    b.add(hip,px,h+.84,pz,w*scale+.64,1.7,d*scale+.64,pick(roof),0,a);
    b.box(px,h*.47,pz,.93,h*.93,d*scale+.15,0x766153,0,a);
    b.box(px,h*.47,pz,w*scale+.15,h*.93,.81,0xd9c8ad,0,a);
    if (rng() < .43) woodland(b,px+.59*w*scale*Math.cos(a),0,pz-.59*w*scale*Math.sin(a),4+rng()*5,false,rng());
  }
  const pitch = step*scale, cols = size/step;
  for (let i = 0; i < cover.length; i++) {
    const kind = cover[i];
    if (kind === ' ') continue;
    const px = (i%cols+.5)*pitch, pz = (Math.floor(i/cols)+.5)*pitch;
    if (!open(px,pz,kind === 'p' ? pitch/2 : 3)) continue;
    if (kind === 'p') {
      b.box(px,.01,pz,pitch,.039,pitch,0x727777);
      for (let j = -2; j <= 2; j++) {
        b.box(px+j*2.48,.047,pz,.083,.031,4.5,0xe0e2dc);
        if (j < 2 && rng() < .61)
          distantCar(b,px+j*2.48+1.24,.033,pz,rng() < .5 ? 0 : PI,Math.floor(rng()*1e6));
      }
    } else {
      for (let j = 0; j < (kind === 'f' ? 4 : 2); j++) {
        const evergreen = rng() < (kind === 'f' ? .76 : .35);
        woodland(b,px+rng()*9-4.5,0,pz+rng()*9-4.5,5+rng()*(evergreen ? 14 : 7),evergreen,rng());
      }
    }
  }
  b.finish();
  root.traverse(o => { o.castShadow = false; });
}

export class StationBlocks {
  constructor(parent, route, overpasses = []) {
    this.root = group(parent);
    this.centers = anchors(route);
    this.reserved = footprint(route, this.centers, overpasses);
    this.tiles = [];
    for (const { x, z, xy, edges } of this.centers) {
      for (const record of tiles) {
        const u = (record[0]*size-xy[0])*scale, v = (record[1]*size-xy[1])*scale;
        if (Math.abs(u+span/2) > 1250 || Math.abs(v+span/2) > 1250) continue;
        const local = [];
        const outside = edges.some(e => {
          const limit = e.limit-u*e.x-v*e.z;
          if (limit < -span*(Math.max(-e.x,0)+Math.max(-e.z,0))-40) return true;
          if (limit < span*(Math.max(e.x,0)+Math.max(e.z,0))+40) local.push({ ...e, limit });
          return false;
        });
        if (!outside) this.tiles.push({ x: x+u, z: z+v, record, edges: local });
      }
    }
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
    return (u,v) => [nearest.xy[0]+(u-nearest.x)/scale, nearest.xy[1]+(v-nearest.z)/scale];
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
      const dx = Math.max(0, Math.abs(tile.x+span/2-cx)-span/2);
      const dz = Math.max(0, Math.abs(tile.z+span/2-cz)-span/2);
      if (dx*dx+dz*dz < (far+90)**2) {
        if (!tile.root) {
          tile.root = group(this.root);
          populate(tile.root, tile, this.reserved);
        }
      } else if (tile.root) {
        dispose(tile.root);
        tile.root = null;
      }
    }
  }
}
