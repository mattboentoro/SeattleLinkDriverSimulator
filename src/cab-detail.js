import * as T from 'three';
import { ease, random, texture } from './gfx.js';
import { outdoorTime, rainfall, reflectionLight, sunDirection } from './daylight.js';
import { windscreen } from './carbody.js';
import { cabConsole, cabSurround } from './cab-console.js';
import { displayGlass } from './transit-display.js';

const green = '#55ff8b', amber = '#ff9e46', cyan = '#effaff';

function instrument(width, height) {
  const map = texture(width * 3, height * 3, c => {
    c.scale(3, 3);
    c.fillStyle = '#040d18';
    c.fillRect(0, 0, width, height);
  });
  const lcd = new T.MeshBasicMaterial({ map });
  lcd.color.multiplyScalar(1.36);
  lcd.defines = { CAB_LCD: 1 };
  lcd.onBeforeCompile = displayGlass;
  return lcd;
}

function statusScreen(c, phase, slide, side) {
  const closed = phase === 'CLOSED';
  const color = closed ? green : amber, outline = closed ? '#35ae68' : '#b7782d';
  const background = closed ? '#03120e' : '#1c1005';
  c.fillStyle = background;
  c.fillRect(0, 0, 288, 152);
  c.lineJoin = c.lineCap = 'round';

  c.textAlign = 'center';
  c.fillStyle = color;
  c.font = closed ? '750 28px Inter, Arial' : '750 22px Inter, Arial';
  c.shadowColor = closed ? '#18f56980' : '#ef7b1880';
  c.shadowBlur = 8;
  c.fillText(`DOORS: ${phase}`, 144 - side*49, 33, closed ? 251 : 162);
  c.shadowBlur = 0;
  if (!closed) {
    c.font = '700 17px Inter, Arial';
    c.fillText(side < 0 ? 'LEFT SIDE' : 'RIGHT SIDE', 144 + side*76, 33, 77);
    c.strokeStyle = color;
    c.lineWidth = 3;
    c.save();
    c.translate(144 + side*125, 26);
    c.scale(side, 1);
    c.stroke(new Path2D('M-7 0H7M1 -6L7 0L1 6'));
    c.restore();
  }

  // One car per row, with all four pairs sliding in sync with its door leaves.
  const gap = 1.4 + slide*6.5;
  c.fillStyle = closed ? '#164d36' : '#573717';
  c.fillRect(14,41,260,1.5);
  for (const y of [47, 95]) {
    c.save();
    c.translate(0, y);
    c.lineWidth = 2.3;
    c.strokeStyle = outline;
    const car = new Path2D('M14 35V21L23 5Q25 2 31 2H257Q263 2 265 5L274 21V35Z');
    c.fillStyle = closed ? '#07291c' : '#361f08';
    c.fill(car);
    c.stroke(car);
    c.stroke(new Path2D('M25 40H72M216 40H263'));
    c.fillStyle = c.strokeStyle;
    c.fill(new Path2D('M20 21L27 9H32V21Z M268 21L261 9H256V21Z'));
    c.restore();
    for (let i = 0; i < 4; i++) {
      const x = 57 + 58*i;
      for (const left of [x - gap - 11, x + gap]) {
        c.fillStyle = color;
        c.shadowBlur = 7;
        c.fillRect(left, y+8, 11, 26);
        c.shadowBlur = 0;
        c.fillStyle = background;
        c.beginPath();
        c.roundRect(left+2, y+11, 7, 9, 1.4);
        c.fill();
      }
      c.fillStyle = outline;
      if (i < 3) c.fillRect(x+20, y+9, 18, 11);
    }
  }
}

