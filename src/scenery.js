import * as T from 'three';
import { PI, TAU, Parts, faces, group, keep, mix, panel, random, texture } from './gfx.js';
import { project } from './geography.js';
import { reflective, skyDome } from './daylight.js';
import { masonry as concrete, ballast, railSteel } from './surfaces.js';

// Small, north-aligned relief inside the sky dome. The two ridges move by
// the same geographic offset as the observer, not by the compressed track.
function cascades(parent) {
  const range = group(parent), rng = random(981);
  range.name = 'cascades';
  range.scale.set(.007, .007 * .67, .007);
  function ridge(points, snow) {
    const vertices = [], colors = [], edge = [];
    for (let i = 1; i < points.length; i++) {
      const [ax, az] = project(...points[i - 1]), [bx, bz] = project(...points[i]);
      const steps = Math.ceil(Math.hypot(bx - ax, bz - az) / (snow ? 820 : 1350));
      for (let j = 0; j < steps; j++) {
        const t = j / steps;
        const h = mix(points[i - 1][2], points[i][2], t) * (1 - (j ? rng() * (snow ? .17 : .066) : 0));
        edge.push([mix(ax, bx, t), h * (snow ? 3.94 : 2.52), mix(az, bz, t)]);
      }
    }
    const [x, z] = project(...points.at(-1));
    edge.push([x, 0, z]);
    const haze = 0xc6dfef, foothill = snow ? 0x9cbfd6 : 0x80adbd;
    // Share each snow line and sloping spur between adjacent facets.
    const profile = edge.map(([x,h,z], i) => {
      const ice = Math.min(h, 4930 + rng()*1190 + 465*Math.cos(i*.41));
      const toe = z - h*(.18+.12*Math.sin(i*.58));
      return [[x,h,z], [x,ice,z-(h-ice)*.17], [x,h*(.29+rng()*.23),toe], [x,-1700,toe]];
    });
    for (let i = 1; i < profile.length; i++) {
      const [a,left,u,base] = profile[i-1], [b,right,v,end] = profile[i];
      const sunny = b[1] < a[1];
      const tint = snow ? (sunny ? 0x96bbd6 : 0x7199bb) : (sunny ? 0x709dad : 0x588496);
      const ice = sunny ? 0xfffcf2 : 0xcde3f2;
      if (snow && (a[1] > left[1] || b[1] > right[1])) {
        const t = .24+rng()*.37;
        const mid = left.map((p,j) => mix(p,right[j],t));
        mid[1] = mix(mid[1], mix(a[1],b[1],t), .61);
        vertices.push(...a, ...b, ...mid, ...a, ...mid, ...left, ...b, ...right, ...mid, ...left, ...mid, ...right);
        colors.push(ice, [ice, 0xb0cfe4, ice], [ice, ice, 0x9ebfd9], tint);
      }
      vertices.push(...left, ...right, ...u, ...right, ...v, ...u, ...u, ...v, ...base, ...v, ...end, ...base);
      colors.push([tint, tint, foothill], [tint, foothill, foothill], [foothill, foothill, haze], [foothill, haze, haze]);
    }
    const m = faces(range, vertices, colors, true);
    m.material.depthWrite = false;
    m.renderOrder = snow ? -9 : -8;
  }
  // Stylized crests from Three Fingers past Index and Snoqualmie Pass.
  ridge([[48.38,-121.85,0],[48.17,-121.688,2090],[48.1,-121.56,1450],[47.94,-121.47,2140],
    [47.86,-121.43,1420],[47.774,-121.58,1826],[47.73,-121.39,1360],[47.67,-121.26,2400],
    [47.585,-121.24,1670],[47.56,-121.17,2330],[47.51,-121.31,1570],[47.46,-121.41,1914],
    [47.411,-121.42,1260],[47.33,-121.45,1880],[47.22,-121.48,1120],[47.12,-121.47,1660],
    [46.98,-121.56,0]], true);
  // Closer wooded foothills, including Pilchuck, Mount Si and Tiger.
  ridge([[48.18,-121.91,0],[48.058,-121.798,1629],[47.92,-121.81,610],[47.83,-121.77,920],
    [47.71,-121.76,462],[47.64,-121.77,850],[47.59,-121.77,655],[47.508,-121.74,1242],
    [47.48,-121.86,370],[47.49,-121.95,915],[47.417,-121.928,548],[47.362,-121.889,726],
    [47.24,-121.81,421],[47.1,-121.78,0]], false);
}

