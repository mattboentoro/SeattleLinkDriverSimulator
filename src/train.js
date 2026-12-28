import * as T from 'three';
import { PI, Parts, ease, group, keep, lit, panel, pitch, point, print, random, texture, unlit, yaw } from './gfx.js';

const HALF = 12.6, CAR = 25.85, COUPLER = .68;
export const LENGTH = CAR * 2 + COUPLER;
export const DOORS = [3.55, 10.44, CAR - 10.44, CAR - 3.55,
  CAR + COUPLER + 3.55, CAR + COUPLER + 10.44, LENGTH - 10.44, LENGTH - 3.55];
const enamel = 0xf6f8f5, silver = 0xbac9cf, navy = 0x152938, rubber = 0x131b24;
const blue = 0x0865ac, teal = 0x10b8b1, gold = 0xffc03b;

function gradient(ctx, x1, y1, x2, y2, stops) {
  const grad = ctx.createLinearGradient(x1, y1, x2, y2);
  stops.forEach(([at, c]) => grad.addColorStop(at, c));
  return grad;
}

function rounded(ctx, x, y, w, h, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function led(ctx, route, x, y, w, h) {
  rounded(ctx, x, y, w, h, h * .12, '#071219');
  rounded(ctx, x + 9, y + 8, h - 16, h - 16, h / 2, route.color);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.font = `900 ${h * .66}px Arial`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(route.line, x + h / 2, y + .54 * h);
  ctx.fillStyle = '#ffbc49';
  ctx.shadowColor = '#ff8b23';
  ctx.shadowBlur = 6;
  ctx.font = `700 ${h * .61}px monospace`;
  ctx.fillText(route.sign.toUpperCase(), x + w * .5 + h * .48, y + h * .54, w - h - 32);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#07121966';
  for (let i = 0; i < h; i += 7) ctx.fillRect(x + h, y + i, w - h, 1.6);
  for (let i = h; i < w; i += 7) ctx.fillRect(x + i, y + 4, 1.5, h - 8);
}

function frontArt(route) {
  return texture(1024, 1280, (c, w, h) => {
    c.fillStyle = gradient(c, 0, 0, w, 0, [
      [0, '#c0d2dd'], [.15, '#fdfcf4'], [.62, '#edf4f7'], [.88, '#ccdbe2'], [1, '#91a9bc']]);
    c.fillRect(0, 0, w, h);
    const stripe = (y, depth, color) => {
      c.beginPath();
      c.moveTo(0, y);
      c.bezierCurveTo(200, y + 35, 700, y + 35, w, y);
      c.lineTo(w, y + depth);
      c.bezierCurveTo(700, y + depth + 35, 200, y + depth + 35, 0, y + depth);
      c.fillStyle = color;
      c.fill();
    };
    stripe(1060, 198, '#095899');
    stripe(1040, 62, '#04adae');
    stripe(1031, 12, '#a6d749');
    const shield = new Path2D('M 55 247 Q 54 72 200 64 L 824 64 Q 970 72 969 247 L 938 773 Q 934 860 854 869 Q 512 890 170 869 Q 90 860 86 773 Z');
    c.fillStyle = '#0c1923';
    c.fill(shield);
    c.strokeStyle = '#7891a1';
    c.lineWidth = 6;
    c.stroke(shield);
    c.save();
    const windowShape = new Path2D('M 89 287 Q 88 251 125 251 L 899 251 Q 936 251 935 287 L 904 760 Q 900 828 835 832 Q 512 850 189 832 Q 124 828 120 760 Z');
    c.clip(windowShape);
    c.fillStyle = gradient(c, 0, 240, 100, 855, [
      [0, '#163044'], [.46, '#36566a'], [.67, '#416881'], [.68, '#27435a'], [1, '#15293a']]);
    c.fillRect(0, 230, w, 650);
    const rng = random(77);
    for (let i = 0; i < w; i += 45) {
      c.fillStyle = '#142c4299';
      c.fillRect(i, 605 - rng() ** 2 * 167, 48, 330);
    }
    c.fillStyle = '#06192970';
    c.fillRect(90, 719, 860, 182);
    c.fillRect(199, 552, 164, 167);
    c.fillRect(651, 540, 150, 179);
    c.fillStyle = '#b9e9ff15';
    c.fill(new Path2D('M 128 840 L 425 250 L 638 250 L 361 850 Z M 420 850 L 700 250 L 740 250 L 472 850 Z'));
    c.strokeStyle = '#aff0ff3b';
    c.lineWidth = 3;
    c.stroke(new Path2D('M 0 310 Q 512 430 1024 325 M 0 334 Q 512 453 1024 350'));
    c.restore();
    led(c, route, 148, 98, 728, 142);
    c.strokeStyle = '#0a1620';
    c.lineWidth = 12;
    c.lineCap = 'round';
    c.stroke(new Path2D('M 488 850 L 647 524 L 707 354 M 515 857 L 655 535 M 553 768 L 732 304'));
    c.strokeStyle = '#7693a4';
    c.lineWidth = 2;
    c.stroke(new Path2D('M 488 850 L 647 524 L 707 354'));
    c.fillStyle = '#203f54';
    c.font = 'bold 48px Arial';
    c.fillText(route.line === 1 ? '214' : '238', 512, 981);
    for (const x of [64, 718]) {
      rounded(c, x, 906, 242, 121, 53, '#829399');
      rounded(c, x + 6, 911, 230, 110, 49, '#132534');
      for (const offset of [60, 135]) {
        const xx = x + (x < 100 ? offset : 242 - offset);
        rounded(c, xx - 34, 928, 68, 68, 34, '#a6b9c4');
        rounded(c, xx - 27, 935, 54, 54, 27, '#fffdde');
      }
      rounded(c, x + (x < 100 ? 178 : 28), 939, 36, 47, 20, '#ffc247');
    }
    rounded(c, 339, 1147, 346, 150, 28, '#0d2133');
    rounded(c, 442, 12, 140, 32, 14, '#fff6d3');
  });
}

// The windscreen is recessed and the lower shell bows out around the coupler.
function nose(parent, route) {
  const geo = new T.PlaneGeometry(1, 1, 46, 40);
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const col = i % 47;
    const u = Math.max(-1, Math.min(1, (23 - col) / 22)), v = uv.getY(i);
    uv.setX(i, (1 - u) / 2);
    if (col === 0 || col === 46) {
      pos.setXYZ(i, u * 1.364, .19 + v * 3.33, .83);
      continue;
    }
    const cap = Math.max(0, (v - .87) / .13, (.12 - v) / .12);
    const half = 1.365 - .16 * cap * cap - .045 * v;
    const z = -.17 + .44 * Math.max(0, v - .23) + .45 * Math.abs(u) ** 4 + .17 * cap * cap;
    pos.setXYZ(i, u * half, .19 + v * 3.33, z);
  }
  geo.computeVertexNormals();
  const shell = new T.Mesh(geo, new T.MeshBasicMaterial({ map: frontArt(route) }));
  shell.castShadow = true;
  parent.add(shell);
}

