import * as T from 'three';
import { PI, Parts, faces, groundPoint, group, lit, mix, point, yaw } from './gfx.js';
import { MID, STREET_Y } from './roads.js';
import { shrub } from './vegetation.js';

// Redmond Technology: the campus span runs NW to SE, with an uncovered
// connector on the freeway side of the tracks. All offsets use that frame.
const CROSSING = 9124, SKEW = Math.atan(.52), DECK = 9.05, EDGE = 6.8;
const OPENING = -16, HALF_RAMP = 1.68;
const white = 0xe9eeeb, silver = 0x9dabb1, concrete = 0xb6b9b8;
const lift = ([x, y, z], h) => [x, y + h, z];

export function belowTechnologyBridge(route, s, offset, radius) {
  if (route.line !== 2 || Math.abs(route.geo.outbound(s) - CROSSING) > 94) return false;
  const at = route.geo.outbound(CROSSING), angle = yaw(at) - SKEW;
  const [cx, , cz] = groundPoint(at, MID), [x, , z] = groundPoint(s, MID + offset);
  const distance = (x - cx) * Math.sin(angle) + (z - cz) * Math.cos(angle);
  return Math.abs(distance) < EDGE + radius * 1.42;
}

function guard(b, p, q, curb = .23) {
  b.beam(lift(p, curb / 2), lift(q, curb / 2), .135, curb, white);
  for (const h of [.72, 1.13]) b.rod(lift(p, h), lift(q, h), .04, h > 1 ? white : silver);
  const n = Math.ceil(Math.hypot(q[0] - p[0], q[2] - p[2]) / 2.1);
  for (let i = 0; i <= n; i++) {
    const a = p.map((v, j) => mix(v, q[j], i / n));
    b.rod(lift(a, curb), lift(a, 1.15), .041, white);
  }
}

// Stretch a circular collar out to four scalloped edges. Neighbouring
// fabric bays meet at the same low seams, not at a row of flat pyramids.
function canopy() {
  const roof = new T.RingGeometry(.1, 1, 48, 12);
  const p = roof.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = -p.getY(i), r = Math.hypot(x, z);
    const m = Math.max(Math.abs(x), Math.abs(z)), u = x / m, v = z / m;
    const t = (r - .1) / .9;
    const hem = 3.32 + .59 * (2 - u * u - v * v);
    const height = mix(hem, 7.08, (1 - t) ** 2 / (1 + 1.85 * t));
    p.setXYZ(i, mix(.78 * x / r, 10 * u, t), height, mix(.78 * z / r, v * (EDGE - .66 * (1 - u * u)), t));
  }
  roof.computeVertexNormals();
  return roof;
}

function span(root, route) {
  const s = route.geo.outbound(CROSSING);
  const frame = group(root);
  frame.position.set(...groundPoint(s, MID, DECK));
  frame.rotation.y = yaw(s) + (route.reverse ? PI : 0) - SKEW;
  frame.updateMatrix();
  const b = new Parts(frame, lit, true);
  b.box(0, -.23, 0, 140, .46, EDGE * 2, 0xdedcd1);
  b.box(0, .013, 3.41, 140, .03, 4.23, 0x808a92);
  for (const z of [1.34, 3.41, 5.48]) b.box(0, .034, z, 140, .018, .072, white);
  for (const z of [-5.7, -3.42, -1.14, 1.14, 3.42, 5.7]) {
    b.box(0, -.99, z, 140, 1.14, .35, concrete);
    b.box(0, -1.54, z, 140, .18, .86, silver);
  }
  for (const x of [-64, -16, 10, 33, 64]) {
    b.box(x, -1.23, 0, 1.7, 1.61, 12.79, concrete);
    for (const z of [-2.3, 2.3])
      b.box(x, (STREET_Y - DECK - 1.88) / 2, z, 1.44, DECK - STREET_Y - 1.88, 1.39, 0xa0a8ab);
  }
  for (const dir of [-1, 1]) {
    for (let i = 0; i < 38; i++) {
      const h = (DECK - STREET_Y) * (1 - i / 38);
      b.box(dir * (70.16 + .32 * i), STREET_Y - DECK + h / 2, 0, .33, h, EDGE * 2, concrete);
    }
    const z = dir * EDGE;
    guard(b, [-70, 0, z], [dir > 0 ? 70 : OPENING - HALF_RAMP, 0, z], .48);
    if (dir < 0) guard(b, [OPENING + HALF_RAMP, 0, z], [70, 0, z], .48);
    for (let x = -70; x <= 70; x += 20) {
      for (const k of [-1, 1]) b.rod([x + k * 1.48, 0, dir * 6.14], [x, 3.32, z], .088, white);
    }
  }
  const fabric = new Parts(frame, new T.MeshLambertMaterial({ side: T.DoubleSide, emissive: 0x59534a }), true);
  const roof = canopy();
  for (let x = -60; x <= 60; x += 20) {
    fabric.add(roof, x, 0, 0, 1, 1, 1, 0xfbfaf3);
    b.cyl(x, 7.08, 0, .81, .19, white);
    for (const k of [-1, 1]) {
      b.rod([x + k * .65, 7.08, 0], [x, 8.29, 0], .054, white);
      for (const dir of [-1, 1]) b.rod([x, 8.23, 0], [x + k * 10, 3.32, dir * EDGE], .023, silver);
      b.box(x + k * 3.9, .32, -.42, 6.42, .64, 1.49, 0x94664a);
      for (let i = 0; i < 5; i++) shrub(b,x+k*(1.5+1.2*i),.82,-.42,.88,.45,.65,i%2);
    }
  }
  b.finish();
  fabric.finish();
  return [-1, 1].map(k => new T.Vector3(OPENING + k * HALF_RAMP, 0, -EDGE).applyMatrix4(frame.matrix).toArray());
}

