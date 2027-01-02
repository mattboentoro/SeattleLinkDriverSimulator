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

function statusCar(c) {
  c.strokeStyle = '#8c9eac';
  c.lineWidth = 1.6;
  c.stroke(new Path2D('M15 -16H32M24 -16L41 -9L29 -2M22 -2H52M75 -2H104'));
  c.fillStyle = '#566674';
  c.fill(new Path2D('M12 30H123V35H116L113 38H102L99 35H37L34 38H23L20 35H12Z'));

  const body = new Path2D('M0 27V21L6 7Q9 0 18 0H125Q131 0 131 6V32H4Q0 32 0 27Z');
  const paint = c.createLinearGradient(0,0,0,32);
  paint.addColorStop(0,'#bac8d2');
  paint.addColorStop(.16,'#f4f8fa');
  paint.addColorStop(1,'#a3b5c3');
  c.fillStyle = paint;
  c.fill(body);
  c.clip(body);
  c.fillStyle = '#081725';
  c.fill(new Path2D('M2 20L8 7H13V20Z'));
  for (const [x,w] of [[16,8],[26,8],[62,10],[74,10],[112,14]]) {
    c.beginPath();
    c.roundRect(x,7,w,13,2);
    c.fill();
  }
  c.fillStyle = '#00a6b0';
  c.fill(new Path2D('M0 23Q14 27 28 23T56 23T84 23T112 23T140 23V32H0Z'));
  c.fillStyle = '#102d53';
  c.fill(new Path2D('M0 26Q14 30 28 26T56 26T84 26T112 26T140 26V32H0Z'));
}

function statusScreen(c, phase, slide, side) {
  const closed = phase === 'CLOSED', color = closed ? green : amber;
  c.fillStyle = closed ? '#0b1525' : '#080d13';
  c.fillRect(0,0,288,152);
  c.lineJoin = c.lineCap = 'round';
  c.textAlign = 'center';
  c.fillStyle = color;
  if (closed) {
    c.font = '750 23px Inter, Arial';
    c.fillText('DOORS CLOSED',129,38,182);
    c.beginPath();
    c.arc(238,29,10.5,0,Math.PI*2);
    c.fill();
    c.strokeStyle = '#083427';
    c.lineWidth = 2.8;
    c.stroke(new Path2D('M233 29L237 33L244 25'));
  } else {
    c.font = '750 25px Inter, Arial';
    c.fillText(`${side < 0 ? 'LEFT' : 'RIGHT'} DOORS ${phase}`,144,38,260);
  }

  // Mirror only the car bodies. Each highlighted doorway represents one
  // articulated half, with the leaves following the actual opening fraction.
  const y = 77, gap = .8 + 5.2*slide;
  c.fillStyle = '#596d7e';
  c.fillRect(10,y+39,268,1.5);
  c.fillRect(139,y+21,10,8);
  for (const dir of [1,-1]) {
    const nose = 144 - dir*134;
    c.save();
    c.translate(nose,y);
    c.scale(dir,1);
    statusCar(c);
    c.restore();
    c.font = '700 13px Inter, Arial';
    c.fillStyle = '#ecf4fc';
    c.fillText(dir===1 ? 'CAR 1' : 'CAR 2',nose+dir*66,y+58);
    for (const offset of [48,98]) {
      const x = nose + dir*offset;
      c.fillStyle = '#05101a';
      c.fillRect(x-9,y+4,18,29);
      for (const left of [x-gap-8,x+gap]) {
        c.fillStyle = color;
        c.fillRect(left,y+4,8,29);
        c.fillStyle = '#0b1c26';
        c.beginPath();
        c.roundRect(left+1.5,y+7,5,13,1.5);
        c.fill();
      }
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