const wave = keep(new T.MeshLambertMaterial({ map: keep(texture(1600, 200, (c, w, h) => {
  c.fillStyle = '#f7fafc';
  c.fillRect(0, 0, w, h);
  for (const [dy, fill] of [[0, '#93cf45'], [11, '#00aead'], [50, '#0476bc'], [82, '#12467c']]) {
    c.beginPath();
    c.moveTo(0, 91 + dy);
    c.bezierCurveTo(460, 110 + dy, 470, -42 + dy, 950, 50 + dy);
    c.bezierCurveTo(1300, 116 + dy, 1230, 156 + dy, 1600, 82 + dy);
    c.lineTo(w, h);
    c.lineTo(0, h);
    c.fillStyle = fill;
    c.fill();
  }
})) }));

const reflection = keep(new T.MeshBasicMaterial({
  transparent: true, depthWrite: false, opacity: .66,
  map: keep(texture(512, 256, (c, w, h) => {
    c.fillStyle = gradient(c, 0, 0, 0, h, [[0, '#0e253a'], [.58, '#45748a'], [.6, '#244864'], [1, '#101e34']]);
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#c7f6ff24';
    c.fill(new Path2D('M 0 256 L 173 0 H 280 L 105 256 Z M 134 256 L 312 0 H 346 L 171 256 Z'));
  }))
}));

