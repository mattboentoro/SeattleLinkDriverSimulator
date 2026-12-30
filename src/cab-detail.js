import * as T from 'three';
import { Parts, group, keep, panel, random, texture } from './gfx.js';
import { outdoorTime, rainfall, reflectionLight, sunDirection } from './daylight.js';
import { windscreen } from './carbody.js';
import { wornMetal } from './surfaces.js';

const ink = '#c8d2d6';

function grime(c, w, h, seed, amount) {
  const r = random(seed);
  for (let i = 0; i < amount; i++) {
    c.fillStyle = `rgba(${r() < .5 ? '0,0,0' : '170,180,185'},${.02 + r() * .05})`;
    c.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 2);
  }
  // Fine scratches where hands and logbooks slide across the desk.
  c.lineWidth = .7;
  for (let i = 0; i < amount / 40; i++) {
    const x = r() * w, y = r() * h, a = r() * Math.PI, l = 6 + r() * 40;
    c.strokeStyle = `rgba(190,200,205,${.05 + r() * .09})`;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    c.stroke();
  }
}

function gauge(c, x, y, r, label, needle, glow) {
  const g = c.createRadialGradient(x, y - r * .3, r * .1, x, y, r);
  g.addColorStop(0, glow ? '#1d2a2c' : '#20272b');
  g.addColorStop(1, '#090d10');
  c.fillStyle = '#4c565c';
  c.beginPath(); c.arc(x, y, r + 5, 0, 7); c.fill();
  c.fillStyle = g;
  c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  c.strokeStyle = ink;
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * (.75 + 1.5 * i / 10);
    c.lineWidth = i % 5 ? 1 : 2.2;
    c.beginPath();
    c.moveTo(x + Math.cos(a) * r * .78, y + Math.sin(a) * r * .78);
    c.lineTo(x + Math.cos(a) * r * .92, y + Math.sin(a) * r * .92);
    c.stroke();
  }
  c.fillStyle = ink;
  c.font = `bold ${r * .2}px Arial`;
  c.textAlign = 'center';
  c.fillText(label, x, y + r * .48);
  const a = Math.PI * (.75 + 1.5 * needle);
  c.strokeStyle = '#ff6a2b';
  c.lineWidth = 2.4;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x + Math.cos(a) * r * .82, y + Math.sin(a) * r * .82);
  c.stroke();
  c.fillStyle = '#2a3236';
  c.beginPath(); c.arc(x, y, r * .1, 0, 7); c.fill();
}

const mint = '#93f6e6', cyan = '#c9f5ff', amber = '#ffda84';

function instrument(paint) {
  const map = texture(576, 304, c => {
    c.scale(2, 2);
    c.fillStyle = '#46535e';
    c.fillRect(0, 0, 288, 152);
    c.fillStyle = '#040d18';
    c.fillRect(5, 5, 278, 142);
    const g = c.createLinearGradient(0, 5, 0, 145);
    g.addColorStop(0, '#0a2132');
    g.addColorStop(1, '#051626');
    c.fillStyle = g;
    c.fillRect(8, 8, 272, 136);
    paint?.(c);
  });
  return new T.MeshBasicMaterial({ map });
}

function statusScreen(c) {
  c.font = 'bold 15px Arial';
  c.fillStyle = cyan;
  c.fillText('TRAIN STATUS', 19, 29);
  c.lineWidth = 3;
  c.strokeStyle = c.fillStyle = mint;
  for (const x of [18, 142]) {
    c.strokeRect(x, 47, 118, 36);
    for (let i = 0; i < 4; i++) c.fillRect(x + 11 + 27*i, 59, 13, 13);
  }
  c.fillRect(18, 107, 11, 11);
  c.fillStyle = cyan;
  c.font = 'bold 16px Arial';
  c.fillText('HVAC  OK', 36, 119);
}

