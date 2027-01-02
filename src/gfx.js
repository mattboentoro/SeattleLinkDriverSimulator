import * as T from 'three';

export const PI = Math.PI;
export const TAU = 2 * PI;
export const CONTACT_HEIGHT = 5.55;
let alignment, height;
export function setTrack(route) {
  alignment = route.geo.track;
  height = route.height;
}
export const yaw = s => alignment.yaw(s);
export const pitch = s => Math.atan2(height(s + 6) - height(s - 6), 12);
export const groundPoint = (s, x = 0, y = 0) => alignment.point(s, x, y);
export const point = (s, x = 0, y = 0) => groundPoint(s, x, height(s) + y);
export const mix = (a, b, t) => a + (b - a) * t;
export const ease = t => t * t * (3 - 2 * t);

// Keep straight spans batched, but follow the one-meter tie positions
// on bends. Sample both halves so an S-curve cannot cancel its own turn.
export function trackStrip(batch, start, end, x, y, w, h, color, at = point) {
  const mid = (start + end) / 2, heading = yaw(mid);
  const turn = Math.abs(Math.sin(yaw(start) - heading)) + Math.abs(Math.sin(yaw(end) - heading));
  const rise = Math.abs(height(start) + height(end) - 2 * height(mid));
  const steps = at !== point || turn > .03 || rise > .025 ? 4 : turn > .004 || rise > .008 ? 2 : 1;
  const count = w < .2 && steps > 1 ? steps * 2 : steps;
  const overlap = .002 + Math.min(.34, turn * w * .31 / count);
  for (let i = 0; i < count; i++) {
    const a = mix(start, end, i / count), b = mix(start, end, (i + 1) / count);
    batch.beam(at(a - overlap, x, y), at(b + overlap, x, y), w, h, color);
  }
}