export function sky(parent, { rainier, panorama }) {
  const object = group(parent);
  object.add(skyDome(panorama));
  cascades(object);
  // Face the camera from the south. Rotation and distance scaling apply
  // to this one illustration, not to the sky or the world around the player.
  const mountain = group(object);
  mountain.name = 'rainier';
  const map = new T.Texture(rainier);
  map.colorSpace = T.SRGBColorSpace;
  map.needsUpdate = true;
  const material = new T.MeshBasicMaterial({ map, fog: false, transparent: true, depthWrite: false });
  panel(mountain, material, 0, 121, 850, 1080, 242, PI).renderOrder = -9;
  return object;
}

export const leaves = keep(new T.Texture());
leaves.colorSpace = T.SRGBColorSpace;
const crown = keep(new T.MeshLambertMaterial({
  map: leaves, side: T.DoubleSide, alphaTest: .34, alphaToCoverage: true
}));
// The cards share an upward-facing crown normal on both sides.
crown.onBeforeCompile = shader => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>',
    'normal *= gl_FrontFacing ? 1. : -1.;');
};
const trees = [0,1,2,3].map(index => {
  const shape = new T.BufferGeometry(), pos = [], uv = [], normals = [], faces = [];
  for (let i = 0; i < 3; i++) {
    const angle = PI*i/3, dx = Math.cos(angle), dz = Math.sin(angle);
    for (const y of [0,1]) for (const k of [-1,1]) {
      pos.push(k*.5*dx,y,k*.5*dz);
      normals.push(.49*k*dx,.87,.49*k*dz);
      uv.push((index+(k > 0 ? .996 : .004))*.25,y);
    }
    const j = 4*i;
    faces.push(j,j+1,j+2,j+1,j+3,j+2);
  }
  shape.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  shape.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  shape.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  shape.setIndex(faces);
  return keep(shape);
});

export function fir(b, x, y, z, h, seed) {
  const w = h*(.47+.087*seed);
  b.layer(crown).add(trees[seed > .72 ? 1 : 0],x,y-.035,z,w,h,w,seed > .5 ? 0xfffaff : 0xccdbea,0,TAU*seed);
}

export function tree(b, x, y, z, h, seed) {
  const w = h*(.75+.14*seed);
  b.layer(crown).add(trees[seed > .59 ? 2 : 3],x,y-.05,z,w,h,w,seed > .81 ? 0xffdd98 : 0xffffff,0,TAU*seed);
}

export function parkingRow(b, x, y, z, count, rng) {
  const colors = [0xc3c8ce, 0x355574, 0x913431, 0xecebe7, 0x2d343e, 0x8c989a];
  for (let i = 0; i <= count; i++) {
    const across = x + i * 2.24;
    b.box(across, y + .018, z, .074, .036, 4.2, 0xf1f3f2);
    if (i === count || rng() < .24) continue;
    const c = colors[Math.floor(rng() * colors.length)];
    b.box(across + 1.12, y + .48, z, 1.6, .69, 3.68, c);
    b.box(across + 1.12, y + .99, z, 1.47, .52, 2.12, 0x293b4a);
    b.box(across + 1.12, y + 1.28, z, 1.43, .08, 1.89, c);
  }
}

export function parkedBus(b, x, y, z, angle, hybrid) {
  const paint = hybrid ? 0x276f72 : 0x27548a;
  b.transform = new T.Matrix4().makeRotationY(angle).setPosition(x, y, z);
  b.box(0, 1.2, 0, 2.58, 1.94, 11.66, 0xe5a736);
  b.box(0, 1.83, 0, 2.61, 1.17, 11.73, 0x21374c);
  b.box(0, 2.54, 0, 2.63, .28, 11.73, paint);
  b.box(0, 2.76, 0, 2.58, .2, 11.73, 0xe0e5df);
  b.box(0, 2.98, .84, 1.86, .31, 5.26, 0xb8bfbc);
  for (const k of [-1, 1]) b.cyl(0, .42, 3.44 * k, .43, 2.66, 0x242932, 0, 0, PI / 2);
  for (let j = -4; j <= 4; j += 2) b.box(0, 1.82, j, 2.64, 1.1, .096, paint);
  b.transform = null;
}