// Both edges of the walkway share exact corners with the diagonal opening,
// the level crossing above the wires, and the foot on the island.
function walkway(root, b, sections) {
  const vertices = [], colors = [];
  const face = (p, q, r, s, c) => {
    vertices.push(...p, ...q, ...r, ...p, ...r, ...s);
    colors.push(c, c);
  };
  for (let i = 1; i < sections.length; i++) {
    const [p, q] = sections[i - 1], [s, r] = sections[i];
    face(p, q, r, s, 0xdad6c9);
    face(lift(p, -.38), lift(q, -.38), lift(r, -.38), lift(s, -.38), silver);
    for (const [a, b1] of [[p, s], [q, r]]) {
      face(a, b1, lift(b1, -.38), lift(a, -.38), concrete);
      guard(b, a, b1);
    }
  }
  const surface = faces(root, vertices, colors);
  surface.castShadow = true;
}

export function technologyBridge(parent, route, { direction, top, foot }) {
  const root = group(parent);
  const opening = span(root, route);
  const b = new Parts(root, lit, true);
  const level = 7.85, side = -10.9, width = .81;
  const at = (s, offset, h) => point(s, MID + direction * offset, h);
  const support = (s, u, h) => b.box(...at(s, u, (h + STREET_Y - .38) / 2),
    .82, h - .38 - STREET_Y, .94, concrete, 0, yaw(s));
  const start = route.geo.outbound(CROSSING + 14), end = top - direction * HALF_RAMP;
  const access = [opening];
  const steps = Math.ceil(Math.abs(end - start) / 5);
  for (let i = 1; i <= steps; i++) {
    const s = mix(start, end, i / steps), h = mix(DECK, level, i / steps);
    access.push([-1, 1].map(k => at(s, side + k * HALF_RAMP, h)));
    if (i % 3 === 0 && i !== steps) support(s, side, h);
  }
  walkway(root, b, access);

  const west = side - HALF_RAMP, edge = (x, k) => at(top + k * direction * HALF_RAMP, x, level);
  b.box(...at(top, (west + width) / 2, level - .32), width - west, .64, HALF_RAMP * 2, concrete, 0, yaw(top));
  guard(b, edge(west, 1), edge(-width, 1));
  guard(b, edge(side + HALF_RAMP, -1), edge(width, -1));
  for (const x of [west, width]) guard(b, edge(x, -1), edge(x, 1));
  for (const x of [side, 0]) support(top, x, level);

  const descent = [];
  for (let i = 0; i <= 12; i++) {
    const s = mix(top + direction * HALF_RAMP, foot, i / 12);
    const h = mix(level, .524, i / 12);
    descent.push([-width, width].map(x => at(s, x, h)));
    if (i % 3 === 0 && i > 0 && i < 12) support(s, 0, h);
  }
  walkway(root, b, descent);
  b.finish();
}