function speedScreen(c, { mph, speedText, limit, traction, overspeeding }) {
  const tint = overspeeding ? '#ff7864' : cyan;
  c.fillStyle = '#03101c';
  c.fillRect(0, 0, 224, 160);

  // 0 to 60 mph sweeps three quarters of a turn around the readout.
  const x = 75, y = 80;
  const angle = speed => Math.PI * (.75 + speed / 40);
  function arc(radius, width, color, value) {
    c.beginPath();
    c.arc(x, y, radius, angle(0), angle(value));
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  }
  function tick(speed, r, length, width, color) {
    const a = angle(speed), dx = Math.cos(a), dy = Math.sin(a);
    c.beginPath();
    c.moveTo(x + r*dx, y + r*dy);
    c.lineTo(x + (r + length)*dx, y + (r + length)*dy);
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  }
  c.beginPath();
  c.arc(x, y, 66, 0, Math.PI*2);
  c.fillStyle = overspeeding ? '#270e11' : '#061b28';
  c.fill();
  c.strokeStyle = overspeeding ? tint : '#9ddfff';
  c.lineWidth = 2;
  c.stroke();
  arc(60, 7, '#14465f', 60);
  arc(60, 6, overspeeding ? tint : '#41dcff', mph);
  for (let i = 0; i <= 60; i += 2.5) tick(i, 56, i % 5 ? -4 : -8, i % 5 ? 1.5 : 2.6, '#c4eaff');
  tick(mph, 48, 15, 4, '#ffcc93');
  c.textAlign = 'center';
  c.fillStyle = tint;
  c.font = '750 70px Inter, Arial';
  c.shadowColor = overspeeding ? '#ff554f66' : '#5fdcff66';
  c.shadowBlur = 8;
  c.fillText(speedText, x, 96, 78);
  c.shadowBlur = 0;
  c.font = '750 20px Inter, Arial';
  c.fillText('MPH', x, 121);

  c.strokeStyle = overspeeding ? tint : '#cdeeff';
  c.lineWidth = 2.7;
  c.strokeRect(150, 30, 63, 70);
  c.fillStyle = tint;
  c.font = '750 18px Inter, Arial';
  c.fillText('LIMIT', 181.5, 52, 55);
  c.font = '750 42px Inter, Arial';
  c.fillText(String(limit), 181.5, 92, 55);
  c.fillStyle = traction === 'Brake' ? amber : cyan;
  c.font = '750 21px Inter, Arial';
  c.fillText(traction.toUpperCase(), 181.5, 128, 66);
}

