import * as T from 'three';
import { PI, Parts, ease, lit, mix, pitch, point, yaw } from './gfx.js';
import { DOORS } from './train.js';
import { clamp } from './drive.js';

const shirts = [0xa64334, 0x147f8c, 0x384675, 0xcf8a23, 0x9e4983, 0x305849,
  0x3d95c3, 0x4c3744, 0x93b078, 0xd7a082, 0x724784, 0x2a6d5b, 0xb87643];
const skins = [0xb8734c, 0xf3c499, 0x734938, 0xd69966, 0x9e5a39, 0xffdbb9, 0x603d30];
const hair = [0x2a2025, 0x473024, 0xc08543, 0x171923, 0xb7afa5];
const actor = new T.Object3D();

function person(b, id, s, x, facing, time, walking, sitting, lean = 0, sway = 0) {
  const skin = skins[id % 7], coat = shirts[id % shirts.length];
  const pants = id % 3 === 1 ? 0x38465a : 0x29313d;
  const size = .936 + (id * 13 % 17) * .0072;
  const stride = walking ? .39 * Math.sin(11 * time + id) : 0;
  const hip = sitting ? .556 : .855, y = hip + (walking ? Math.abs(stride) * .092 : 0);
  actor.position.set(...point(s, x, .542));
  actor.rotation.set(lean + pitch(s), yaw(s), sway, 'YXZ');
  actor.rotateY(facing);
  actor.scale.set(size, size, size);
  actor.updateMatrix();
  b.transform = actor.matrix;
  for (const k of [-1, 1]) {
    const z = stride * k;
    if (sitting) {
      b.box(k * .098, hip - .029, .193, .151, .16, .43, pants);
      b.box(k * .098, .283, .349, .139, .449, .159, pants);
    } else {
      b.box(k * .098, .46, z, .15, .812, .16, pants, z * -1.71);
    }
    b.box(k * .098, .066, sitting ? .391 : z * 1.61 + .047, .168, .133, .26, 0x192536);
    b.box(k * .219, y + .278, -z * .44, .119, .487, .154, coat, -z * 1.85);
    b.ball(k * .219, y + .032, -z * .91, .066, .095, .069, skin);
  }
  b.box(0, y + .248, 0, .381, .597, .247, coat);
  b.box(0, y + .571, 0, .125, .152, .122, skin);
  b.ball(0, y + .723, 0, .157, .19, .154, skin);
  b.ball(0, y + .818, -.024, .165, .121, .165, hair[id % 5]);
  if (id % 3 === 0) b.box(0, y + .657, -.113, .283, .306, .119, hair[id % 5]);
  if (id % 5 === 1) b.box(0, y + .845, .041, .337, .079, .423, 0x243f65);
  if (!sitting && id % 2) b.box(0, y + .271, -.194, .328, .407, .161, 0x253348);
  for (const k of [-1, 1]) b.box(k * .059, y + .736, .14, .023, .027, .014, 0x352520);
}

// A passenger's route goes via the door center. During an imprecise stop the
// platform part stays fixed, but the crossing moves with the actual train.
function passenger(b, d, slot, progress, exiting) {
  const di = slot % 8, row = Math.floor(slot / 8);
  const doorZ = DOORS[di], doorS = d.s - doorZ, sign = d.stop.side;
  const seat = row < 4, side = row % 2 ? 1 : -1;
  const dist = row === 4 ? .93 : 1.39 + .77 * Math.floor(row / 2);
  const z = doorZ + (di % 2 ? -1 : 1) * dist;
  const x = side * (seat ? .957 : .43);
  const lean = .074 * d.accel - .29 * d.jolt;
  const sway = .018 * Math.sin(d.time * 2.31 + slot) + d.v * .00157 * Math.sin(d.s / 44);
  if (progress >= 1) {
    person(b, slot, d.s - z, x, -side * PI / 2, d.time, false, seat, lean, sway);
    return;
  }
  const t = ease(clamp((progress - ((slot * 11) % 8) * .026) / .816, 0, 1));
  const waitS = d.stop.s - doorZ + (exiting ? 1 : -1) * (.427 + row * .342);
  const narrow = d.stop.ramp || d.stop.name === 'SeaTac/Airport';
  const waitX = sign * (narrow ? 2.12 + (slot % 3) * .1 : 2.63 + (slot % 3) * .42);
  const path = [[waitS, waitX], [doorS, 1.92 * sign], [doorS, .423 * sign], [d.s - z, x]];
  const i = Math.min(2, Math.floor(t * 3)), p = path[i], q = path[i + 1];
  const facing = t === 0 ? -sign * PI / 2 : Math.atan2(q[1] - p[1], p[0] - q[0]);
  person(b, slot, mix(p[0], q[0], t * 3 - i), mix(p[1], q[1], t * 3 - i),
    facing + (exiting ? PI : 0), d.time, t > 0 && t < 1, false);
}

export class Riders {
  constructor(parent) {
    this.parts = new Parts(parent, lit, true, 1400);
  }
  update(d) {
    const b = this.parts, { leave, stay, board } = d.plan;
    b.begin();
    const split = leave.length && board.length ? .44 : leave.length ? 1 : 0;
    for (const slot of stay) passenger(b, d, slot, 1, false);
    for (const slot of leave) passenger(b, d, slot, 1 - Math.min(1, d.transfer / split), true);
    if (d.distance < 190) for (const slot of board)
      passenger(b, d, slot, Math.max(0, (d.transfer - split) / (1 - split)), false);
    for (const st of d.route.stops) {
      if (Math.abs(st.s - d.s) > 150) continue;
      for (let i = 0; i < 7; i++) {
        const offset = i < 3 ? 4 + i * 2.33 : 17 - 12.8 * i;
        const waiting = st.ramp || st.name === 'SeaTac/Airport' ? 4.73 : 2.51 + (i % 3) * .521;
        person(b, 71 + i + st.id, st.s + offset, st.side * waiting,
          st.side * (-PI / 2 + .51 * Math.sin(d.time * .51 + i)), d.time, false, false);
      }
    }
    b.finish();
  }
}