function facade(dark) {
  const map = keep(texture(384, 768, (c, w, h) => {
    const rng = random(dark ? 44 : 88);
    c.fillStyle = dark ? '#263b54' : '#eef1f3';
    c.fillRect(0, 0, w, h);
    const dx = dark ? 24 : 48, dy = dark ? 27 : 64;
    for (let x = 0; x < w; x += dx) for (let y = 0; y < h; y += dy) {
      c.fillStyle = dark ? ['#548198', '#7ea5ba', '#6590aa', '#548095'][Math.floor(rng() * 4)] :
        ['#476784', '#829db2', '#698297'][Math.floor(rng() * 3)];
      if (rng() < .057) c.fillStyle = '#ffdfaa';
      c.fillRect(x + (dark ? 1 : 8), y + 4, dx - (dark ? 2 : 16), dy - (dark ? 5 : 19));
    }
    const gradient = c.createLinearGradient(0, 0, 0, h);
    gradient.addColorStop(0, '#c6e5ff69');
    gradient.addColorStop(.48, '#b6d7ef0d');
    gradient.addColorStop(1, '#12253f85');
    c.fillStyle = gradient;
    c.fillRect(0, 0, w, h);
  }));
  return keep(dark ? reflective(new T.MeshPhongMaterial({ map, shininess: 22 }), .19) : new T.MeshLambertMaterial({ map }));
}
const towerGlass = facade(true), masonry = facade(false);