function speedScreen(c, { mph, speedText, limit, traction, overspeeding }) {
  const tint = overspeeding ? '#ff7864' : cyan;
  c.fillStyle = '#06192b';
  c.fillRect(7, 7, 274, 138);
  c.lineWidth = 1;
  c.strokeStyle = '#509cac';
  c.beginPath();
  c.roundRect(10, 10, 268, 132, 6);
  c.stroke();
  c.fillStyle = '#155267';
  c.fill(new Path2D('M10 10H172L155 28H10Z'));
  c.fillStyle = '#56b2c4';
  c.fill(new Path2D('M14 127h3v9h9v2H14Z M274 25h-3v-9h-9v-2h12Z'));
  c.fillStyle = cyan;
  c.font = 'bold 15px Arial';
  c.textAlign = 'left';
  c.fillText('SPEED STATUS', 20, 24);

  // 0 to 60 mph sweeps three quarters of a turn around the readout.
  const angle = speed => Math.PI * (.75 + speed / 40);
  function arc(radius, width, color, value) {
    c.beginPath();
    c.arc(91, 93, radius, angle(0), angle(value));
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  }
  function tick(speed, r, length, width, color) {
    const a = angle(speed), x = Math.cos(a), y = Math.sin(a);
    c.beginPath();
    c.moveTo(91 + r*x, 93 + r*y);
    c.lineTo(91 + (r + length)*x, 93 + (r + length)*y);
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  }
  arc(57, 8, '#103f59', 60);
  arc(53, 1, '#568eab', 60);
  arc(62, 1.5, '#77d6fa', 60);
  arc(57, 5, overspeeding ? tint : '#4ed8ed', mph);
  for (let i = 0; i <= 60; i += 2.5) tick(i, 51, i % 5 ? -3 : -7, 1.5, '#99cce5');
  tick(mph, 39, 17, 3.5, amber);
  c.textAlign = 'center';
  c.fillStyle = tint;
  c.font = 'bold 56px Arial';
  c.shadowColor = '#5fdcff77';
  c.shadowBlur = 12;
  c.fillText(speedText, 91, 105, 74);
  c.shadowBlur = 0;
  c.font = 'bold 16px Arial';
  c.fillText('MPH', 91, 125);

  c.fillStyle = '#103948';
  c.beginPath();
  c.roundRect(185, 35, 76, 66, 4);
  c.fill();
  c.strokeStyle = overspeeding ? tint : '#6bbcc5';
  c.lineWidth = 1.3;
  c.stroke();
  c.fillRect(185, 109, 76, 22);
  c.fillStyle = tint;
  c.fillText('LIMIT', 223, 54);
  c.font = 'bold 44px Arial';
  c.fillText(String(limit), 223, 93);
  c.fillStyle = traction === 'Brake' ? amber : mint;
  c.font = 'bold 16px Arial';
  c.fillText(traction.toUpperCase(), 223, 126, 68);
}

// Both displays sit on the same inclined console. Only the right-hand
// texture needs uploading as the train moves.
export function speedDashboard(cab) {
  const mount = group(cab);
  mount.position.set(0, 1.578, .702);
  mount.rotation.x = -.937;
  const bezel = new Parts(mount, wornMetal);
  bezel.box(0, 0, -.056, .941, .251, .11, 0x101921);
  bezel.finish();
  panel(mount, instrument(statusScreen), -.237, 0, 0, .446, .24);
  const lcd = instrument();
  panel(mount, lcd, .237, 0, 0, .446, .24).name = 'Cab speed display';
  const c = lcd.map.image.getContext('2d');
  let previous;
  return drive => {
    const state = `${Math.round(drive.mph*10)}:${drive.speedText}:${drive.limit}:${drive.traction}:${drive.overspeeding}`;
    if (previous === state) return;
    previous = state;
    speedScreen(c, drive);
    lcd.map.needsUpdate = true;
  };
}

// The operator's desk: dials, status screens and stencilled switch labels.
function deskArt(glowing) {
  return texture(1536, 448, (c, w, h) => {
    if (glowing) {
      c.fillStyle = '#000';
      c.fillRect(0, 0, w, h);
    } else {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#2a3238');
      g.addColorStop(1, '#1c2328');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      grime(c, w, h, 41, 9000);
      c.strokeStyle = '#11171b';
      c.lineWidth = 3;
      for (const x of [420, 1116]) {
        c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke();
      }
      c.strokeStyle = '#4f5a60';
      c.lineWidth = 1;
      for (const x of [423, 1119]) {
        c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke();
      }
      gauge(c, 140, 200, 92, 'BRAKE kPa', .36, false);
      gauge(c, 330, 230, 64, 'LINE kV', .62, false);
      gauge(c, 1220, 230, 64, 'AIR bar', .55, false);
      gauge(c, 1410, 200, 92, 'BATT V', .7, false);
      c.font = 'bold 18px Arial';
      c.fillStyle = '#aab6bc';
      c.textAlign = 'center';
      ['HORN', 'BELL', 'SAND', 'WIPER', 'HEAD', 'DOORS L', 'DOORS R'].forEach((t, i) =>
        c.fillText(t, 520 + i * 84, 420));
    }
    if (glowing) {
      c.globalCompositeOperation = 'source-over';
      ['#20ffbc', '#20ffbc', '#ffb636', '#ff3a2c', '#20ffbc', '#3ad0ff', '#3ad0ff'].forEach((col, i) => {
        c.fillStyle = col;
        c.beginPath(); c.arc(520 + i * 84, 300, 7, 0, 7); c.fill();
      });
    } else {
      for (let i = 0; i < 7; i++) {
        c.fillStyle = '#0c1114';
        c.beginPath(); c.arc(520 + i * 84, 300, 11, 0, 7); c.fill();
      }
    }
  });
}

