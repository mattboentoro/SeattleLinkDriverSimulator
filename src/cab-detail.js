import * as T from 'three';
import { ease, random, texture } from './gfx.js';
import { outdoorTime, rainfall, reflectionLight, sunDirection } from './daylight.js';
import { windscreen } from './carbody.js';
import { cabConsole, cabSurround } from './cab-console.js';
import { displayGlass } from './transit-display.js';

const mint = '#93f6e6', cyan = '#c9f5ff', amber = '#ffda84';

function instrument() {
  const map = texture(864, 456, c => {
    c.scale(3, 3);
    c.fillStyle = '#040d18';
    c.fillRect(0, 0, 288, 152);
  });
  const lcd = new T.MeshBasicMaterial({ map });
  lcd.color.multiplyScalar(1.36);
  lcd.defines = { CAB_LCD: 1 };
  lcd.onBeforeCompile = displayGlass;
  return lcd;
}

function statusScreen(c, phase, gap) {
  const doors = phase === 'CLOSED' ? mint : amber;
  c.fillStyle = '#06192b';
  c.fillRect(7, 7, 274, 138);
  c.font = 'bold 15px Arial';
  c.fillStyle = cyan;
  c.fillText('TRAIN STATUS', 19, 29);
  c.lineWidth = 3;
  c.strokeStyle = mint;
  // Four double doors per car on the platform side. As the leaves slide
  // apart, their outer edges disappear into the door pockets.
  const leaf = 9 - gap / 2;
  for (const x of [18, 150]) {
    c.strokeRect(x, 43, 120, 48);
    for (let i = 0; i < 4; i++) {
      const mid = x + 18 + 28*i;
      for (const left of [mid - gap - leaf, mid + gap]) {
        c.fillStyle = doors;
        c.fillRect(left, 52, leaf, 30);
        c.fillStyle = '#06192b';
        c.fillRect(left + 1.5, 56, leaf - 3, 10);
      }
    }
  }
  c.fillStyle = mint;
  c.fillRect(18, 111, 11, 11);
  c.fillStyle = cyan;
  c.font = 'bold 16px Arial';
  c.fillText('HVAC  OK', 36, 123);
  c.fillStyle = doors;
  c.fillText(`DOORS ${phase}`, 138, 123, 132);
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

export function cabDetail(cab) {
  const status = instrument(), lcd = instrument();
  const move = cabConsole(cab, status, lcd);
  const glass = new T.Mesh(windscreen(), new T.ShaderMaterial({
    ...film,
    uniforms: {
      sun: { value: sunDirection }, daylight: reflectionLight, rain: rainfall, time: outdoorTime,
      trainPanel: { value: status.map }, speedPanel: { value: lcd.map }
    }
  }));
  glass.name = 'Cab windscreen';
  glass.renderOrder = 5;
  cabSurround(cab).add(glass);
  motes(cab);

  const c = lcd.map.image.getContext('2d'), train = status.map.image.getContext('2d');
  let previous, previousPhase, previousGap;
  return drive => {
    move(drive);
    const phase = drive.doors === 'boarding' || drive.doors === 'ready' ? 'OPEN' : drive.doors.toUpperCase();
    const gap = 1 + Math.round(ease(drive.slide) * 10) / 2;
    if (phase !== previousPhase || gap !== previousGap) {
      statusScreen(train, phase, gap);
      status.map.needsUpdate = true;
      previousPhase = phase;
      previousGap = gap;
    }
    const state = `${Math.round(drive.mph*10)}:${drive.speedText}:${drive.limit}:${drive.traction}:${drive.overspeeding}`;
    if (previous === state) return;
    previous = state;
    speedScreen(c, drive);
    lcd.map.needsUpdate = true;
  };
}

const film = {
  transparent: true, depthWrite: false, side: T.DoubleSide, fog: false,
  forceSinglePass: true,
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
    uniform sampler2D trainPanel, speedPanel;
    varying vec2 vUv;
    varying vec3 ray, facing;
    float hash(vec2 q) { return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 q) {
      vec2 i = floor(q), f = fract(q);
      f = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
    }
    void main() {
      vec2 p = vec2((vUv.x - .5) * 2.44, vUv.y);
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
      // Soft, inverted images of the two real instruments in the bottom
      // laminate. Sample their existing mipmaps rather than render a camera.
      vec2 screen = vec2((p.x - .044) / .38, .8 - p.y * 5.6);
      vec3 desk = vec3(0.);
      if (abs(screen.x) < 1. && screen.y > 0.) {
        desk = screen.x < 0. ? textureLod(trainPanel,fract(screen),3.).rgb
                             : textureLod(speedPanel,fract(screen),3.).rgb;
      }
      float shine = .025 + .04 * (1. - abs(dot(view,normalize(facing))));
      vec3 color = mix(vec3(.62, .6, .55), vec3(1.25, 1.18, 1.05), min(glare, 1.));
      float alpha = dirt * (.057 + .55 * glare) + glare * .05;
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
      float opacity = clamp(alpha + shine * desk.g, 0., .7);
      gl_FragColor = vec4((color * alpha + desk * shine) / max(opacity,.001), opacity);
    }`
};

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
