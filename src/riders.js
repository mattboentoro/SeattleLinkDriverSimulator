import * as T from 'three';
import { PI, Parts, ease, keep, lit, mix, pitch, point, yaw } from './gfx.js';
import { DOORS } from './train.js';
import { clamp } from './drive.js';

const shirts = [0x8e4130, 0x237484, 0x43516c, 0xc28634, 0x84394e, 0x344c45,
  0x6288a2, 0x493e4c, 0x73805c, 0xbe9875, 0x4e456c, 0x1e4850, 0xb46f46];
const skins = [0xb8734c, 0xebb88e, 0x704633, 0xcd8854, 0x9e5a39, 0xf3c7a5, 0x603d30];
const hair = [0x2a2025, 0x473024, 0xb1804d, 0x171923, 0x99938f, 0x372522];
const actor = new T.Object3D();
const oval = keep(new T.SphereGeometry(1, 9, 6));
const profile = points => keep(new T.LatheGeometry(points.map(p => new T.Vector2(...p)), 10));
const jacket = profile([[0,-.055],[.86,-.054],[.99,-.018],[.91,.17],[1,.366],[.96,.462],[.66,.518],[0,.536]]);
const head = profile([[0,-.136],[.51,-.117],[.86,-.064],[1,.012],[.98,.074],[.68,.126],[0,.142]]);
const limb = profile([[0,-.5],[.66,-.49],[.84,-.4],[.98,.17],[1,.35],[.75,.46],[0,.5]]);
const shade = new T.Color();

function face(b, id, y, skin, time) {
  const color = hair[id % hair.length], cap = id % 7 === 1;
  const turn = .14 * Math.sin(time*.59 + id*3);
  const x = .116 * Math.sin(turn);
  b.add(head,0,y,.017,.099,1,.115,skin,0,turn);
  for (const k of [-1,1]) {
    b.add(oval,k*.094,y-.006,.006-k*x,.016,.032,.021,skin);
    b.add(oval,x+k*.04,y+.009,.121-k*x*.35,.012,.006,.006,0x352724,0,turn);
    b.add(oval,x+k*.041,y+.025,.118-k*x*.35,.023,.004,.005,color,0,turn,-k*.12);
    if (id % 4 === 2) {
      b.add(oval,x+k*.041,y+.009,.125-k*x*.35,.037,.024,.005,0x263748,0,turn);
      b.add(oval,x+k*.041,y+.015,.129-k*x*.35,.029,.009,.003,0x72919c,0,turn);
    }
  }
  b.add(oval,x,y-.018,.131,.016,.024,.021,skin,0,turn);
  b.add(oval,x*.93,y-.071,.108,.027,.005,.006,0x92524a,0,turn);
  b.add(oval,0,y+.089,-.006,.111,.085,.135,color,0,turn);
  b.add(oval,0,y+.018,-.061,.105,.127,.076,color,0,turn);
  if (cap) {
    b.add(oval,0,y+.111,.007,.118,.082,.149,0x344965);
    b.add(oval,x,y+.068,.138,.107,.011,.098,0x243953,0,turn);
  } else if (id % 3 === 0) {
    b.add(oval,0,y-.104,-.102,.116,.201,.07,color);
    for (const k of [-1,1]) b.add(oval,k*.092,y-.055,.006,.032,.154,.068,color,.18);
  } else if (id % 3 === 2) {
    b.add(oval,-.033,y+.094,.074,.081,.066,.067,color,0,turn,.2);
    if (id % 2) b.add(oval,0,y+.083,-.132,.08,.078,.082,color);
  } else if (id % 5 === 4) {
    b.add(oval,0,y-.106,.051,.072,.049,.072,color);
  }
}