const desk = keep(new T.MeshLambertMaterial({
  map: deskArt(false), emissiveMap: deskArt(true), emissive: 0xffffff, emissiveIntensity: 1.6
}));

// Wiper arcs, road film and dust baked once; sun glare is view dependent.
const film = keep(new T.ShaderMaterial({
  transparent: true, depthWrite: false, side: T.DoubleSide, fog: false,
  uniforms: { sun: { value: sunDirection }, daylight: reflectionLight, rain: rainfall, time: outdoorTime },
  vertexShader: `
    varying vec2 vUv;
    varying vec3 ray, facing;
    void main() {
      vUv = uv;
      vec4 world = modelMatrix * vec4(position, 1.);
      ray = world.xyz - cameraPosition;
      facing = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * world;
    }`,
  fragmentShader: `
    uniform vec3 sun;
    uniform float daylight, rain, time;
    varying vec2 vUv;
    varying vec3 ray, facing;
    float hash(vec2 q) { return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 q) {
      vec2 i = floor(q), f = fract(q);
      f = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
    }
    void main() {
      vec2 p = vec2((vUv.x - .5) * 2.15, vUv.y * 1.6);
      float swept = 0., smear = 0.;
      for (int k = 0; k < 2; k++) {
        vec2 pivot = vec2(k == 0 ? -.52 : .52, -.12);
        vec2 d = p - pivot;
        float r = length(d), a = atan(d.x, d.y);
        float inside = smoothstep(.2, .26, r) * (1. - smoothstep(1.06, 1.12, r)) * (1. - smoothstep(1.15, 1.3, abs(a)));
        swept = max(swept, inside);
        // Concentric streaks left by a worn blade, strongest at its reversals.
        float streak = noise(vec2(r * 95., a * 1.6 + float(k) * 7.)) * noise(vec2(r * 14., 3.));
        smear += inside * smoothstep(.35, .75, streak) * (.45 + .55 * smoothstep(.85, 1.2, abs(a)));
      }
      float edge = min(min(vUv.x, 1. - vUv.x), min(vUv.y, 1. - vUv.y));
      float film = (1. - swept) * (.55 + .45 * noise(p * 9.)) + (1. - smoothstep(0., .09, edge)) * .6;
      float specks = step(.9965, hash(floor(p * 260.))) + step(.995, hash(floor(p * 90.) + 3.)) * .6;
      float dirt = clamp(film * .5 + smear * .35 + specks * .5, 0., 1.);
      vec3 view = normalize(ray);
      float toward = max(dot(view, sun), 0.);
      float glare = daylight * (pow(toward, 5.) * .5 + pow(toward, 60.) * 3.);
      // Faint reflection of the dark desk on the inside of the glass.
      float desk = (1. - smoothstep(.0, .3, vUv.y)) * .05 * pow(1. - abs(dot(view, facing)), 2.);
      vec3 color = mix(vec3(.62, .6, .55), vec3(1.25, 1.18, 1.05), min(glare, 1.));
      float alpha = dirt * (.08 + .55 * glare) + glare * .05 + desk;
      color *= .55 + glare;
      if (rain > 0.) {
        // Beads form on the glass, run a little, then drain. The swept
        // patch stays clearer than the edges of the windscreen.
        vec2 grid = p * 24.;
        grid.y += hash(vec2(floor(grid.x), 1.7));
        vec2 cell = floor(grid);
        float seed = hash(cell), cycle = hash(cell + 6.) + time * (.11 + .12 * seed);
        float age = fract(cycle);
        cell += floor(cycle) * 17.;
        vec2 drop = fract(grid) - .3 - .4 * vec2(hash(cell - 4.), hash(cell + 8.));
        drop.y = .86 * drop.y + .2 * age * age * age;
        drop /= .065 + .14 * seed * seed;
        float r = length(drop);
        float bead = rain * (1. - .57 * swept) * (1. - smoothstep(.8, 1.1, r))
          * smoothstep(0., .12, age) * (1. - smoothstep(.53, .88, age));
        float glint = 1. - smoothstep(.08, .55, length(drop - vec2(-.27, .38)));
        vec3 water = mix(vec3(.025, .04, .06), vec3(1.2, 1.32, 1.42), clamp(glint - drop.y, 0., 1.));
        color = mix(color, water, bead);
        alpha = mix(alpha, .06 + .29 * smoothstep(.41, .86, r) + .5 * glint, bead);
      }
      gl_FragColor = vec4(color, clamp(alpha, 0., .7));
    }`
}));