function cab(parent, b, lights) {
  const shell = group(parent);
  shell.name = 'cab';
  const deck = new Parts(shell);
  b.box(0, 1.62, 2.33, 2.64, 2.22, .09, 0xd0dcde);
  b.box(0, 1.67, 2.39, .84, 2.15, .045, 0x516474);
  b.box(0, 1.97, 2.422, .66, .93, .025, 0x132a39);
  b.box(.31, 1.33, 2.455, .045, .22, .065, silver);
  deck.box(0, .97, .71, 2.61, .85, 1.17, 0x233240);
  deck.box(0, 1.35, .69, 2.56, .15, 1.16, 0x36475b);
  deck.box(0, 1.43, .94, 2.5, .07, .75, 0x1b2a37, .23);
  deck.box(0, 1.51, .42, 2.56, .105, .19, 0x101a26);
  deck.box(0, 1.52, .66, .71, .21, .32, 0x101d2b, -.16);
  deck.box(0, 1.533, .83, .63, .155, .022, 0x153e48, -.16);
  deck.box(0, 2.91, .38, 2.6, .34, .47, 0x253747);
  deck.box(0, 2.745, .49, 2.58, .04, .22, 0x0a1820);
  for (const side of [-1, 1]) {
    deck.beam([1.18 * side, 1.29, .18], [1.12 * side, 3.02, .52], .15, .14, 0x202d37);
    deck.box(.77 * side, 1.47, .91, .67, .04, .52, 0x495b6b, .27);
    for (let i = 0; i < 5; i++) {
      deck.box(side * (.52 + i * .12), 1.5, .89, .085, .06, .105,
        [0x2fc49e, 0xe0e3e4, 0x233144, 0xffab25, 0xce3a32][i], .27);
    }
  }
  for (let i = 0; i < 15; i++) lights.box((i - 7) * .035, 1.542, .85, .018, .05, .01,
    i < 8 ? 0x1ef3c2 : 0x43717d);
  deck.rod([-.44, 1.28, .18], [.83, 1.61, .23], .014, rubber);
  deck.rod([.1, 1.44, .22], [1.05, 1.68, .25], .018, rubber);
  deck.finish();
}

function equipment(b) {
  b.box(0, 3.57, 6.7, 2.26, .14, 10.47, 0x7f949e);
  for (const z of [2.65, 7.9]) {
    b.box(0, 3.78, z, 2.13, .39, 2.35, silver);
    for (let i = 0; i < 14; i++) b.box(0, 3.989, z + i * .126 - .81, 1.73, .022, .07, 0x627787);
    for (const side of [-1, 1]) b.box(side * 1.07, 3.77, z, .025, .18, 1.95, navy);
  }
  b.box(0, 3.74, 11.05, 1.58, .23, 2.44, navy);
  for (const side of [-1, 1]) {
    b.cyl(.56 * side, 3.93, 11.54, .125, .28, 0x904e32);
    b.rod([.56 * side, 4.05, 11.54], [.25 * side, 4.83, 9.89], .048, 0x31414e);
    b.rod([.25 * side, 4.83, 9.89], [.35 * side, 5.47, 11.3], .036, 0x324451);
    b.rod([.31 * side, 4.12, 11.5], [.31 * side, 4.68, 10.14], .025, 0x672d23);
    b.rod([.92 * side, 5.53, 11.3], [1.1 * side, 5.31, 11.3], .027, rubber);
  }
  b.box(0, 5.5, 11.3, 1.85, .082, .17, rubber);
}

