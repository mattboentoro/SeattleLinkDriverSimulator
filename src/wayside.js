import * as T from 'three';
import { PI, groundPoint, group, keep, panel, texture, yaw } from './gfx.js';
import { MID, STREET_Y, expressway, roadCenter } from './roads.js';

const steel = 0x657887, white = 0xe7eeed, concrete = 0xb0b8b8;
const signFaces = new Map();

export function roadSign(number, inbound) {
  const key = `${number}:${inbound}`;
  if (signFaces.has(key)) return signFaces.get(key);
  const airport = number === 'SEA';
  const interstate = number === 5 || number === 405 || number === 90;
  const direction = number === 5 || number === 405 ? (inbound ? 'NORTH' : 'SOUTH') : (inbound ? 'WEST' : 'EAST');
  const map = keep(texture(640, 172, c => {
    c.fillStyle = airport ? '#14496c' : '#07574e';
    c.fillRect(0, 0, 640, 172);
    c.lineWidth = 4;
    c.strokeStyle = '#f0f6ee';
    c.beginPath();
    c.roundRect(6, 6, 628, 160, 12);
    c.stroke();
    c.textAlign = 'center';
    c.fillStyle = 'white';
    if (interstate) {
      const shield = new Path2D('M49 32 Q80 39 106 28 Q132 39 163 32 Q173 117 106 144 Q39 117 49 32Z');
      c.fillStyle = '#214c89';
      c.fill(shield);
      c.save();
      c.clip(shield);
      c.fillStyle = '#b2433e';
      c.fillRect(42, 20, 128, 40);
      c.restore();
      c.stroke(shield);
      c.fillStyle = 'white';
    } else {
      c.beginPath();
      c.roundRect(40, 33, 139, 105, 19);
      c.fill();
      c.fillStyle = '#1b3547';
    }
    c.font = `bold ${String(number).length > 2 ? 56 : 69}px Arial`;
    c.fillText(number, 106, interstate ? 116 : 106);
    c.fillStyle = 'white';
    c.font = 'bold 62px Arial';
    c.fillText(airport ? (inbound ? 'Seattle' : 'Terminal') : direction, 362, 109, 302);
    c.lineWidth = 12;
    c.stroke(new Path2D('M570 48V121M535 89L570 124L605 89'));
  }));
  const material = keep(new T.MeshBasicMaterial({ map }));
  signFaces.set(key, material);
  return material;
}

function gantry(root, b, route, s, hwy) {
  for (const dir of [-1, 1]) {
    const center = MID + hwy.offset;
    const from = center + dir * (hwy.median + .33), to = center + dir * (hwy.edge - .31);
    for (const x of [from, to]) b.cyl(...groundPoint(s, x, 3.15), .113, 6.72, steel);
    for (const y of [5.91, 6.42]) b.rod(groundPoint(s, from, y), groundPoint(s, to, y), .105, steel);
    const board = group(root);
    board.position.set(...groundPoint(s, (from + to) / 2, 6.25));
    board.rotation.y = yaw(s) + (dir === 1 ? 0 : PI);
    b.box(...board.position, 8.09, 2.21, .16, steel, 0, yaw(s));
    panel(board, roadSign(hwy.number, route.reverse !== (dir < 0)), 0, 0, .091, 8, 2.15);
  }
}

export function highwayDetails(root, b, route, s, lake) {
  const hwy = expressway(route, s + 4);
  if (!hwy) return;
  for (let at = s; at < s + 8; at += 4) {
    const first = expressway(route, at) ?? hwy, last = expressway(route, at + 4) ?? hwy;
    const beam = (offset, y, w, h, c) => b.beam(
      groundPoint(at, MID + first.offset + offset, y),
      groundPoint(at + 4, MID + last.offset + offset, y), w, h, c);
    if (!hwy.split) beam(0, .23, .53, .9, concrete);
    for (const side of [-1, 1]) {
      const edge = hwy.edge - .19;
      beam(side * edge, .12, .33, .68, concrete);
      beam(side * edge, .49, .22, .079, white);
      if (hwy.split) beam(side * (hwy.median + .16), .14, .28, .73, concrete);
      if (lake) {
        const half = (hwy.edge - hwy.median) / 2;
        beam(side * (hwy.median + half), -.85, half * 2 + .012, 1.19, 0x828f9a);
        beam(side * edge, -.73, .4, .54, 0xb5c2c8);
      }
    }
  }
  const at = route.geo.outbound(s);
  if (Math.abs(hwy.slope) > .16 || (at > 320 && at < 412) || (hwy.number === 520 && Math.abs(at - 9146) < 14)) return;
  if (s % 208 === 80 && (hwy.split || Math.abs(hwy.offset) < 42)) gantry(root, b, route, s, hwy);
  else if (s % 48 === 0) {
    for (const side of hwy.split ? [-1, 1] : [0]) {
      const x = MID + hwy.offset + side * (hwy.edge - .25);
      b.cyl(...groundPoint(s + 4, x, 4.42), .084, 9, steel);
      for (const k of side ? [-side] : [-1, 1]) {
        b.rod(groundPoint(s + 4, x, 8.62), groundPoint(s + 4, x + k * 2.46, 9.21), .065, steel);
        b.box(...groundPoint(s + 4, x + k * 2.57, 9.2), 1.08, .131, .35, white, 0, yaw(s + 4));
      }
    }
  }
}