export class Buildings {
  constructor(parent) {
    this.glass = new Parts(parent, towerGlass, true);
    this.brick = new Parts(parent, masonry, true);
    this.trim = new Parts(parent, concrete, true);
  }
  tower(x, y, z, w, h, d, seed, glass = true) {
    const paint = glass ? [0xe1fcff, 0xa7c4e6, 0xd5edf8, 0x8eabbd, 0xfff6ef] :
      [0xdaa785, 0xacbabd, 0xf9e9cf, 0xf5dbc6, 0xc77b62];
    (glass ? this.glass : this.brick).box(x, y + h / 2, z, w, h, d, paint[Math.floor(seed * 5)]);
    this.trim.box(x, y + h + .14, z, w * 1.025, .28, d * 1.025, glass ? 0xa6c1cd : 0x696e74);
    this.trim.box(x + w * .12, y + h * 1.035, z, w * .61, .07 * h, d * .51, 0x899ea9);
    if (glass) for (let k = -1; k <= 1; k += 2) {
      this.trim.box(x + k * w * .487, y + h * .5, z, w * .05, h, d * 1.017, 0xa3b8c9);
    }
  }
  lowRise(x, y, z, angle, width, length, floors, office, seed, roof) {
    // Model each floor, rather than shrinking a high-rise texture with
    // dozens of rows of windows onto a neighborhood-scale building.
    const b = this.trim;
    const walls = office ? [0xd7e2de, 0xa7b6bd, 0xd0c6b3] : [0xb26449, 0xebe0c8, 0xa44735, 0xcab9a4, 0x778995];
    const wall = walls[Math.floor(seed * walls.length)];
    const frame = office ? 0x526b75 : 0x394c5a;
    const pane = office ? (seed < .5 ? 0x346478 : 0x48899e) : 0x405f74;
    const step = office ? 3.75 : 3.12;
    const height = 4 + (floors - 1) * step;
    b.transform = new T.Matrix4().makeRotationY(angle).setPosition(x, y, z);
    if (roof) b.transform.scale(new T.Vector3(1, roof / (height + .4), 1));
    b.box(0, height / 2, 0, width, height, length, wall);
    b.box(0, 1.87, 0, width + .1, 2.7, length + .1, pane);
    b.box(0, 3.59, 0, width + 1.24, .26, length + .61, office ? frame : seed > .5 ? 0x166761 : 0x953e30);
    for (let i = 1; i < floors; i++) {
      const center = 4 + (i - .5) * step;
      b.box(0, center, 0, width + .12, step * (office ? .71 : .55), length + .12, pane);
      if (office) b.box(0, center + .63, 0, width + .17, .12, length + .17, frame);
    }
    const bays = Math.round(length / (office ? 2.7 : 3.2));
    const posts = Math.round(width / 3);
    for (let i = 1; i < bays; i++) {
      const offset = (i / bays - .5) * length;
      b.box(0, height / 2, offset, width + .23, height, office ? .16 : .88, wall);
      if (i % 3 === 0 && !office) b.box(0, height / 2, offset, width + .5, height, .43, frame);
    }
    for (let i = 1; i < posts; i++) {
      b.box((i / posts - .5) * width, height / 2, 0, office ? .18 : .82, height, length + .26, wall);
    }
    for (const dx of [-1, 1]) for (const dz of [-1, 1])
      b.box(dx * width / 2, height / 2, dz * length / 2, .43, height, .43, wall);
    if (floors >= 4 && !office) {
      for (let i = 1; i < floors; i++) {
        b.box(0, 4 + (i - 1) * step, length * .21, width + 2.04, .22, 3.81, 0xd9d5c7);
        b.box(0, 4.84 + (i - 1) * step, length * .21, width + 2.03, .11, 3.8, frame);
      }
    }
    b.box(0, height + .12, 0, width + .55, .34, length + .61, frame);
    b.box(0, height + .33, 0, width - .56, .14, length - .56, 0xb4bdc0);
    b.box(width * .18, height + .84, length * -.23, width * .24, .95, length * .23, 0x879798);
    b.transform = null;
  }
  house(x, y, z, angle, roof, seed) {
    const b = this.trim;
    const color = [0xc0c9bc, 0xe5d3af, 0x97b1bc, 0xc3b09d, 0x8199a2][Math.floor(seed * 5)];
    const width = 8.4 + seed * 2, length = 11.3;
    const peak = Math.min(1.95, roof * .34), eaves = roof - peak;
    const levels = roof > 6.35 ? 2 : 1;
    const slope = Math.atan2(peak, width / 2);
    b.transform = new T.Matrix4().makeRotationY(angle).setPosition(x, y, z);
    b.box(0, eaves / 2, 0, width, eaves, length, color);
    for (let i = 0; i < 4; i++)
      b.box(0, eaves + i * peak / 4, 0, width * (1 - i / 4), peak / 4, length, color);
    for (const side of [-1, 1]) {
      b.box(side * width / 4, eaves + peak / 2, 0, Math.hypot(width / 2, peak) + .56, .26,
        length + .78, 0x43515b, 0, 0, -side * slope);
      b.box(side * (width / 2 + .07), 1.05, 0, .19, 2.1, 1.04, 0x915a45);
      for (let floor = 0; floor < levels; floor++) {
        const center = eaves * (floor + .54) / levels;
        b.box(0, center, side * 3.38, width + .11, 1.25, 1.97, 0x365365);
        b.box(side * 2.15, center, 0, 1.6, 1.26, length + .11, 0x476276);
      }
    }
    b.transform = null;
  }
  garage(x, y, z, angle, levels) {
    const b = this.trim;
    b.transform = new T.Matrix4().makeRotationY(angle).setPosition(x, y, z);
    const height = levels * 2.96;
    b.box(0, height / 2, 0, 18.8, height, 20.7, 0x28394a);
    for (let i = 0; i <= levels; i++) {
      b.box(0, i * 2.96 + .18, 0, 20.05, .89, 21.75, 0xbcc6c8);
      b.box(0, i * 2.96 + .67, 0, 20.14, .13, 21.82, 0xebefed);
    }
    for (let i = -2; i <= 2; i++) {
      b.box(i * 4.88, height / 2, 0, .47, height, 21.56, 0x99a7af);
      b.box(0, height / 2, i * 5.29, 19.84, height, .44, 0xb9c4c4);
    }
    b.box(6.9, height / 2, -9.27, 4.17, height + 2.16, 4.56, 0x688497);
    b.transform = null;
  }
  lot(x, y, z, angle, r) {
    const b = this.trim;
    b.transform = new T.Matrix4().makeRotationY(angle).setPosition(x, y, z);
    b.box(0, .013, 0, 18.2, .035, 20, 0x59626a);
    const cars = [0xe3e8ed, 0x344f68, 0x973936, 0xacc1bf, 0x263445, 0xd8d7ce];
    for (const side of [-1, 1]) {
      b.box(8.84 * side, .09, 0, .28, .16, 19.8, 0xd5d4ca);
      for (let i = 0; i <= 7; i++) {
        const row = (i - 3.5) * 2.67;
        b.box(5.92 * side, .041, row, 5.39, .024, .105, 0xe3e6d8);
        if (i === 7 || r() < .29) continue;
        const color = cars[Math.floor(r() * cars.length)];
        const px = side * (6.04 + r() * .27), pz = row + 1.34;
        b.box(px, .53, pz, 4.1, .79, 1.82, color);
        b.box(px, 1.18, pz, 2.34, .59, 1.71, 0x263e50);
        b.box(px, 1.49, pz, 2.11, .105, 1.67, color);
      }
    }
    b.cyl(8.8, 2.47, 0, .067, 5, 0x445462);
    b.box(8.28, 5, 0, 1.32, .12, .51, 0xd9e1e0);
    b.transform = null;
  }
  warehouse(x, y, z, angle, side, h, r) {
    const b = this.trim;
    b.transform = new T.Matrix4().makeRotationY(angle).setPosition(x, y, z);
    b.box(side, h * .5, 0, 15.5, h, 21.4, 0xbab7a9);
    b.box(side, h, 0, 16.1, .38, 21.8, r() < .6 ? 0xd8dcda : 0x798895);
    b.box(-6.86 * side, h - .49, 0, .33, .52, 21.55, 0x416578);
    for (let i = -1; i <= 1; i++) {
      b.box(-6.84 * side, 1.62, i * 6.4, .2, 3.22, 4.6, 0x405363);
      b.box(-6.99 * side, 1.54, i * 6.4, .12, 2.94, 4.1, 0x97a3a9);
      b.box(-7.07 * side, 2.19, i * 6.4, .11, .52, 3.49, 0x354c5b);
      for (const k of [-1, 1]) {
        b.box(-7.18 * side, .55, i * 6.4 + k * 2.28, .24, 1.08, .24, 0xe4b43a);
        b.box(k * 3.67, h + .27, i * 6.4, 1.52, .24, 4.34, 0x92adba);
      }
    }
    b.transform = null;
  }
  finish() { this.glass.finish(); this.brick.finish(); this.trim.finish(); }
}