function buildHalf(route, display, sideDisplay) {
  const body = new T.Group();
  const b = new Parts(body, lit, true), lights = new Parts(body, unlit);
  const aisle = new Parts(body);
  nose(body, route);
  equipment(b);
  cab(body, b, lights);
  b.box(0, .36, 6.56, 2.68, .27, 12.09, 0x57616d);
  b.box(0, .51, 6.48, 2.68, .06, 12.22, 0x657584);
  b.box(0, .79, .83, 2.51, .94, .41, enamel);
  b.box(0, 3.15, 6.56, 2.66, .67, 12.07, enamel);
  b.box(0, 3.25, .786, 2.39, .38, .55, enamel);
  b.box(0, 2.83, 6.57, 2.56, .1, 12, 0xd3dadc);
  b.box(0, .28, -.03, .83, .28, .42, rubber);
  b.box(0, .31, -.3, .54, .23, .23, 0x52606b);
  b.box(0, .31, -.425, .33, .12, .02, rubber);
  b.box(0, 2.55, 2.51, 1.37, .34, .2, rubber);
  panel(body, display, 0, 2.55, 2.619, 1.3, .26);
  for (const sign of [-1, 1]) {
    const x = sign * 1.312, ry = sign * PI / 2;
    b.box(x, 3.37, 6.63, .102, .23, 11.94, enamel);
    b.box(x, 3.05, 6.55, .109, .415, 12.1, enamel);
    b.box(x, 2.786, 6.55, .115, .12, 12.09, navy);
    b.box(x, .29, 6.48, .113, .16, 12.22, 0x0d4176);
    b.box(x, 2.12, .8, .135, 1.74, .41, enamel);
    b.box(x * .95, 1.94, .675, .13, 2.46, .25, rubber, 0, -.45 * sign);
    for (const [a, end] of [[.39, 2.8], [4.3, 9.69], [11.19, HALF]]) {
      const z = (a + end) * .5, d = end - a;
      b.box(x, .83, z, .104, 1.05, d, enamel);
      b.box(x, 1.32, z, .11, .123, d, navy);
      panel(body, wave, sign * 1.369, .835, z, d, .99, ry);
      const panes = Math.ceil(d / 2.15);
      for (let i = 0; i < panes; i++) {
        const loc = a + (i + .5) * d / panes;
        b.box(x, 2.03, a + i * d / panes, .114, 1.48, .107, navy);
        panel(body, reflection, sign * 1.34, 2.045, loc, d / panes - .08, 1.38, ry);
      }
      b.box(x, 2.03, end - .04, .114, 1.48, .08, navy);
    }
    panel(body, sideDisplay, sign * 1.373, 3.056, 5.78, 2.44, .36, ry);
    b.box(sign * 1.48, 2.52, .77, .16, .31, .27, 0x183041);
    b.box(sign * 1.4, 2.68, .77, .29, .055, .1, silver);
    for (const z of [2.08, 11.18]) {
      b.box(0, .225, z, 1.94, .32, 1.91, rubber);
      for (const a of [-.55, .55]) {
        b.cyl(sign * .72, .25, z + a, .25, .165, rubber, 0, 0, PI / 2);
        b.cyl(sign * .82, .25, z + a, .15, .05, silver, 0, 0, PI / 2);
      }
    }
    for (const doorZ of [3.55, 10.44]) {
      for (const dir of [-1, 1]) {
        b.box(x, 1.59, doorZ + .757 * dir, .135, 2.39, .057, rubber);
        aisle.cyl(sign * .96, 1.65, doorZ + .84 * dir, .028, 2.23, gold);
        aisle.box(sign * .965, 1.14, doorZ + .855 * dir, .55, .94, .05, 0xcbd9df);
      }
      b.box(x, 2.81, doorZ, .135, .15, 1.54, navy);
      b.box(x, .51, doorZ, .15, .046, 1.44, gold);
      lights.box(sign * 1.386, 2.86, doorZ, .028, .043, .66, 0xffdc8b);
    }
    for (const dir of [-1, 1]) {
      const leaf = group(body);
      leaf.name = `leaf${sign}:${dir}`;
      const d = new Parts(leaf);
      for (const z0 of [3.55, 10.44]) {
        const z = z0 + .36 * dir;
        d.box(1.379 * sign, .925, z, .052, .776, .713, sign === 1 ? blue : 0x085f9d);
        d.box(1.379 * sign, 2.625, z, .052, .24, .713, blue);
        d.box(1.409 * sign, 1.02, z, .015, .089, .71, teal);
        d.box(1.409 * sign, 1.093, z, .015, .042, .71, 0x94d443);
        d.box(1.345 * sign, .94, z, .023, .784, .711, 0xb9d2de);
        for (const e of [-1, 1]) d.box(1.38 * sign, 1.91, z + .313 * e, .067, 1.27, .093, blue);
        d.box(1.381 * sign, 1.63, z - .34 * dir, .075, 2.21, .032, rubber);
        panel(leaf, reflection, 1.39 * sign, 1.9, z, .568, 1.25, ry);
        d.box(1.382 * sign, 1.72, z, .047, .042, .58, gold);
        d.box(1.354 * sign, 1.26, z, .15, .045, .64, silver);
        d.cyl(1.417 * sign, 1.215, z - .18 * dir, .055, .036, 0xe8ffd1, 0, 0, PI / 2);
      }
      d.finish();
    }
    for (let i = 0; i < 8; i++) {
      const z = 4.92 + i * .595;
      aisle.box(1.05 * sign, .717, z, .39, .34, .535, navy);
      aisle.box(.995 * sign, .963, z, .58, .16, .55, i < 2 ? 0x168f96 : 0x1d629f);
      aisle.box(1.235 * sign, 1.32, z, .109, .695, .554, i < 2 ? 0x1ba3a1 : 0x164c82);
      aisle.box(1.226 * sign, 1.66, z, .132, .058, .574, silver);
    }
    aisle.box(1.03 * sign, 2.615, 7.58, .47, .26, 9.83, 0xd4dadb);
    lights.box(.78 * sign, 2.63, 7.54, .132, .06, 9.89, 0xfff9dd);
    aisle.box(.57 * sign, 2.432, 7.54, .048, .045, 9.89, gold);
    for (let i = 0; i < 10; i++) {
      const z = 3.37 + .88 * i;
      aisle.box(.57 * sign, 2.337, z, .027, .204, .032, 0x435664);
      aisle.box(.57 * sign, 2.216, z, .04, .04, .163, gold);
    }
    for (const z of [4.28, 7.1, 9.78, 11.43]) {
      aisle.cyl(.57 * sign, 2.601, z, .021, .33, silver);
      if (z === 7.1) aisle.cyl(.57 * sign, 1.48, z, .025, 1.91, gold);
    }
  }
  b.finish();
  lights.finish();
  aisle.finish();
  return body;
}

