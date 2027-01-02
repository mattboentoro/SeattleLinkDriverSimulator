import * as T from 'three';
import { CONTACT_HEIGHT, PI, Parts, ease, group, keep, ledText, lit, panel, pitch, point, print, random, texture, unlit, yaw } from './gfx.js';
import { reflective } from './daylight.js';
import { PassengerInfo, passengerCabin, shufflePosters } from './interior.js';
import { HALF, cabPanels, cabSideWindow, cabWall, doorCenters, opposingTrack, sidePanel, windowBays } from './carbody.js';
import { makeRoute } from './routes.js';
import { cabDetail } from './cab-detail.js';

const CAR = 25.85, COUPLER = .68;
const carDoors = [...doorCenters, ...doorCenters.map(z => CAR - z).reverse()];
export const LENGTH = CAR * 2 + COUPLER;
export const DOORS = [...carDoors, ...carDoors.map(z => CAR + COUPLER + z)];
const enamel = 0xf6f8f5, silver = 0xbac9cf, navy = 0x152938, rubber = 0x131b24;
const skirt = 0x132c51, gold = 0xffc03b;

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
  ledText(ctx, route.sign, x + h, y, w - h, h);
}

function frontArt(route, marks) {
  return texture(1024, 1280, (c, w, h) => {
    c.fillStyle = gradient(c, 0, 0, w, 0, [
      [0, '#bec4ca'], [.12, '#f4f3ed'], [.52, '#fffefa'], [.88, '#e7e7e4'], [1, '#9aa5ae']]);
    c.fillRect(0, 0, w, h);
    // Dark fiberglass brow wraps over the top of the front window.
    c.fillStyle = gradient(c, 145, 0, 217, 235, [
      [0, '#5a6b8b'], [.18, '#465b7f'], [.75, '#233957'], [1, '#14263b']]);
    c.fill(new Path2D('M 0 0 H1024 L 947 237 Q 919 182 870 170 L 157 170 Q 110 182 77 237 Z'));
    c.lineWidth = 4;
    c.strokeStyle = '#8290a1';
    c.stroke(new Path2D('M 18 0 L 87 211 M 1006 0 L 937 211'));
    const shield = new Path2D('M 69 222 Q 69 148 153 143 Q 512 130 871 143 Q 955 148 955 222 L 941 817 Q 938 871 876 879 Q 512 930 148 879 Q 86 871 83 817 Z');
    c.fillStyle = '#101721';
    c.fill(shield);
    c.strokeStyle = '#526174';
    c.lineWidth = 7;
    c.stroke(shield);
    c.save();
    const windowShape = new Path2D('M 101 258 H 923 L 911 798 Q 911 856 861 861 Q 512 903 163 861 Q 113 856 113 798 Z');
    c.clip(windowShape);
    c.fillStyle = gradient(c, 0, 264, 25, 839, [
      [0, '#0d2739'], [.16, '#1e4550'], [.26, '#366070'], [.27, '#1b2931'],
      [.54, '#2c3d46'], [.75, '#283747'], [.76, '#152235'], [1, '#0b1520']]);
    c.fillRect(0, 256, w, 646);
    const rng = random(117);
    for (let i = 0; i < w; i += 45) {
      c.fillStyle = '#25384a67';
      c.fillRect(i, 686 - rng() ** 2 * 117, 46, 330);
    }
    c.fillStyle = '#101b2799';
    c.fillRect(90, 736, 860, 167);
    c.fillRect(507, 377, 7, 366);
    c.fillRect(168, 695, 258, 47);
    c.fillRect(658, 637, 106, 115);
    c.fillStyle = '#e3f7ff08';
    c.fill(new Path2D('M 111 830 L 341 250 L 496 250 L 249 858 Z M 359 852 L 595 250 L 642 250 L 405 866 Z'));
    c.restore();
    led(c, route, 111, 162, 802, 89);
    c.strokeStyle = '#111923';
    c.lineWidth = 11;
    c.lineCap = 'round';
    c.stroke(new Path2D('M 562 830 L 424 720 L 198 718 M 569 819 L 434 706 M 152 708 L 480 708 M 400 656 L 425 767'));
    c.strokeStyle = '#445462';
    c.lineWidth = 4;
    c.stroke(new Path2D('M 558 820 L 431 712 L 190 711'));
    rounded(c, 456, 823, 112, 40, 8, '#0d1621');
    c.fillStyle = gradient(c, 0, 1000, 0, h, [[0, '#243d68'], [.3, '#183463'], [1, '#08172c']]);
    c.fillRect(0, 1014, w, 266);
    for (const y of [1023, 1046, 1069, 1092]) {
      c.fillStyle = '#111b32';
      c.fillRect(0, y, w, 5);
      c.fillStyle = '#576684';
      c.fillRect(0, y + 5, w, 3);
    }
    for (const flip of [false, true]) {
      c.save();
      if (flip) { c.translate(w, 0); c.scale(-1, 1); }
      c.fillStyle = '#00a2aa';
      c.fill(new Path2D('M 0 878 L 166 929 L 270 1014 H0Z'));
      c.fillStyle = '#066479';
      c.fill(new Path2D('M0 933 L143 972 L200 1014 H0Z'));
      c.fillStyle = '#172332';
      c.fill(new Path2D('M 61 1019 V911 Q 66 897 88 903 L 296 935 Q 342 944 354 1019 Z'));
      rounded(c, 86, 939, 60, 23, 5, '#ffbb38');
      rounded(c, 86, 973, 60, 28, 5, '#c42d2d');
      rounded(c, 177, 950, 126, 52, 12, '#89959e');
      rounded(c, 181, 954, 118, 44, 10, '#fff3cd');
      c.fillStyle = '#ccbd95';
      for (let x = 193; x < 295; x += 21) c.fillRect(x, 955, 2, 42);
      c.restore();
    }
    c.drawImage(marks.nose, 443, 914, 138, 91);
    for (const x of [429,541]) rounded(c, x, 1218, 54, 24, 5, '#080e19');
  });
}

