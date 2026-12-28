import * as T from 'three';
import atlas from './metro-atlas.json' with { type: 'json' };
import { BLOCK_Y, MID } from './roads.js';
import { StationBlocks } from './blocks.js';
import { surfaceFinish } from './surfaces.js';

const regions = [atlas.seattle, atlas.bellevue, atlas.east, atlas.north, atlas.south];
const width = Math.max(...regions.map(r => r.x + r.width));
const height = Math.max(...regions.map(r => r.y + r.height));

// At the edge of a close-up use the wider mosaic for the entire quad.
// Clamping just the outer vertices would smear the last row of pixels.
function panelFor(points) {
  return regions.find(r => points.every(([x,z]) =>
    x >= r.west + 2*r.meters && x <= r.west + (r.width-2)*r.meters &&
    z >= r.north + 2*r.meters && z <= r.north + (r.height-2)*r.meters));
}

// Interpolate the displacement between real and playable coordinates at
// fixed rail samples. Never project relative to the moving camera.
function metroProjection(route) {
  const anchors = [], length = route.stops.at(-1).s;
  const scale = 4;
  const add = s => {
    const [x,,z] = route.geo.track.point(s - 24, MID);
    const [east, south] = route.geo.locate(s);
    anchors.push({ x, z, dx: east - scale*x, dz: south - scale*z });
  };
  for (const leg of route.legs) {
    const count = Math.ceil(leg.length / 56);
    for (let i = 0; i < count; i++) add(leg.start + i * leg.length / count);
  }
  add(length);
  return (x, z) => {
    let dx = 0, dz = 0, sum = 0;
    for (const a of anchors) {
      const d2 = (a.x - x) ** 2 + (a.z - z) ** 2;
      const w = 1 / (d2 + 1) ** 2;
      dx += w * a.dx;
      dz += w * a.dz;
      sum += w;
    }
    return [x * scale + dx / sum, z * scale + dz / sum];
  };
}

function groundGrid(span) {
  return new T.PlaneGeometry(span,span,span/16,span/16).rotateX(-Math.PI/2).toNonIndexed();
}

export class MetroGround {
  constructor(root, route, texture, overpasses, junctions) {
    this.texture = texture;
    this.project = metroProjection(route);
    this.blocks = new StationBlocks(root, route, overpasses, junctions);
    this.mesh = new T.Mesh(groundGrid(2560), new T.MeshLambertMaterial({ color: 0x768665 }));
    this.mesh.receiveShadow = true;
    root.add(this.mesh);
  }
  drape(mesh, frame, quads, project = this.project) {
    const { position } = mesh.geometry.attributes;
    const uv = mesh.geometry.attributes.uv ?? new T.BufferAttribute(new Float32Array(position.count * 2), 2);
    // District vertices are relative to their own station, whereas the
    // streamed road meshes are already in the playable track's coordinates.
    const p = new T.Vector3(), cache = new Map(), points = [];
    frame?.updateMatrix();
    const set = i => {
      const background = frame === this.mesh && this.blocks.projection(
        frame.position.x+position.getX(i), frame.position.z+position.getZ(i));
      for (let j = 0; j < 6; j++) {
        const x = position.getX(i+j), z = position.getZ(i+j);
        if (background) {
          points[j] = background(x+frame.position.x,z+frame.position.z);
          continue;
        }
        let col = cache.get(x);
        if (!col) cache.set(x, col = new Map());
        if (!col.has(z)) {
          p.set(x, 0, z);
          if (frame) p.applyMatrix4(frame.matrix);
          col.set(z, project(p.x, p.z));
        }
        points[j] = col.get(z);
      }
      const r = panelFor(points);
      for (let j = 0; j < 6; j++) {
        const [x, z] = points[j];
        if (!r) uv.setXY(i+j, 0, 0);
        else uv.setXY(i+j, (r.x + (x-r.west)/r.meters)/width, 1 - (r.y + (z-r.north)/r.meters)/height);
      }
    };
    if (quads) quads.forEach(set);
    else for (let i = 0; i < position.count; i += 6) set(i);
    mesh.geometry.setAttribute('uv', uv);
    uv.needsUpdate = true;
    if (!mesh.material.map) {
      mesh.material.map = this.texture;
      surfaceFinish(mesh.material, 'land');
    }
  }
  update({ x, z }, range) {
    this.blocks.update(x,z,range);
    // Recenter in whole grid cells only: shared vertices keep the same UVs.
    const u = Math.round(x / 256) * 256, v = Math.round(z / 256) * 256;
    const mesh = this.mesh;
    // A corner of an ultrawide Bellevue view reaches beyond the normal
    // grid, especially just before the next 128 m recenter threshold.
    const expand = !this.wide && range > 1280-128;
    if (expand) {
      mesh.geometry.dispose();
      mesh.geometry = groundGrid(3328);
      this.wide = true;
    }
    if (!mesh.material.map || expand || u !== mesh.position.x || v !== mesh.position.z) {
      mesh.position.set(u, 0, v);
      // The mesh passes below cuts, bridges and custom terrain, then meets
      // the outer streets. A 16 m cell fits inside the 25 m transition.
      const { position } = mesh.geometry.attributes, heights = new Map();
      for (let i = 0; i < position.count; i++) {
        const px = position.getX(i)+u, pz = position.getZ(i)+v, key = px+pz*32768;
        if (!heights.has(key)) heights.set(key, this.blocks.reserved(px,pz,-25) ? -14.5 : BLOCK_Y);
        position.setY(i, heights.get(key));
      }
      position.needsUpdate = true;
      this.drape(mesh, mesh);
    }
  }
}

export function drawAerial(ctx, image, scale, [cx, cz], w, h) {
  if (scale <= .05) return;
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