function bellows(parent) {
  const b = new Parts(parent, lit, true);
  for (let i = -3; i <= 3; i++) {
    const c = i % 2 ? 0x34404a : 0x152734;
    for (const k of [-1, 1]) b.box(k * 1.12, 1.71, i * .103, .345, 2.85, .123, c);
    b.box(0, 3.1, i * .103, 2.48, .51, .123, c);
    b.box(0, .421, i * .103, 2.38, .22, .123, c);
  }
  b.finish();
}

export class Train {
  constructor(parent, route) {
    this.root = group(parent);
    this.route = route;
    const side = new T.MeshBasicMaterial({ map: texture(768, 112, c => led(c, route, 0, 0, 768, 112)) });
    this.display = print('WELCOME ABOARD', '#ffe3a3', '#0a1b26');
    const template = buildHalf(route, this.display, side);
    this.segments = [];
    this.joints = [];
    for (let unit = 0; unit < 2; unit++) {
      const base = unit * (CAR + COUPLER);
      const joint = group(this.root);
      bellows(joint);
      this.joints.push({ obj: joint, offset: base + CAR / 2 });
      for (const rear of [false, true]) {
        const pivot = group(this.root);
        const body = !unit && !rear ? template : template.clone();
        pivot.add(body);
        body.position.z = -HALF / 2;
        const dashboard = body.getObjectByName('cab');
        dashboard.visible = false;
        const leaves = [];
        for (const side of [-1, 1]) for (const dir of [-1, 1]) {
          leaves.push({ obj: body.getObjectByName(`leaf${side}:${dir}`), dir, side: rear ? -side : side });
        }
        if (!unit && !rear) {
          this.cab = body;
          this.dashboard = dashboard;
        }
        this.segments.push({ pivot, rear, leaves, offset: base + (rear ? CAR - HALF / 2 : HALF / 2) });
      }
    }
    this.move(0, 0, 1, true);
  }

  setDisplay(name) {
    if (this.displayName === name) return;
    this.displayName = name;
    const c = this.display.map.image.getContext('2d');
    c.fillStyle = '#0c1925';
    c.fillRect(0, 0, 640, 112);
    c.fillStyle = '#ffca64';
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    c.font = 'bold 63px monospace';
    c.fillText(name.toUpperCase(), 320, 58, 615);
    this.display.map.needsUpdate = true;
  }

  move(s, slide, platformSide, straight = false) {
    const position = (obj, offset, rear = false) => {
      const at = s - offset;
      const direction = rear ? PI : 0;
      if (straight) {
        obj.rotation.set(0, direction, 0);
        obj.position.set(0, 0, offset);
      } else {
        obj.position.set(...point(at));
        obj.rotation.set(pitch(at) * (rear ? -1 : 1), yaw(at) + direction, 0, 'YXZ');
      }
    };
    for (const { pivot, rear, leaves, offset } of this.segments) {
      position(pivot, offset, rear);
      for (const { obj, dir, side } of leaves) {
        obj.position.z = platformSide === side ? dir * .734 * ease(slide) : 0;
      }
    }
    for (const { obj, offset } of this.joints) position(obj, offset);
  }
}