// The curved forehead runs back into a raised roof fairing. Keep the
// dashboard behind this one-sided shell so the operator can see through it.
function nose(parent, route, marks) {
  const { front, brow, lamp } = cabPanels();
  const shell = new T.Mesh(front, reflective(new T.MeshPhongMaterial({
    map: frontArt(route,marks), shininess: 46, specular: 0x3d4752
  }), .38, true));
  shell.name = 'Link cab shell';
  shell.castShadow = shell.receiveShadow = true;
  parent.add(shell);
  const fairing = new T.Mesh(brow, new T.MeshPhongMaterial({ color: 0x3d5273, side: T.DoubleSide }));
  fairing.castShadow = fairing.receiveShadow = true;
  parent.add(fairing);
  const rim = new Parts(parent), headlight = new Parts(parent, unlit);
  const [,lampY,lampZ] = lamp;
  const lens = (batch, depth, radius, length, color) =>
    batch.cyl(0,lampY+.46*depth,lampZ-depth,radius,length,color,-1.09);
  lens(rim,.01,.14,.122,0x112031);
  lens(rim,.072,.119,.019,0xb9bec0);
  lens(rim,.083,.105,.015,0x4d514e);
  lens(headlight,.091,.081,.011,0xffe8ac);
  lens(headlight,.1,.062,.008,0xfffff3);
  for (const y of [.725,.789,.853]) rim.box(0,y,-.229,1.41,.022,.026,0x101e38);
  for (const k of [-1,1]) {
    rim.box(k*1.308,.605,.197,.096,.051,.26,skirt);
    headlight.box(k*.712,1.04,-.213,.185,.064,.018,0xfffada,0,-k*.16);
  }
  rim.finish();
  headlight.finish();
}

const reflection = keep(reflective(new T.MeshPhongMaterial({
  transparent: true, depthWrite: false, opacity: .79, shininess: 99, specular: 0x7e9daf,
  map: keep(texture(512, 256, (c, w, h) => {
    c.fillStyle = gradient(c, 0, 0, 0, h, [[0, '#09141f'], [.58, '#294458'], [.6, '#1c3044'], [1, '#0d1721']]);
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#c7f6ff11';
    c.fill(new Path2D('M 0 256 L 173 0 H 280 L 105 256 Z M 134 256 L 312 0 H 346 L 171 256 Z'));
  }))
}), .38));