export function roadFurniture(b, side, s, kind) {
  const x = roadCenter(side);
  if (kind === 'median') {
    const edge = x - side * 5.31;
    for (const y of [.33, .84])
      b.beam(groundPoint(s, edge, y), groundPoint(s + 8, edge, y), .056, .07, steel);
    for (let j = 0; j < 8; j += 2) b.cyl(...groundPoint(s + j, edge, .34), .052, 1.1, steel);
  }
  if (kind === 'bank' || kind === 'freeway' || s % 32 !== 0) return;
  const trail = kind === 'trail', loc = x + side * (trail ? .46 : 4.94);
  const h = trail ? 3.54 : 6.45;
  b.cyl(...groundPoint(s, loc, STREET_Y + h / 2), .084, h, steel);
  b.rod(groundPoint(s, loc, STREET_Y + h), groundPoint(s, loc - 1.34 * side, h + .25), .073, steel);
  b.box(...groundPoint(s, loc - side * 1.41, h + .26), .88, .128, .282, white, 0, yaw(s));
}

function footbridge(b, route, s, north) {
  const direction = route.reverse ? -1 : 1;
  const a = north ? 9 : -65, span = north ? 64 : 88;
  const width = 2.06, y = north ? 6.35 : 7.62;
  const pos = (u, h, z) => groundPoint(s + z, MID + direction * u, y + h);
  const frame = north ? 0x9ba8ac : 0x3b7188;
  b.beam(pos(a, 0, 0), pos(a + span, 0, 0), width * 2, .57, concrete);
  for (const u of [a + 1.5, a + span - 1.5]) {
    for (const dir of [-1, 1]) b.beam(pos(u, -y - .2, 0), pos(u + 1.33 * dir, -.17, 0), 1.45, .71, concrete);
  }
  for (const side of [-1, 1]) {
    const edge = width * side, peak = i => north ? 2.18 + 2.4 * Math.sin(i * PI / 16) : 2.79;
    b.beam(pos(a, 1.39, edge), pos(a + span, 1.39, edge), .128, .115, frame);
    for (let i = 0; i <= 16; i++) {
      const u = a + span * i / 16, end = u + span / 16;
      const outer = edge * (north ? 1.28 : 1);
      b.beam(pos(u, .21, edge), pos(u, peak(i), outer), .19, .17, frame);
      if (i === 16) continue;
      b.beam(pos(u, peak(i), outer), pos(end, peak(i + 1), outer), .21, .24, frame);
      if (!north) b.rod(pos(u, .2, edge), pos(end, 2.7, edge), .076, frame);
    }
  }
}

function sportsField(b, route, s) {
  const side = route.reverse ? -1 : 1;
  b.transform = new T.Matrix4().makeRotationY(yaw(s)).setPosition(...groundPoint(s, MID + side * 44, STREET_Y));
  for (let i = 0; i < 10; i++) b.box(0, .061, (i - 4.5) * 5.2, 37, .14, 5.2, i % 2 ? 0x4f8b49 : 0x599753);
  const chalk = (x, z, w, d) => b.box(x, .145, z, w, .031, d, white);
  chalk(0, 0, 34, .14);
  for (let i = 0; i < 24; i++) b.box(4.9 * Math.sin(i * PI / 12), .146, 4.9 * Math.cos(i * PI / 12),
    1.31, .034, .13, white, 0, i * PI / 12);
  for (const k of [-1, 1]) {
    chalk(k * 17, 0, .14, 49);
    chalk(0, k * 24.5, 34, .14);
    chalk(0, k * 17, 17, .14);
    for (const dir of [-1, 1]) {
      chalk(dir * 8.5, k * 20.75, .14, 7.5);
      b.cyl(dir * 3.45, 1.37, k * 24.5, .092, 2.5, white);
      b.rod([dir * 3.45, .17, k * 25.95], [dir * 3.45, 2.59, k * 24.5], .077, white);
    }
    b.box(0, 2.6, k * 24.5, 7, .16, .16, white);
  }
  b.transform = null;
}

export function localFeatures(b, route, start, end) {
  const at = (anchor, draw) => {
    const s = route.geo.outbound(anchor);
    if (s >= start && s < end) draw(s);
  };
  at(2029, s => footbridge(b, route, s, true));
  if (route.line === 2) {
    at(8870, s => footbridge(b, route, s, false));
    at(9612, s => sportsField(b, route, s));
  }
}

export function freightYard(b, route, s) {
  const side = route.reverse ? -1 : 1;
  for (const dist of [25, 30]) {
    const x = MID + side * dist;
    const run = (dx, y, w, h, color) => b.beam(groundPoint(s, x + dx, y), groundPoint(s + 8, x + dx, y), w, h, color);
    run(0, -.15, 4.7, .18, 0x635e56);
    for (const dir of [-1, 1]) run(dir * .72, .007, .101, .14, steel);
    for (let i = 0; i < 8; i++) b.box(...groundPoint(s + i, x, -.033), 2.29, .06, .22, 0x867568, 0, yaw(s + i));
  }
  const at = Math.floor(route.geo.outbound(s + 4) / 8);
  if (at % 9 < 2) return;
  const colors = [0xb95834, 0xbc7736, 0x2e6284, 0x367972, 0xd3d4ca];
  for (const dir of [-1, 1]) {
    const x = MID + 30 * side;
    b.box(...groundPoint(s + 4 + dir * 2.86, x, .42), 2.07, .81, 1.29, 0x202935, 0, yaw(s + 4));
    b.box(...groundPoint(s + 4, x + dir * 1.23, 1.78), .081, 1.92, 6.83, 0x304656, 0, yaw(s + 4));
  }
  b.box(...groundPoint(s + 4, MID + 30 * side, 1.86), 2.54, 2.32, 7.35, colors[at % colors.length], 0, yaw(s + 4));
}