export function cabDetail(cab) {
  const status = instrument(288, 152), lcd = instrument(224, 160);
  const move = cabConsole(cab, status, lcd);
  const { windshield, wiper } = cabSurround(cab);
  const wipePhase = { value:0 };
  const glass = new T.Mesh(windscreen(), new T.ShaderMaterial({
    ...film,
    uniforms: {
      sun: { value: sunDirection }, daylight: reflectionLight, rain: rainfall, time: outdoorTime,
      wiperPath: { value:wiper.path }, wipePhase,
      trainPanel: { value: status.map }, speedPanel: { value: lcd.map }
    }
  }));
  glass.name = 'Cab windscreen';
  glass.renderOrder = 5;
  windshield.add(glass);
  motes(cab);

  const c = lcd.map.image.getContext('2d'), train = status.map.image.getContext('2d');
  let previous, previousPhase, previousSlide, previousSide, lastWetCycle = -1;
  return drive => {
    move(drive);
    // Finish the current pass after a shower. Absolute simulation time
    // keeps the linkage and cleared glass in sync across pauses and views.
    const start = drive.shower?.startTime;
    const cycle = start == null ? 0 : (drive.time-start)/1.8;
    if (rainfall.value>0) lastWetCycle = Math.floor(cycle);
    const sweep = Math.floor(cycle)===lastWetCycle ? cycle : 0;
    if (sweep!==wipePhase.value) {
      wipePhase.value = sweep;
      wiper.move(sweep);
    }
    const phase = drive.doors === 'boarding' || drive.doors === 'ready' ? 'OPEN' : drive.doors.toUpperCase();
    const slide = Math.round(ease(drive.slide) * 20) / 20;
    const side = phase === 'CLOSED' ? 0 : drive.stop.side;
    if (phase !== previousPhase || slide !== previousSlide || side !== previousSide) {
      statusScreen(train, phase, slide, side);
      status.map.needsUpdate = true;
      previousPhase = phase;
      previousSlide = slide;
      previousSide = side;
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
    varying vec2 vUv, pane;
    varying vec3 ray, facing;
    void main() {
      vUv = uv;
      pane = position.xy;
      vec4 world = modelMatrix * vec4(position, 1.);
      ray = world.xyz - cameraPosition;
      facing = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * world;
    }`,
  fragmentShader: `
    uniform vec3 sun;
    uniform float daylight, rain, time, wipePhase;
    uniform vec4 wiperPath;
    uniform sampler2D trainPanel, speedPanel;
    varying vec2 vUv, pane;
    varying vec3 ray, facing;
    float hash(vec2 q) { return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 q) {
      vec2 i = floor(q), f = fract(q);
      f = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
    }
    void main() {
      vec2 p = vec2((vUv.x - .5) * 1.57, vUv.y);
      // Follow the vertical blade's arc in windshield metres, not screen UVs.
      vec2 d = pane - wiperPath.xy;
      float across = d.x / wiperPath.z;
      float height = d.y - sqrt(max(0.,dot(wiperPath.zw,wiperPath.zw)-d.x*d.x));
      float swept = (1.-smoothstep(.99,1.01,abs(across))) * (1.-smoothstep(.46,.47,abs(height)));
      float streak = noise(vec2(height*95.,across*1.6)) * noise(vec2(height*14.,3.));
      float smear = swept*smoothstep(.35,.75,streak)*(.45+.55*smoothstep(.83,1.,abs(across)));
      float edge = min(min(vUv.x, 1. - vUv.x), min(vUv.y, 1. - vUv.y));
      float film = (1. - swept) * (.55 + .45 * noise(p * 9.)) + (1. - smoothstep(0., .09, edge)) * .6;
      float specks = step(.9965, hash(floor(p * 260.))) + step(.995, hash(floor(p * 90.) + 3.)) * .6;
      float dirt = clamp(film * .5 + smear * .35 + specks * .5, 0., 1.);
      vec3 view = normalize(ray);
      float toward = max(dot(view, sun), 0.);
      float glare = daylight * (pow(toward, 5.) * .5 + pow(toward, 60.) * 3.);
      // Soft, inverted images of the two real instruments in the bottom
      // laminate. Sample their existing mipmaps rather than render a camera.
      vec2 screen = vec2(p.x / .21 + .5, .86 - p.y * 6.);
      vec3 desk = vec3(0.);
      if (screen.x > 0. && screen.x < 1. && screen.y > 0.)
        desk = textureLod(speedPanel,screen,3.).rgb;
      screen.x = (p.x - .24) / .26;
      screen.y -= .14 * screen.x;
      if (screen.x > 0. && screen.x < 1. && screen.y > 0.)
        desk = textureLod(trainPanel,screen,3.).rgb;
      float shine = .025 + .04 * (1. - abs(dot(view,normalize(facing))));
      vec3 color = mix(vec3(.62, .6, .55), vec3(1.25, 1.18, 1.05), min(glare, 1.));
      float alpha = dirt * (.057 + .55 * glare) + glare * .05;
      color *= .55 + glare;
      if (rain > 0.) {
        // Invert the outward and return strokes to find when the blade
        // last crossed this spot. Let new beads collect behind it.
        float pass = acos(clamp(across,-1.,1.)) / 6.2831853;
        float since = min(fract(wipePhase-pass),fract(wipePhase+pass));
        if (wipePhase < 1.-pass) since = wipePhase < pass ? 1. : wipePhase-pass;
        float cleared = swept * (1.-smoothstep(.04,.53,since));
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
        float bead = rain * (1. - cleared) * (1. - smoothstep(.8, 1.1, r))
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