// One continuous paint job per side, sampled by both fixed panels and
// sliding leaves. Coordinates here are meters along and down from the roof.
function sideFinish(sign, marks) {
  const map = texture(2520, 659, (c, w, h) => {
    c.scale(w/HALF, h/3.295);
    if (sign > 0) { c.translate(HALF,0); c.scale(-1,1); }
    c.fillStyle = gradient(c, 0, 0, 0, 3.3, [
      [0,'#b4c1ce'], [.05,'#f3f6f8'], [.23,'#fdfdfa'], [.7,'#eff1f1'], [1,'#aeb6c5']]);
    c.fillRect(0,0,HALF,3.3);
    for (const [offset, color] of [[0,'#00a6b0'],[.144,'#006478'],[.288,'#102d53']]) {
      c.beginPath();
      c.moveTo(0,2.325+offset);
      for (let i = 0; i < 6; i++) {
        const a = i*2.24;
        c.bezierCurveTo(a+.39,2.325+offset,a+.59,2.138+offset,a+.93,2.138+offset);
        c.bezierCurveTo(a+1.23,2.138+offset,a+1.41,2.427+offset,a+1.68,2.427+offset);
        c.bezierCurveTo(a+1.93,2.427+offset,a+2.03,2.325+offset,a+2.24,2.325+offset);
      }
      c.lineTo(HALF+.9,3.3); c.lineTo(0,3.3); c.closePath();
      c.fillStyle = color;
      c.fill();
    }
    c.fillStyle = gradient(c,0,2.5,0,3.3,[[0,'#19396b00'],[.48,'#4171ac27'],[1,'#040c22bf']]);
    c.fillRect(0,2.5,HALF,.8);
    c.fillStyle = '#344352';
    c.fillRect(1.12,.251,HALF,.012);
    c.fillStyle = '#233950';
    c.fillRect(.23,2.73,HALF,.017);
    c.fillStyle = '#080f20';
    c.fillRect(.23,3.232,HALF,.064);
    for (const z of [1.86, ...windowBays.flatMap(bay => bay.posts)]) {
      c.fillStyle = '#3e536e82';
      c.fillRect(z,2.033,.009,1.21);
      c.fillStyle = '#c1d5e292';
      for (const y of [2.8,3.16]) c.fillRect(z+.051,y,.044,.017);
    }
    const logo = (z, y, art, length) => {
      c.save();
      c.translate(z,y);
      if (sign > 0) c.scale(-1,1);
      c.drawImage(art, -length/2, 0, length, length * art.naturalHeight / art.naturalWidth);
      c.restore();
    };
    logo(2.326,.393,marks.link,1.087);
    logo(8.151,.351,marks.agency,2.169);
    c.save();
    c.translate(1.406,.767);
    c.scale(sign > 0 ? -.0087 : .0087,.01);
    c.fillStyle = '#283a5d';
    c.textAlign = 'center';
    c.font = 'bold 18px Arial';
    c.fillText('119B',0,0);
    c.restore();
    const window = (x,y,w,h,r) => {
      rounded(c,x,y,w,h,r,'#79868a');
      rounded(c,x+.013,y+.013,w-.026,h-.026,r-.012,'#0c141b');
      c.globalCompositeOperation = 'destination-out';
      rounded(c,x+.058,y+.061,w-.116,h-.122,r-.042,'#000');
      c.globalCompositeOperation = 'source-over';
    };
    for (const [border, color] of [[.055,'#79868a'],[.044,'#0c141b'],[0,'#000']]) {
      c.beginPath();
      for (const p of cabSideWindow(border).getPoints(10)) c.lineTo(p.x,3.485-p.y);
      c.fillStyle = color;
      if (!border) c.globalCompositeOperation = 'destination-out';
      c.fill();
    }
    c.globalCompositeOperation = 'source-over';
    for (const { posts, sill } of windowBays) {
      for (let i = 1; i < posts.length; i++)
        window(posts[i-1]+.066,.779,posts[i]-posts[i-1]-.132,2.706-sill,.095);
    }
    for (const z of doorCenters) {
      for (const k of [-1,1]) {
        window(z+.36*k-.243,.955,.486,1.127,.094);
        c.fillStyle = '#2b3c45';
        c.fillRect(z+.75*k,.736,.017,2.42);
      }
      c.fillStyle = '#a6adb3';
      c.fillRect(z-.765,.697,1.53,.044);
      c.fillStyle = '#344852';
      c.fillRect(z-.765,.741,1.53,.012);
    }
  });
  return reflective(new T.MeshPhongMaterial({
    map, alphaTest: .5, specular: 0x414751, shininess: 43
  }), .074);
}