// Dust caught in the light inside the cab; brightest looking toward the sun.
function motes(parent) {
  const r = random(7), count = 260, data = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) data.set([(r() - .5) * 2.3, 1.45 + r() * 1.5, .15 + r() * 1.5, r() * 100], i * 4);
  const geometry = new T.BufferGeometry();
  const buffer = new T.InterleavedBuffer(data, 4);
  geometry.setAttribute('position', new T.InterleavedBufferAttribute(buffer, 3, 0));
  geometry.setAttribute('phase', new T.InterleavedBufferAttribute(buffer, 1, 3));
  const points = new T.Points(geometry, new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false,
    uniforms: { time: outdoorTime, sun: { value: sunDirection }, daylight: reflectionLight },
    vertexShader: `
      attribute float phase;
      uniform float time;
      uniform vec3 sun;
      varying float shine;
      void main() {
        vec3 p = position;
        float t = time * .18 + phase;
        p += vec3(sin(t * 1.3), fract(-t * .06 + phase) * 1.4 - .7, cos(t * .9)) * vec3(.08, 1., .08);
        p.y = 1.45 + mod(p.y - 1.45, 1.5);
        vec4 view = modelViewMatrix * vec4(p, 1.);
        vec3 eye = normalize((inverse(viewMatrix) * vec4(normalize(view.xyz), 0.)).xyz);
        shine = (.25 + 2.2 * pow(max(dot(eye, sun), 0.), 3.)) * (.5 + .5 * sin(time * 2.3 + phase * 17.));
        gl_PointSize = clamp(5.5 / -view.z, 1., 6.);
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform float daylight;
      varying float shine;
      void main() {
        float d = length(gl_PointCoord - .5);
        gl_FragColor = vec4(vec3(1., .95, .84) * shine * daylight * .2 * (1. - smoothstep(.15, .5, d)), 1.);
      }`
  }));
  points.frustumCulled = false;
  parent.add(points);
}

function lever(deck, x, z, travel, color) {
  deck.box(x, 1.535, z, .09, .02, .26, 0x0c1013, .27);
  deck.rod([x, 1.54, z + travel], [x, 1.7, z + travel - .04], .016, 0x8d969a);
  deck.cyl(x, 1.72, z + travel - .045, .034, .06, color, 0, 0, Math.PI / 2);
}

export function cabDetail(shell, lights) {
  panel(shell, desk, 0, 1.4675, .9488, 2.46, .72, 0, -Math.PI / 2 + .23);
  const glass = new T.Mesh(windscreen(), film);
  glass.renderOrder = 5;
  shell.add(glass);
  motes(shell);
  const deck = new Parts(shell, wornMetal);
  // Combined power/brake controller on the left, deadman and horn on the right.
  lever(deck, -.68, .86, -.05, 0x14181b);
  lever(deck, -.86, .86, .06, 0xc2311f);
  // Put the three switches in the clear strip above the AIR and BATT dials.
  for (const [x, c] of [[.6, 0x2a3135], [.735, 0xd0d4d6], [.87, 0xd5322a]]) {
    deck.cyl(x, 1.525, .726, .044, .026, 0x3d464b, .23);
    deck.cyl(x, 1.548, .731, x > .8 ? .04 : .028, x > .8 ? .05 : .03, c, .23);
  }
  for (let i = 0; i < 3; i++) lights.cyl(.6 + i * .135, 1.543, .645, .012, .015, [0x20ffbc, 0xffb636, 0x3ad0ff][i], .23);
  // Sun visor and the worn frame around the windscreen.
  deck.box(0, 2.71, .47, 1.9, .015, .32, 0x1a2a32, .32);
  deck.box(0, 1.555, .3, 2.48, .05, .05, 0x2d363b);
  deck.box(0, 2.78, .33, 2.4, .05, .05, 0x2d363b);
  deck.finish();
}