export function needle(b, x, y, z, h) {
  const white = 0xeae9e3, gray = 0xa7b9bd;
  const at = (angle, radius, t) => [x + radius * h * Math.cos(angle), y + t * h, z + radius * h * Math.sin(angle)];
  for (let j = 0; j < 3; j++) {
    const a = TAU * j / 3;
    for (const off of [-.15, .15]) {
      const path = [[.118, 0], [.053, .32], [.021, .55], [.032, .673], [.084, .794]];
      for (let k = 1; k < path.length; k++)
        b.rod(at(a + off, ...path[k - 1]), at(a + off, ...path[k]), .0077 * h, white);
    }
  }
  const ring = (t, radius, thick, c) => b.cyl(x, y + t * h, z, h * radius, h * thick, c);
  ring(.404, .015, .808, gray);
  ring(.764, .061, .038, gray);
  ring(.787, .091, .014, white);
  ring(.799, .101, .015, 0x354f60);
  ring(.811, .126, .009, white);
  ring(.83, .09, .03, 0x304e63);
  ring(.846, .113, .009, white);
  ring(.855, .078, .012, 0xefae73);
  ring(.87, .049, .015, white);
  ring(.922, .005, .15, white);
  ring(.98, .003, .06, 0xd36047);
  for (let i = 0; i < 32; i++) {
    const a = i * TAU / 32;
    b.rod(at(a, .041, .748), at(a, .128, .81), .00155 * h, white);
    b.rod(at(a, .096, .807), at(a, .092, .846), .00152 * h, white);
    b.rod(at(a, .114, .848), at(a, .041, .88), .00192 * h, white);
  }
}