function skin(parent, material, sign, dir = 0) {
  const shell = new T.Mesh(sidePanel(sign,dir),material);
  shell.castShadow = shell.receiveShadow = true;
  parent.add(shell);
}

const hinge = 4.05, shoeZ = 11.3, reach = CONTACT_HEIGHT - hinge;

function equipment(b) {
  b.box(0, 3.554, 7.3, 2.28, .13, 10.48, 0x828e9c);
  for (const z of [3.31, 7.9]) {
    b.box(0, 3.694, z, 2.08, .192, 2.35, silver);
    for (let i = 0; i < 20; i++) b.box(0, 3.793, z + i * .093 - .89, 1.73, .014, .063, 0x4c606c);
    for (const side of [-1, 1]) b.box(side * 1.043, 3.682, z, .025, .11, 1.95, navy);
  }
  for (const k of [-1,1]) {
    b.box(1.234*k,3.56,6.965,.263,.164,11.26,enamel);
    b.box(1.188*k,3.665,7.19,.298,.141,10.82,enamel,0,0,-k*.42);
    b.box(1.024*k,3.711,7.32,.098,.128,10.53,0xd1d8de);
    for (const z of [3.53,6.54,9.56,12.48]) b.box(1.23*k,3.586,z,.264,.169,.012,silver);
  }
  b.box(0, 3.74, 11.05, 1.58, .23, 2.44, navy);
  const arm = group(b.parent);
  arm.name = 'Pantograph';
  arm.position.set(0, hinge, shoeZ);
  const collector = new Parts(arm, lit, true);
  for (const side of [-1, 1]) {
    b.cyl(.56 * side, 3.93, 11.54, .125, .28, 0x904e32);
    const knee = [.25 * side, .78, -1.41];
    collector.rod([.56 * side, 0, .24], knee, .052, 0x31414e);
    collector.rod(knee, [.35 * side, reach - .09, 0], .044, 0x324451);
    collector.rod([.31 * side, 0, .24], knee, .025, 0x672d23);
    collector.rod([.92 * side, reach - .04, 0], [1.1 * side, reach - .24, 0], .032, rubber);
  }
  b.cyl(0, hinge, 11.54, .065, 1.22, navy, 0, 0, PI / 2);
  collector.cyl(0, .78, -1.41, .082, .65, silver, 0, 0, PI / 2);
  collector.box(0, reach - .092, 0, 1.73, .061, .19, silver);
  collector.box(0, reach - .032, 0, 1.87, .064, .16, rubber);
  collector.finish();
}