export function random(seed) {
  let n = seed | 0;
  return () => {
    n = (Math.imul(1664525, n) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}

export function place(object, s, x = 0, y = 0) {
  object.position.set(...point(s, x, y));
  object.rotation.y = yaw(s);
  return object;
}

export function group(parent) {
  const obj = new T.Group();
  parent.add(obj);
  return obj;
}

const shared = new WeakSet();
export function keep(resource) {
  shared.add(resource);
  return resource;
}

export const lit = keep(new T.MeshLambertMaterial());
export const unlit = keep(new T.MeshBasicMaterial());
export const glass = keep(new T.MeshPhongMaterial({
  color: 0x96c6db, shininess: 95, specular: 0xd0f0ff,
  transparent: true, opacity: .37, depthWrite: false, side: T.DoubleSide
}));
const cube = keep(new T.BoxGeometry());
const cylinder = keep(new T.CylinderGeometry(1, 1, 1, 10));
const cone = keep(new T.ConeGeometry(1, 1, 7));
const ball = keep(new T.DodecahedronGeometry(1));
const plane = keep(new T.PlaneGeometry());
const temp = new T.Object3D();
const color = new T.Color();
const delta = new T.Vector3();
const up = new T.Vector3(0, 1, 0);

// A draw call per shape/material, rather than one per window, tie or tree.
// Static batches have exact storage; the crowd reuses a fixed instance pool.
export class Parts {
  constructor(parent, material = lit, cast = false, capacity = 0) {
    this.parent = parent;
    this.material = material;
    this.cast = cast;
    this.capacity = capacity;
    this.batches = new Map();
    this.transform = null;
  }
  layer(material) {
    this.layers ??= new Map();
    if (!this.layers.has(material)) this.layers.set(material, new Parts(this.parent, material, true, this.capacity));
    const layer = this.layers.get(material);
    layer.transform = this.transform;
    return layer;
  }
  mesh(shape, count) {
    const m = new T.InstancedMesh(shape, this.material, count);
    m.castShadow = this.cast;
    m.receiveShadow = this.material !== unlit;
    this.parent.add(m);
    return m;
  }
  push(shape, c) {
    temp.updateMatrix();
    if (this.transform) temp.matrix.premultiply(this.transform);
    let batch = this.batches.get(shape);
    if (this.capacity) {
      if (!batch) {
        batch = this.mesh(shape, this.capacity);
        batch.frustumCulled = false;
        batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
        batch.count = 0;
        this.batches.set(shape, batch);
      }
      batch.setMatrixAt(batch.count, temp.matrix);
      batch.setColorAt(batch.count++, color.set(c));
    } else {
      if (!batch) this.batches.set(shape, batch = []);
      batch.push(temp.matrix.clone(), c);
    }
  }
  begin() {
    for (const mesh of this.batches.values()) mesh.count = 0;
    if (this.layers) for (const layer of this.layers.values()) layer.begin();
  }
  finish() {
    if (this.capacity) {
      for (const mesh of this.batches.values()) {
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor.needsUpdate = true;
      }
    } else {
      for (const [shape, data] of this.batches) {
        const m = this.mesh(shape, data.length / 2);
        for (let i = 0; i < data.length; i += 2) {
          m.setMatrixAt(i / 2, data[i]);
          m.setColorAt(i / 2, color.set(data[i + 1]));
        }
      }
      this.batches.clear();
    }
    if (this.layers) for (const layer of this.layers.values()) layer.finish();
  }
  add(shape, x, y, z, w, h, d, c, rx = 0, ry = 0, rz = 0) {
    temp.position.set(x, y, z);
    temp.scale.set(w, h, d);
    temp.rotation.set(rx, ry, rz, 'YXZ');
    this.push(shape, c);
  }
  box(...args) { this.add(cube, ...args); }
  ball(...args) { this.add(ball, ...args); }
  cyl(x, y, z, r, h, c, rx = 0, ry = 0, rz = 0) {
    this.add(cylinder, x, y, z, r, h, r, c, rx, ry, rz);
  }
  cone(x, y, z, r, h, c) { this.add(cone, x, y, z, r, h, r, c); }
  beam(a, b, w, h, c) {
    delta.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const length = delta.length();
    if (!length) return;
    temp.position.set(a[0], a[1], a[2]).addScaledVector(delta, .5);
    temp.scale.set(w, h, length);
    temp.rotation.set(-Math.asin(delta.y / length), Math.atan2(delta.x, delta.z), 0, 'YXZ');
    this.push(cube, c);
  }
  rod(a, b, radius, c) {
    delta.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const length = delta.length();
    if (!length) return;
    temp.position.set(a[0], a[1], a[2]).addScaledVector(delta, .5);
    temp.scale.set(radius, length, radius);
    temp.quaternion.setFromUnitVectors(up, delta.normalize());
    this.push(cylinder, c);
  }
}

export function texture(w, h, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext('2d'), w, h);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export function panel(parent, material, x, y, z, w, h, ry = 0, rx = 0, rz = 0) {
  const p = new T.Mesh(plane, material);
  p.receiveShadow = material.isMeshLambertMaterial;
  p.position.set(x, y, z);
  p.rotation.set(rx, ry, rz, 'YXZ');
  p.scale.set(w, h, 1);
  parent.add(p);
  return p;
}

export function roundedOutline(w, h, r) {
  return new T.Shape().moveTo(r-w,h).lineTo(w-r,h).quadraticCurveTo(w,h,w,h-r)
    .lineTo(w,r-h).quadraticCurveTo(w,-h,w-r,-h).lineTo(r-w,-h).quadraticCurveTo(-w,-h,-w,r-h)
    .lineTo(-w,h-r).quadraticCurveTo(-w,h,r-w,h);
}

export function print(text, fg = '#ffffff', bg = '#132b42', width = 640, height = 112) {
  const map = texture(width, height, (ctx, w, h) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = fg;
    ctx.font = `bold ${h * .65}px Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h * .53, w * .92);
  });
  return new T.MeshBasicMaterial({ map });
}

export function ledText(c, text, x, y, w, h, color) {
  c.textBaseline = 'middle';
  c.textAlign = 'center';
  c.fillStyle = color ?? '#ffca64';
  c.shadowColor = color ?? '#ff8b23';
  c.shadowBlur = 6;
  c.font = `bold ${h * .67}px monospace`;
  c.fillText(text.toUpperCase(), x + w / 2, y + h * .54, w - 24);
  c.shadowBlur = 0;
  c.fillStyle = '#07121966';
  for (let i = 0; i < h; i += 7) c.fillRect(x, y + i, w, 1.6);
  for (let i = 0; i < w; i += 7) c.fillRect(x + i, y + 4, 1.5, h - 8);
}

export function surface(parent, points, height, color) {
  const corners = points.map(p => new T.Vector2(...p));
  const indices = T.ShapeUtils.triangulateShape(corners, []);
  const vertices = [];
  for (const tri of indices) for (const i of tri) vertices.push(corners[i].x, height, corners[i].y);
  return faces(parent, vertices, indices.map(() => color));
}

export function stairs(b, x, z, height, width, direction, base = 0) {
  const run = height * 1.63, steps = Math.round(height / .2), steel = 0x566972;
  for (let i = 0; i < steps; i++) {
    b.box(x, base + height * (1 - (i + .5) / steps), z + direction * run * (i + .5) / steps,
      width, height / steps + .06, run / steps + .04, 0xbac1c3);
  }
  for (const k of [-1, 1]) {
    const side = x + k * width / 2;
    for (const y of [-.2, .95])
      b.beam([side, base + height + y, z], [side, base + y, z + direction * run], .11, y < 0 ? .4 : .09, steel);
    for (let i = 0; i <= 6; i++)
      b.box(side, base + height * (1 - i / 6) + .4, z + direction * run * i / 6, .07, 1.1, .07, steel);
  }
}

export function faces(parent, vertices, colors, basic = false) {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  const rgb = [];
  for (const c of colors) {
    if (Array.isArray(c)) {
      for (const corner of c) color.set(corner).toArray(rgb, rgb.length);
    } else {
      const { r, g, b } = color.set(c);
      rgb.push(r, g, b, r, g, b, r, g, b);
    }
  }
  geometry.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
  geometry.computeVertexNormals();
  const Material = basic ? T.MeshBasicMaterial : T.MeshLambertMaterial;
  const m = new T.Mesh(geometry, new Material({ vertexColors: true, side: T.DoubleSide, fog: !basic }));
  m.receiveShadow = !basic;
  parent.add(m);
  return m;
}

export function dispose(root, includingShared = false) {
  const items = new Set();
  root.traverse(o => {
    if (o.isInstancedMesh) items.add(o);
    if (o.isSkinnedMesh) items.add(o.skeleton);
    if (o.isReflector) items.add(o.getRenderTarget());
    if (o.geometry && (includingShared || !shared.has(o.geometry))) items.add(o.geometry);
    if (o.material && (includingShared || !shared.has(o.material))) {
      items.add(o.material);
      for (const map of [o.material.map, o.material.aoMap, o.material.normalMap]) {
        if (map && (includingShared || !shared.has(map))) items.add(map.renderTarget ?? map);
      }
    }
  });
  root.removeFromParent();
  items.forEach(o => o.dispose());
}