export function wheel(b, x, y, z, radius) {
  const center = [x, y, z];
  const p = i => [x + radius * Math.cos(i * TAU / 32), y + radius * Math.sin(i * TAU / 32), z];
  for (let i = 0; i < 32; i++) {
    b.rod(p(i), p(i + 1), radius * .023, 0xfff4dc);
    b.rod(p(i), center, radius * .009, 0xffffff);
    b.box(...p(i), radius * .105, radius * .085, radius * .128, 0x508198);
  }
  for (const sign of [-1, 1]) b.rod(center, [x + sign * .43 * radius, y - 1.29 * radius, z], radius * .059, 0xeeeeec);
}

export function ferry(b, x, y, z, k) {
  b.box(x, y + .4 * k, z, 21 * k, .96 * k, 7 * k, 0x135555);
  b.box(x, y + 1.45 * k, z, 18 * k, 1.28 * k, 6.8 * k, 0xfefdf7);
  b.box(x, y + 2.56 * k, z, 15 * k, k, 6.4 * k, 0x1b515c);
  b.box(x, y + 3.25 * k, z, 18 * k, .44 * k, 6.75 * k, 0xffffff);
  for (let i = -5; i <= 5; i++) b.box(x + i * k * 1.3, y + 2.61 * k, z, .25 * k, k, 6.55 * k, 0xe9fff8);
  for (const side of [-1, 1]) {
    b.box(x + side * k * 6.42, y + 3.87 * k, z, 3.18 * k, k, 4 * k, 0xf1f1ec);
    b.box(x + side * k * 6.42, y + 4.1 * k, z, 3.21 * k, .43 * k, 4.05 * k, 0x32647f);
    b.box(x + side * k * 6.42, y + 4.47 * k, z, 3.48 * k, .19 * k, 4.13 * k, 0xfafbf9);
    b.box(x + side * k * 1.73, y + 4.53 * k, z, k * .78, 2.18 * k, k, 0x1a4a49);
  }
}

export function mast(b, x, z, sign = 1) {
  const end = x - 3.82 * sign;
  b.box(x, 3.18, z, .135, 6.96, .176, 0x526573);
  b.box(x, .065, z, .39, .64, .36, 0x8d9ca2);
  b.rod([x, 6.24, z], [end, 5.91, z], .047, 0x576575);
  b.rod([x, 5.01, z], [end + sign * 1.1, 5.97, z], .039, 0x465364);
  b.rod([end + .93 * sign, 5.96, z], [end + 1.14 * sign, 5.56, z], .027, 0x516477);
  b.box(end + .96 * sign, 5.57, z, 1.12, .03, .041, 0x383d44);
  for (let i = 0; i < 5; i++) b.cyl(x - .46 * sign, 6.26 + i * .055, z, .076, .034, 0x3c5169);
}