function buildHalf(route, info, marks) {
  const sideDisplay = new T.MeshBasicMaterial({ map: texture(768, 112, c => led(c, route, 0, 0, 768, 112)) });
  const push = print('PUSH BUTTON', '#18212a', '#fff6d9', 256, 82);
  const body = new T.Group();
  const b = new Parts(body, lit, true), lights = new Parts(body, unlit);
  nose(body, route, marks);
  equipment(b);
  b.box(0, 1.62, cabWall-.045, 2.64, 2.22, .09, 0xd0dcde);
  passengerCabin(body, info);
  b.box(0, .36, 6.56, 2.68, .27, 12.09, 0x57616d);
  b.box(0, .51, 6.48, 2.68, .06, 12.22, 0x657584);
  b.box(0, .79, .45, 2.51, .94, .41, enamel);
  b.box(0, 3.15, 6.89, 2.65, .67, 11.42, enamel);
  b.box(0, 3.25, 1.053, 2.3, .38, .27, enamel);
  // End the ceiling at the sloping windshield header, not over the glass.
  b.box(0, 2.83, 6.77, 2.56, .1, 11.6, 0xd3dadc);
  b.box(0, .24, .215, 1.92, .199, .57, rubber);
  b.box(0, .285, -.115, .43, .155, .195, 0x1d2631);
  for (const sign of [-1, 1]) {
    const x = sign * 1.312, ry = sign * PI / 2;
    const paint = sideFinish(sign,marks);
    skin(body,paint,sign);
    b.box(x, 3.044, 6.872, .095, .755, 11.45, enamel);
    b.box(x, .294, 6.49, .095, .205, 12.22, skirt);
    b.box(x, 2.017, 1.889, .096, 1.66, .154, enamel);
    b.beam([x,1.55,.524],[x,2.66,1.001],.09,.067,enamel);
    const cabMid = (cabWall+.61)/2;
    b.box(x, .967, cabMid, .096, 1.104, cabWall-.61, enamel);
    // Cut the glazing to the same outline: a rectangular pane sticks
    // through the raked nose above the leading edge of the window.
    const glass = new T.ShapeGeometry(cabSideWindow(.027));
    const uv = glass.attributes.uv;
    for (let i=0; i<uv.count; i++)
      uv.setXY(i,.5-sign*(uv.getX(i)-1.2)/1.2,(uv.getY(i)-1.55)/1.1);
    const pane = new T.Mesh(glass.rotateY(-PI/2),reflection);
    pane.position.x = sign*1.348;
    pane.scale.x = -sign;
    body.add(pane);
    for (const { start, end, posts, sill } of windowBays) {
      const z = (start+end)/2, length = end-start;
      b.box(x, (sill+.415)/2, z, .096, sill-.415, length, enamel);
      panel(body, reflection, sign*1.348, (sill+2.77)/2, z, length, 2.77-sill, ry);
      for (const post of posts) b.box(x, (sill+2.82)/2, post, .091, 2.82-sill, .116, enamel);
    }
    for (const doorZ of doorCenters) {
      b.box(x,3.113,doorZ,.095,.739,1.504,enamel);
      b.box(x,.366,doorZ,.095,.345,1.504,skirt);
      b.box(sign*1.38,.476,doorZ,.037,.045,1.377,silver);
    }
    panel(body, sideDisplay, sign * 1.371, 2.978, windowBays[0].end-1.14, 2.10, .282, ry);
    b.box(sign*1.414,2.459,1.927,.091,.173,.155,enamel);
    b.box(sign*1.434,2.438,1.918,.067,.081,.163,rubber);
    for (const y of [.996,1.158]) b.cyl(sign*1.373,y,.816,.055,.029,y>1 ? gold : silver,0,0,PI/2);
    for (const z of [2.08, 11.18]) {
      if (sign > 0) b.box(0, .225, z, 1.94, .32, 1.91, rubber);
      for (const a of [-.55, .55]) {
        b.cyl(sign * .72, .25, z + a, .25, .165, rubber, 0, 0, PI / 2);
        b.cyl(sign * .82, .25, z + a, .15, .05, silver, 0, 0, PI / 2);
      }
    }
    for (const doorZ of doorCenters) {
      for (const dir of [-1, 1]) {
        b.box(x, 1.59, doorZ + .757 * dir, .135, 2.39, .057, rubber);
      }
      b.box(x, 2.78, doorZ, .129, .056, 1.54, 0x6c797e);
      b.box(x, .51, doorZ, .15, .046, 1.44, gold);
      lights.box(sign * 1.386, 2.823, doorZ, .028, .037, .39, 0xffdc8b);
    }
    for (const dir of [-1, 1]) {
      const leaf = group(body);
      leaf.name = `leaf${sign}:${dir}`;
      const d = new Parts(leaf, lit, true), blue = 0x3065af;
      const strip = new Parts(group(leaf),info.indicators[sign]);
      strip.parent.name = `door-indicators:${sign}`;
      skin(leaf,paint,sign,dir);
      for (const z0 of doorCenters) {
        const z = z0 + .36 * dir;
        d.box(1.378*sign,.978,z,.052,.876,.713,blue);
        d.box(1.378*sign,2.613,z,.052,.252,.713,blue);
        for (const e of [-1,1]) {
          d.box(1.38*sign,1.965,z+.295*e,.045,1.12,.116,blue);
          d.box(1.348*sign,1.965,z+.229*e,.019,1.126,.035,rubber);
          d.box(1.348*sign,1.965+.548*e,z,.019,.031,.427,rubber);
        }
        strip.box(1.334*sign,1.965,z+.234*dir,.013,1.088,.017,0xffffff);
        d.box(1.381 * sign, 1.63, z - .34 * dir, .075, 2.21, .032, rubber);
        panel(leaf, reflection, 1.395*sign, 1.965, z, .47, 1.097, ry);
        d.box(1.364*sign,.586,z,.121,.048,.692,silver);
        d.cyl(1.421*sign,1.195,z-.18*dir,.045,.028,0xc6e5de,0,0,PI/2);
        const button = z-.218*dir, active = dir === -sign;
        d.cyl(1.334*sign,1.288,button,.06,.039,silver,0,0,PI/2);
        d.cyl(1.311*sign,1.288,button,.043,.017,active ? 0xfa4827 : rubber,0,0,PI/2);
        if (active) panel(leaf,push,1.35*sign,1.187,button,.133,.044,-ry);
      }
      d.finish();
      strip.finish();
    }
  }
  b.finish();
  lights.finish();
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

function runningPosition(obj, s, offset, rear) {
  const at = s - offset;
  obj.position.set(...point(at));
  obj.rotation.set(pitch(at) * (rear ? -1 : 1), yaw(at) + (rear ? PI : 0), 0, 'YXZ');
}

const probe = new T.Object3D(), inverse = new T.Quaternion();
function followWire(arm, pivot, position, s, offset, rear) {
  // Project the wire into this half-car's frame. Pitch moves the shoe
  // along the track, so resample at the corrected distance. On a bend
  // the wire slides across the carbon strip, not the whole roof mount.
  inverse.copy(pivot.quaternion).invert();
  const z = shoeZ - HALF / 2;
  let distance = z;
  for (let i = 0; i < 2; i++) {
    position(probe, s, offset + (rear ? -distance : distance), rear);
    probe.position.y += CONTACT_HEIGHT;
    probe.position.sub(pivot.position).applyQuaternion(inverse);
    distance += z - probe.position.z;
  }
  arm.scale.y = (probe.position.y - hinge) / reach;
}

export class Train {
  constructor(parent, route, marks, source) {
    this.root = group(parent);
    this.route = route;
    this.info = source?.info ?? new PassengerInfo(route);
    const template = source ? source.cab.clone() : buildHalf(route, this.info, marks);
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
        const leaves = [];
        for (const side of [-1, 1]) {
          const physical = rear ? -side : side;
          for (const indicators of body.getObjectsByProperty('name', `door-indicators:${side}`)) {
            for (const lamp of indicators.children) lamp.material = this.info.indicators[physical];
          }
          body.getObjectByName(`Route LCD:${side}`).material = this.info.lcd[physical];
          for (const dir of [-1, 1]) {
            leaves.push({ obj: body.getObjectByName(`leaf${side}:${dir}`), dir, side: physical });
          }
        }
        if (!unit && !rear) this.cab = body;
        const cabin = body.getObjectByName('Passenger cabin');
        const arm = body.getObjectByName('Pantograph');
        this.segments.push({ pivot, rear, leaves, cabin, arm, offset: base + (rear ? CAR - HALF / 2 : HALF / 2) });
      }
    }
    shufflePosters(this.root);
    this.straighten();
  }

  showCab(drive) {
    // Build the operator's controls after cloning the car halves. Neither
    // the rear cabs nor the opposing trains need the live instruments.
    if (drive && !this.dashboard) {
      this.dashboard = group(this.cab);
      this.dashboard.name = 'cab';
      this.updateCab = cabDetail(this.dashboard);
    }
    if (this.dashboard) this.dashboard.visible = !!drive;
    if (drive) this.updateCab(drive);
  }

  straighten() {
    this.move(0, 0, 1, (obj, s, offset, rear) => {
      obj.rotation.set(0, rear ? PI : 0, 0);
      obj.position.set(0, 0, offset);
    });
  }

  move(s, slide, platformSide, position = runningPosition) {
    for (const { pivot, rear, leaves, offset, arm } of this.segments) {
      position(pivot, s, offset, rear);
      followWire(arm, pivot, position, s, offset, rear);
      for (const { obj, dir, side } of leaves) {
        obj.position.z = platformSide === side ? dir * .734 * ease(slide) : 0;
      }
    }
    for (const { obj, offset } of this.joints) position(obj, s, offset, false);
  }
}

export function opposingTraffic(parent, route, marks) {
  const service = makeRoute(route.line, !route.reverse);
  const position = opposingTrack(route), pool = [];
  return (d, start, end) => {
    let count = 0;
    for (const { s, side, slide } of d.opposingTrains) {
      if (s < start || s + LENGTH > end) continue;
      // Pool only trains on the streamed track and share their livery and signs.
      const train = pool[count] ??= new Train(parent, service, marks, pool[0]);
      count++;
      train.root.visible = true;
      train.move(s, slide, side, position);
      for (const { cabin } of train.segments) cabin.visible = Math.abs(s - d.s) < 160;
    }
    for (; count < pool.length; count++) pool[count].root.visible = false;
  };
}