function person(b, id, s, x, facing, time, walking, sitting, lean = 0, sway = 0, segmentFrame) {
  const skin = skins[id % skins.length], coat = shirts[id % shirts.length];
  const pants = [0x30353c,0x455875,0x262933,0x6c6258][id%4];
  const trim = shade.set(coat).multiplyScalar(.47).getHex();
  const size = .936 + (id * 13 % 17) * .0072, width = .167 + (id*7%8)*.004;
  const phase = 10.6*time + id, stride = walking ? .265*Math.sin(phase) : 0;
  const y = sitting ? .58 : .923 - Math.abs(stride)*.141;
  const bag = !sitting && id % 3 === 1;
  const reading = !walking && id % 4 === 0;
  if (segmentFrame) {
    const { rear, offset, pivot } = segmentFrame, sign = rear ? -1 : 1;
    actor.position.set(sign*x, .548, sign*(s-offset)).applyQuaternion(pivot.quaternion).add(pivot.position);
    actor.quaternion.copy(pivot.quaternion);
    if (rear) actor.rotateY(PI);
  } else {
    actor.position.set(...point(s, x, .542));
    actor.rotation.set(pitch(s), yaw(s), 0, 'YXZ');
  }
  actor.rotateY(facing);
  actor.rotateX(lean);
  actor.rotateZ(sway);
  actor.scale.set(size, sitting ? 1 : size, size);
  actor.updateMatrix();
  b.transform = actor.matrix;
  // A tapered segment between two joints, in the character's sagittal plane.
  const segment = (at, ay, az, by, bz, radius, color) => {
    const dy = ay-by, dz = az-bz;
    b.add(limb,at,(ay+by)/2,(az+bz)/2,radius,Math.hypot(dy,dz)+.095,radius*1.04,color,Math.atan2(dz,dy));
  };
  for (const k of [-1,1]) {
    const swing = k*stride, u = k*.088;
    const lift = walking ? Math.max(0,-k*Math.cos(phase)) : 0;
    const foot = sitting ? .375 : swing + (!walking ? k*.038 : 0);
    const ankle = .103 + .119*lift, knee = sitting ? .56 : .497 + .046*lift;
    const kneeZ = sitting ? .368 : .53*swing + .052 + .123*lift;
    segment(u,y,0,knee,kneeZ,.092,pants);
    segment(u,knee,kneeZ,ankle,foot,.073,pants);
    b.add(oval,u,ankle-.036,foot+.041,.071,.062,.14,0x202534,0,k*.085);
    b.add(oval,u,ankle-.078,foot+.041,.072,.023,.142,id%3 ? 0x424043 : 0xd7d1bf,0,k*.085);
    const shoulder = (width+.011)*k, elbow = y+.206, elbowZ = -.026-swing*.34;
    const bent = reading && k === 1;
    const handZ = bent ? .245 : sitting ? .266 : .083 - swing*.81;
    const handY = bent ? y+.319 : sitting ? y+.107 : y-.024+.36*Math.abs(swing);
    segment(shoulder,y+.46,0,elbow,elbowZ,.071,coat);
    segment(shoulder,elbow,elbowZ,handY,handZ,.056,coat);
    b.add(oval,shoulder,handY-.048,handZ+.02,.039,.074,.046,skin,sitting ? -.9 : -.26);
    if (bent) b.box(shoulder,handY+.022,handZ+.035,.078,.14,.017,0x1e2731,-.34);
    if (bag) b.beam([k*.126,y+.48,.07],[k*.156,y+.179,.089],.035,.015,0x29303d);
  }
  b.add(oval,0,y-.015,0,width,.105,.123,pants);
  b.add(jacket,0,y,0,width,1,.134,coat);
  b.cyl(0,y+.542,.012,.06,.146,skin);
  b.add(oval,0,y+.505,0,.116,.052,.129,trim);
  if (id%3 !== 2) {
    b.box(0,y+.245,.13,.011,.475,.011,trim);
    for (const k of [-1,1]) b.box(.077*k,y+.076,.115,.073,.014,.011,trim,0,k*.28,k*.39);
  }
  if (bag) {
    b.add(oval,0,y+.277,-.159,.164,.254,.108,0x273449);
    b.add(oval,0,y+.208,-.245,.133,.123,.054,0x465b6c);
  }
  face(b,id,y+.713,skin,time);
}

// A passenger's route goes via the door center. During an imprecise stop the
// platform part stays fixed, but the crossing moves with the actual train.
function passenger(b, d, slot, progress, exiting, train) {
  const di = slot % 8, row = Math.floor(slot / 8);
  const doorZ = DOORS[di], doorS = d.s - doorZ, sign = d.stop.side;
  const seat = row < 4, side = row % 2 ? 1 : -1;
  const dist = seat ? 1.39 + .84 * Math.floor(row / 2) : -.36;
  const z = doorZ + (di % 2 ? -1 : 1) * dist;
  const x = side * (seat ? .984 : .79);
  const lean = .074 * d.accel - .29 * d.jolt;
  const sway = .018 * Math.sin(d.time * 2.31 + slot) + d.v * .00157 * Math.sin(d.s / 44);
  if (progress >= 1) {
    const facing = seat ? (di % 2 ? PI : 0) : -side * PI / 2;
    // Once aboard, use the rigid car's transform, not a second sample
    // of the curved track under the seat.
    person(b, slot, z, x, facing, d.time, false, seat, lean, sway, train.segments[Math.floor(di/2)]);
    return;
  }
  const t = ease(clamp((progress - ((slot * 11) % 8) * .026) / .816, 0, 1));
  const waitS = d.stop.s - doorZ + (exiting ? 1 : -1) * (.427 + row * .57);
  const narrow = d.stop.ramp || d.stop.name === 'SeaTac/Airport';
  const waitX = sign * (narrow ? 2.12 + (slot % 3) * .1 : 2.63 + (slot % 3) * .42);
  const path = [[waitS, waitX], [doorS, 1.92 * sign], [doorS, 0], [d.s - z, 0], [d.s - z, x]];
  const i = Math.min(3, Math.floor(t * 4)), p = path[i], q = path[i + 1];
  const facing = t === 0 ? -sign * PI / 2 : Math.atan2(q[1] - p[1], p[0] - q[0]);
  person(b, slot, mix(p[0], q[0], t * 4 - i), mix(p[1], q[1], t * 4 - i),
    facing + (exiting ? PI : 0), d.time, t > 0 && t < 1, false);
}

export class Riders {
  constructor(parent, train) {
    this.train = train;
    // A full manifest, exchanging passengers and two nearby platforms.
    this.parts = new Parts(parent, lit, true, 1600);
  }
  update(d) {
    const b = this.parts, { leave, stay, board } = d.plan;
    b.begin();
    const split = leave.length && board.length ? .44 : leave.length ? 1 : 0;
    for (const slot of stay) passenger(b, d, slot, 1, false, this.train);
    for (const slot of leave) passenger(b, d, slot, 1 - Math.min(1, d.transfer / split), true, this.train);
    if (d.distance < 190) for (const slot of board)
      passenger(b, d, slot, Math.max(0, (d.transfer - split) / (1 - split)), false, this.train);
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