export function titleScene(parent) {
  const root = group(parent), towers = new Buildings(root);
  const b = new Parts(root), rail = new Parts(root, concrete, true), rng = random(31441);
  b.box(0, -11.43, 15, 1200, .51, 1200, 0x519db8);
  for (let i = 0; i < 610; i++) b.box(280 * (rng() - .5), -11.166, 135 * rng() - 31,
    .46 + rng() ** 2 * 5.1, .025, .147, i % 3 ? 0x80bed1 : 0xd4fbfc);
  b.box(-22, -12, 158, 410, 3.6, 126, 0x6f8785);
  for (let i = 0; i < 87; i++) {
    const x = rng() * 227 - 144, z = 102 + 64 * rng();
    const w = 5 + rng() * 9, h = 7 + rng() ** 1.8 * 27;
    towers.tower(x, -10, z, w, h, w * .87, rng(), h > 14);
  }
  for (let i = 0; i < 30; i++) {
    const x = rng() * 140 - 92;
    towers.tower(x, -10, 97 + rng() * 9, rng() * 7 + 4, rng() * 8 + 4, 5.8, rng(), false);
  }
  towers.tower(-43, -10, 110, 11, 45, 9, .78);
  towers.tower(-48, -10, 106, 7, 42.5, 8, .72);
  towers.tower(-25, -10, 102, 11.43, 36, 12, .2);
  b.cone(-25, 28.64, 102, 8.03, 6.7, 0x76a5c8);
  towers.tower(-62, -10, 109, 9, 39, 9, .57);
  b.box(-62, 29, 109, 5.5, 2.51, 6.4, 0x7d919f);
  b.cyl(-62, 33.4, 109, .12, 7.4, 0x3e6976);
  towers.finish();
  const landmark = group(root);
  landmark.name = 'landmark';
  const park = new Parts(landmark);
  needle(park, 0, 0, 0, 48);
  park.box(0, -1.87, 6, 66, 3.47, 34, 0x526c72);
  park.box(0, -.15, 5.6, 66.7, .65, 34.05, 0x809957);
  park.box(0, -.37, -11.7, 66.7, .92, .93, 0xc5b6a1);
  park.cyl(0, .17, 0, 6.48, .54, 0xe6e5df);
  for (let i = 0; i < 36; i++) {
    const x = rng() * 64 - 32;
    const z = rng() * 22 - 9;
    if (Math.abs(x) > 5 || z < -4) fir(park, x, .1, z, 3.4 + 6 * rng(), rng());
  }
  for (let i = -15; i < 16; i++) park.box(i * 2, -1.6, -11.66, .32, 3.24, .42, 0x584b47);
  park.finish();
  b.box(10, -10.17, 84, 23, .84, 35, 0x8b7b71);
  for (let i = 0; i < 11; i++) b.box(i * 2, -11.12, 67, .46, 2.28, .51, 0x66594e);
  wheel(b, 10, -1.24, 72, 8.38);
  for (let i = 0; i < 72; i++) fir(b, rng() * 195 - 115, -11.2, 89 + 8 * rng(), 4 + 5 * rng(), rng());
  ferry(b, -52, -11.05, 34, .62);
  for (let i = 0; i < 13; i++) {
    const x = -31 - rng() * 107, z = rng() * 84;
    b.cyl(x, -6.3, z, .063, 10, 0xf2f6f0);
    b.box(x, -10.9, z, 4.74, .65, 1.47, 0xfcf9ef);
  }
  for (let i = 0; i < 33; i++) {
    const x = -11 - rng() * 21, z = -11 + rng() * 7;
    fir(b, x, -13, z, 6.2 + rng() * 6.3, rng());
  }
  b.finish();
  rail.box(0, -1.14, 45, 5.57, 1.37, 146, 0x8a9ca8);
  const bed = new Parts(root, ballast), rails = new Parts(root,railSteel);
  bed.box(0, -.33, 45, 5.42, .23, 146, 0x77726f);
  for (const x of [-2.59, 2.59]) {
    rail.box(x, -.19, 45, .37, .46, 146, 0xb6bfbe);
    rail.box(x, .064, 45, .405, .064, 146, 0xe7ebeb);
    rail.box(x, .112, 63, .113, .108, 90, 0x47556a);
  }
  for (let i = -20; i < 125; i++) {
    const z = i * .72;
    rail.box(0, -.16, z, 2.47, .156, .279, 0xa3a9af);
    for (const k of [-1, 1]) rail.box(k * .725, -.059, z, .362, .062, .237, 0x504b4b);
  }
  for (const x of [-.725, .725]) {
    rail.box(x, -.052, 45, .133, .104, 146, 0x624838);
    rails.box(x, -.008, 45, .088, .058, 146, 0xe3e8ec);
  }
  for (let z = 16; z < 121; z += 26) {
    mast(rail, -2.48, z, -1);
    rail.rod([0, 6.37, z], [0, 5.98, z + 13], .014, navyWire);
    rail.rod([0, 5.98, z + 13], [0, 6.37, z + 26], .014, navyWire);
  }
  for (let i = -4; i < 28; i++) {
    rail.rod([0, 6.14, i * 4], [0, 5.55, i * 4], .013, navyWire);
  }
  rail.box(0, 5.557, 39, .039, .029, 150, navyWire);
  rail.box(0, 6.147, .01, .026, .026, 32, navyWire);
  rail.finish();
  bed.finish();
  rails.finish();
  return root;
}
const navyWire = 0x324252;
