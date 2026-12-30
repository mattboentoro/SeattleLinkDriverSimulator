import { Drive, JOLT_LEVEL, SIGNAL_HOLD, clamp, feet } from './drive.js';
import { makeRoute, lines, terrainAt } from './routes.js';
import { RailMap } from './map.js';
import { basemap, landmarks } from './geography.js';
import { Sound } from './audio.js';

const CAMERAS = ['Cab', 'Chase', 'Passenger', 'Orbit'];
const el = id => document.getElementById(id);
const all = selector => document.querySelectorAll(selector);
const text = (node, value) => {
  if (node.textContent !== String(value)) node.textContent = value;
};
const canvas = el('scene'), panel = el('panel'), sound = new Sound();
const trainingOrigin = el('training-origin'), hud = el('hud'), hudToggle = el('hud-toggle');
const desktop = matchMedia('(any-hover: hover) and (any-pointer: fine)');
const recenter = el('recenter'), scoreToast = el('score-toast');
const power = el('power-btn'), brake = el('brake-btn'), door = el('door');
const held = { power: new Set(), brake: new Set() };
let route = makeRoute(1), origin = 0, serviceOrigin = 0, drive, view, map;
let page, backToPause, animation, lastFrame, toastUntil, scoreUntil, captionUntil;
const playing = () => drive?.state === 'driving' && !panel.open;
// Training also accepts a hardware keyboard in touch emulation.
const canHideHud = () => playing() && (drive.training || desktop.matches);

function selectRoute(line, reverse = route.reverse) {
  route = makeRoute(line, reverse);
  origin = serviceOrigin = 0;
  trainingOrigin.replaceChildren(...route.stops.slice(0, -1).map((stop, i) => new Option(stop.name, i)));
  refreshLines();
  if (view) view.menu(route);
  else {
    canvas.style.setProperty('--line-x', line===1 ? '0%' : '100%');
    canvas.style.setProperty('--direction-y', reverse ? '100%' : '0%');
  }
}

function refreshLines() {
  const training = el('training').checked;
  for (const btn of all('[data-line]')) {
    const n = Number(btn.dataset.line), current = route.line === n;
    const data = lines[n];
    btn.setAttribute('aria-pressed', current);
    const startName = route.reverse ? data.short : 'Lynnwood';
    const endName = route.reverse ? 'Lynnwood' : data.short;
    btn.setAttribute('aria-label', `${n} Line: ${startName} to ${endName}`);
    const label = btn.querySelector('strong');
    label.firstChild.textContent = startName;
    label.lastChild.textContent = endName;
  }
  const terminals = lines[route.line].stops;
  const outbound = route.line === 1 ? 'Southbound' : 'Eastbound';
  text(el('terminal-label'), training ? 'Direction' : 'Start from');
  for (const button of all('[data-terminal]')) {
    const reverse = button.dataset.terminal === 'other';
    const direction = reverse ? 'Northbound' : outbound;
    text(button, training ? direction : terminals.at(reverse ? -1 : 0)[0]);
    button.setAttribute('aria-pressed', (training || origin === 0) && route.reverse === reverse);
  }
  trainingOrigin.selectedIndex = origin;
  el('map-origin').hidden = training || !origin;
  text(el('map-origin'), origin ? route.stops[origin].name : '');
}

function reverseMap() {
  selectRoute(route.line, !route.reverse);
  listStops();
  map.show(route, null, origin);
}

function selectStop(i) {
  if (!drive) {
    if (i === route.stops.length - 1) {
      reverseMap();
      i = 0;
    } else {
      origin = i;
      refreshLines();
      listStops();
    }
  }
  map.focused = null;
  map.index = i;
  map.focusStop(route.stops[i]);
  el('stop-list').children[i].scrollIntoView({ block: 'nearest' });
  return i;
}

function listStops() {
  const list = el('stop-list');
  list.replaceChildren();
  el('map-panel').style.setProperty('--line', route.bright);
  const current = drive ? drive.next : origin;
  text(el('direction'), `To ${route.destination}`);
  text(el('map-note'), !drive ? 'Choose any starting station. Drag or zoom the map.' :
    drive.training ? 'Training · Intermediate stops are optional.' : `${drive.served} served · ${drive.missed} missed`);
  el('reverse').hidden = !!drive;
  for (const [i, st] of route.stops.entries()) {
    const item = document.createElement('button');
    const status = drive?.results[i] ?? (i < current ? 'before' : 'next');
    item.className = i === current ? 'current' : status;
    if (st.underground) item.classList.add('underground');
    const pin = document.createElement('span'), name = document.createElement('span'), tag = document.createElement('small');
    pin.className = 'pin';
    name.textContent = st.name;
    tag.textContent = i === current ? (drive ? 'Current' : 'Start') : status === 'served' ? '+10' :
      status === 'missed' ? 'Missed' : i === route.stops.length - 1 ? 'End' : '';
    item.append(pin, name, tag);
    item.setAttribute('aria-pressed', i === current);
    item.onclick = () => {
      const selected = selectStop(i);
      list.children[selected].focus({ preventScroll: true });
    };
    list.append(item);
  }
  const row = list.children[current];
  list.scrollTop = row.offsetTop - list.offsetTop - list.clientHeight * .34;
}

function showResults() {
  const trip = `${route.line} Line · ${route.stops[origin].name} to ${route.destination}`;
  if (drive.training) {
    text(el('end-note'), trip);
    return;
  }
  let note = trip;
  if (drive.state === 'lost') note = 'Your safety score reached zero.';
  else if (!drive.won) note = `You missed the final stop at ${route.destination}.`;
  text(el('end-note'), note);
  text(el('final'), drive.score);
  text(el('served'), `${drive.served}/${route.stops.length - origin}`);
  text(el('missed'), drive.missed);
  text(el('riders'), drive.boarded);
  text(el('crashes'), drive.crashes);
  text(el('jolts'), drive.jolts);
  const seconds = Math.floor(drive.time);
  text(el('trip-time'), `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`);
}

function showPage(name) {
  cancelAnimationFrame(animation);
  clearInputs();
  scoreToast.hidden = true;
  closeViews();
  sound.setPaused(true);
  backToPause = name === 'help' && page === 'pause';
  page = name;
  panel.dataset.page = name;
  panel.toggleAttribute('data-win', name === 'end' && drive.won);
  const title = {
    help: 'How to play', pause: 'Paused', map: `${route.line} Line · ${route.stops.length} stations`,
    end: drive?.training ? 'Training complete' : drive?.won ? 'Game won' : drive?.state === 'lost' ? 'Game over' : 'End of the line'
  };
  text(el('panel-title'), title[name]);
  for (const section of all('.panel-body')) section.hidden = section.id !== `${name}-panel`;
  el('dismiss').hidden = name === 'end';
  if (!panel.open) panel.showModal();
  if (name === 'map') {
    listStops();
    map.show(route, drive, drive ? drive.next : origin);
  }
  if (name === 'pause') {
    const status = drive.training ? 'Training' : `${drive.score} points`;
    text(el('pause-note'), `${route.line} Line to ${route.destination} · ${status}`);
  }
  if (name === 'end') showResults();
  el(`${name}-panel`).scrollTop = 0;
}

function dismiss() {
  if (backToPause) return showPage('pause');
  if (page === 'end') return;
  panel.close();
  page = null;
  if (drive) beginLoop();
}

function home() {
  cancelAnimationFrame(animation);
  sound.setPaused(true);
  panel.close();
  page = null;
  drive = null;
  clearInputs();
  closeViews();
  document.body.classList.add('selecting');
  el('home').hidden = false;
  hud.hidden = true;
  view.menu(route);
}

function refreshMode() {
  const training = el('training').checked;
  if (training) serviceOrigin = origin;
  origin = training ? 0 : serviceOrigin;
  refreshLines();
  for (const item of all('[data-service]')) item.hidden = training;
  for (const item of all('[data-training]')) item.hidden = !training;
  text(el('start').querySelector('span'), training ? 'Start training' : 'Start driving');
}

function showHud(visible) {
  closeViews();
  hud.hidden = !visible;
  // A hidden HUD cannot expose a child on hover. Keep one cab button
  // and dock it at the bottom edge until the guidance panel returns.
  if (visible) el('guide').before(recenter);
  else hudToggle.after(recenter);
  recenter.hidden = true;
  scoreToast.hidden = true;
  hudToggle.setAttribute('aria-expanded', visible);
  text(hudToggle.querySelector('span'), visible ? 'Hide controls' : 'Show controls');
}

function cabPanned() {
  return view.mode === 0 && Math.hypot(view.pan, view.tilt) >= 1e-6;
}

function hideEdgeControls() {
  hudToggle.hidden = true;
  if (hud.hidden) recenter.hidden = true;
}

function start() {
  if (!view) {
    if (!el('loading').hidden) return;
    const options = new URLSearchParams({ line:route.line, reverse:+route.reverse, origin,
      training:+el('training').checked, muted:+!sound.enabled });
    el('home').hidden = true;
    el('loading').hidden = false;
    location.assign(`Link-Driver.html#${options}`);
    return;
  }
  cancelAnimationFrame(animation);
  sound.unlock();
  panel.close();
  page = null;
  document.body.classList.remove('selecting');
  el('home').hidden = true;
  showHud(true);
  drive = new Drive(route, origin, { training: el('training').checked });
  el('run-line').style.background = route.color;
  text(el('run-line'), route.line);
  toastUntil = scoreUntil = captionUntil = 0;
  clearInputs();
  view.start(route);
  camera(0, false);
  draw();
  beginLoop();
  sound.announce(`${drive.stop.name}. ${route.line} Line to ${route.destination}.`);
}

function clearInputs() {
  hideEdgeControls();
  held.power.clear();
  held.brake.clear();
  drive?.coast();
  touches.clear();
  power.classList.remove('pressed');
  brake.classList.remove('pressed');
}
function beginLoop() {
  sound.setPaused(false);
  lastFrame = performance.now();
  animation = requestAnimationFrame(frame);
}
function frame(now) {
  if (!drive || panel.open) return;
  let dt = clamp((now - lastFrame) / 1000, 0, .18);
  lastFrame = now;
  // Substep even on slow devices to keep braking and collision tests stable.
  while (dt > 0) {
    const step = Math.min(dt, 1 / 60);
    drive.tick(step, !!held.power.size, !!held.brake.size);
    dt -= step;
  }
  for (const event of drive.events) {
    sound.event(event);
    if (event.type === 'points') {
      showScoreChange(event);
    } else if (['next', 'arrive'].includes(event.type)) {
      const message = `${event.type === 'next' ? 'Next stop' : 'Now arriving'}: ${event.text}`;
      sound.announce(message);
      captionUntil = drive.time + 3.2;
      text(el('caption'), message);
    } else if (event.type === 'warning' || event.type === 'clear') toast(event.text);
  }
  drive.events.length = 0;
  sound.motion(drive);
  draw();
  if (drive.state !== 'driving') showPage('end');
  else animation = requestAnimationFrame(frame);
}

function draw() {
  if (!drive) return view.renderMenu();
  view.render(drive, !hud.hidden);
  const d = drive;
  if (!hud.hidden) recenter.hidden = !cabPanned();
  text(el('station'), d.stop.name);
  text(el('stage'), `${d.platform ? 'At station' : 'Next stop'} · ${d.next + 1 - origin} / ${route.stops.length - origin}`);
  if (!d.training) {
    text(el('points'), d.score);
    text(el('onboard'), d.onboard);
  }
  const junction = d.junction && d.s < d.leg.signal + 18;
  text(el('limit'), d.limit);
  text(el('speed'), d.speedText);
  text(el('traction'), d.traction);
  el('needle').setAttribute('stroke-dasharray', `${d.mph * 1.25} 100`);
  hud.classList.toggle('fast', d.overspeeding);
  const nextLimit = !junction && d.leg && d.limit > 25 && d.distance < 340;
  el('slow').hidden = !nextLimit;
  if (nextLimit) text(el('slow'), `25 in ${feet(d.leg.slowAt - d.s)}`);
  const [guide, color] = d.guidance();
  const side = d.stop.side === 1 ? 'Right' : 'Left';
  text(el('instruction'), guide);
  let target = d.red ? `Red signal · ${feet(Math.max(0, d.target))}` : `Platform · ${feet(d.distance)}`;
  if (junction && !d.red) target = `Green · ${route.line} Line to ${d.stop.name}`;
  else if (d.platform && d.training) target = `${side} side · ${d.doors === 'closed' ? 'Doors optional' : 'Door practice'}`;
  else if (d.platform) target = d.doors === 'boarding' ? 'Passenger exchange' : `${side} side · ${d.onboard} aboard`;
  else if (d.aligned) target = 'Stop zone';
  text(el('target'), target);
  el('signal').dataset.aspect = d.red ? 'red' : !junction && color === 'caution' ? 'amber' : 'green';
  el('guide').dataset.tone = color;
  const bar = d.platform ? d.doors === 'closing' ? 1 - d.slide : d.doors === 'opening' || d.training ? d.slide : d.transfer :
    d.holdTime && d.red ? d.holdTime / SIGNAL_HOLD : d.leg ? 1 - d.target / (d.red ? d.leg.stopAt - d.leg.start : d.leg.length) : 0;
  el('progress').style.transform = `scaleX(${clamp(bar, 0, 1)})`;
  door.hidden = !d.platform;
  door.disabled = !['closed', 'ready'].includes(d.doors);
  text(door.querySelector('span'), { closed: 'Open doors', opening: 'Opening…',
    boarding: d.plan?.board.length ? 'Boarding…' : 'Unloading…', ready: 'Close doors', closing: 'Closing…' }[d.doors]);
  power.disabled = d.blocked;
  showEffort(power, d.powerLevel);
  showEffort(brake, d.brakeLevel);
  brake.classList.toggle('risk', d.joltRisk || (d.brakeLevel >= JOLT_LEVEL && d.jolt > 0));
  el('flash').style.opacity = d.shake;
  if (d.time >= scoreUntil) {
    scoreToast.hidden = true;
    el('points').parentElement.classList.remove('gain', 'loss');
  }
  el('toast').hidden = d.time >= toastUntil;
  el('caption').hidden = d.time >= captionUntil;
}

function showScoreChange({ change, text: reason }) {
  const gain = change > 0, tile = el('points').parentElement;
  scoreUntil = drive.time + 2.5;
  tile.classList.toggle('gain', gain);
  tile.classList.toggle('loss', !gain);
  if (!hud.hidden) return;
  scoreToast.dataset.tone = gain ? 'plus' : 'minus';
  text(el('toast-total'), drive.score);
  text(el('toast-change'), `${gain ? '+' : '−'}${Math.abs(change)}  ${reason}`);
  scoreToast.hidden = false;
}

function toast(message) {
  text(el('toast'), message);
  toastUntil = drive.time + 2.15;
}

function closeViews() {
  el('views').hidden = true;
  el('view-button').setAttribute('aria-expanded', false);
}
function camera(mode, hint = true) {
  closeViews();
  recenter.hidden = true;
  view.setCamera(mode, terrainAt(route, drive.s).station?.side ?? drive.stop.side);
  hud.classList.toggle('passenger', mode === 2);
  text(el('view-name'), CAMERAS[mode]);
  Array.from(el('views').children).forEach((b, i) => b.setAttribute('aria-pressed', mode === i));
  if (hint && mode === 3) toast('Drag to orbit · pinch or scroll to zoom');
  if (hint && mode === 2) toast('Drag to look around the cabin');
}

function audioUI() {
  for (const button of all('[data-audio]')) {
    const desc = sound.enabled ? 'Mute audio' : 'Enable audio';
    button.title = desc;
    button.setAttribute('aria-label', desc);
    button.querySelector('use').setAttribute('href', sound.enabled ? '#sound' : '#mute');
    if (button.querySelector('span')) text(button.querySelector('span'), sound.enabled ? 'Sound on' : 'Sound off');
  }
}

function showEffort(button, level) {
  const percent = Math.floor(level * 100 + 1e-6);
  button.classList.toggle('pressed', level > 0);
  button.style.setProperty('--effort', `${percent}%`);
  text(button.querySelector('.percent'), `${percent}%`);
}

function releasePedal(name, id) {
  if (held[name].delete(id) && !held.power.size && !held.brake.size) drive?.coast();
}

function bindPedal(button, name) {
  button.onpointerdown = event => {
    if (!playing() || event.button !== 0) return;
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    held[name].add(event.pointerId);
  };
  button.onpointerup = button.onpointercancel = button.onlostpointercapture =
    event => releasePedal(name, event.pointerId);
  button.oncontextmenu = event => event.preventDefault();
}

const keys = {
  Space: 'power', KeyW: 'power', ArrowUp: 'power',
  Backspace: 'brake', KeyS: 'brake', ArrowDown: 'brake'
};
const touches = new Map();
function wireControls() {
  el('training').onchange = refreshMode;
  trainingOrigin.onchange = () => {
    origin = trainingOrigin.selectedIndex;
    refreshLines();
  };
  refreshMode();
  all('[data-line]').forEach(button => {
    button.onclick = () => {
      const line = Number(button.dataset.line);
      if (line !== route.line) selectRoute(line);
    };
  });
  all('[data-terminal]').forEach(button => {
    button.onclick = () => {
      const reverse = button.dataset.terminal === 'other';
      if (reverse !== route.reverse || (origin && !el('training').checked)) selectRoute(route.line, reverse);
    };
  });
  all('[data-audio]').forEach(b => b.onclick = () => {
    sound.toggle();
    audioUI();
    if (sound.enabled) sound.chime([660, 880]);
  });
  all('[data-full]').forEach(b => {
    b.hidden = !document.fullscreenEnabled;
    b.onclick = async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch (error) {
        console.warn('Full screen unavailable:', error);
        b.title = 'Full screen is unavailable in this window';
        if (playing()) toast(b.title);
      }
    };
  });
  all('[data-help]').forEach(b => b.onclick = () => showPage('help'));
  all('[data-home]').forEach(b => b.onclick = home);
  el('resume').onclick = el('map-done').onclick = el('dismiss').onclick = el('understood').onclick = dismiss;
  el('start').onclick = el('again').onclick = start;
  el('map-button').onclick = el('stations').onclick = () => showPage('map');
  el('reverse').onclick = reverseMap;
  el('pause-btn').onclick = () => showPage('pause');
  recenter.onclick = () => camera(0, false);
  hudToggle.onclick = () => {
    if (canHideHud()) showHud(hud.hidden);
  };
  desktop.addEventListener('change', () => {
    if (!desktop.matches && drive && !drive.training) {
      hideEdgeControls();
      if (hud.hidden) showHud(true);
    }
  });
  // Observe the edges without putting invisible hit targets over camera gestures.
  document.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || e.buttons || !canHideHud()) return hideEdgeControls();
    hudToggle.hidden = e.clientY > 52;
    if (hud.hidden)
      recenter.hidden = !cabPanned() || e.clientY < innerHeight - 86 || Math.abs(e.clientX - innerWidth / 2) > 100;
  });
  document.documentElement.addEventListener('pointerleave', hideEdgeControls);
  panel.oncancel = e => { e.preventDefault(); dismiss(); };
  door.onclick = () => drive.toggleDoors();
  brake.style.setProperty('--jolt', `${JOLT_LEVEL * 100}%`);
  bindPedal(power, 'power');
  bindPedal(brake, 'brake');
  for (const [i, name] of CAMERAS.entries()) {
    const btn = document.createElement('button'), key = document.createElement('kbd');
    btn.textContent = name;
    key.textContent = i + 1;
    btn.append(key);
    btn.onclick = () => camera(i);
    el('views').append(btn);
  }
  el('view-button').onclick = () => {
    el('views').hidden = !el('views').hidden;
    el('view-button').setAttribute('aria-expanded', !el('views').hidden);
  };
  document.addEventListener('pointerdown', e => {
    if (!e.target.closest('#views,#view-button')) closeViews();
  });
  window.addEventListener('keydown', e => {
    if (!el('loading').hidden || e.altKey || e.ctrlKey || e.metaKey || e.target === trainingOrigin) return;
    if (e.code === 'KeyM' && !e.repeat && (!panel.open || page === 'map')) {
      if (panel.open) dismiss();
      else showPage('map');
      return;
    }
    if (panel.open) return;
    if (!drive) {
      if (e.repeat) return;
      if (e.code === 'Digit1' || e.code === 'Digit2') selectRoute(Number(e.code.at(-1)));
      if (e.code === 'Enter' && !e.target.closest('button')) start();
      return;
    }
    if (!playing()) return;
    const code = e.code;
    if (keys[code]) {
      e.preventDefault();
      if (!e.repeat && !(keys[code] === 'power' && drive.blocked)) held[keys[code]].add(code);
      return;
    }
    if (code === 'Escape') e.preventDefault();
    if (e.repeat) return;
    if (code === 'KeyD' || code === 'KeyO') drive.toggleDoors();
    else if (code === 'KeyH' && canHideHud()) showHud(hud.hidden);
    else if (code === 'KeyC') camera((view.mode + 1) % CAMERAS.length);
    else if (/^Digit[1-9]$/.test(code) && Number(code.at(-1)) <= CAMERAS.length) camera(Number(code.at(-1)) - 1);
    else if (code === 'Escape' && !el('views').hidden) closeViews();
    else if (code === 'Escape' || code === 'KeyP') showPage('pause');
  });
  window.addEventListener('keyup', e => {
    const name = keys[e.code];
    if (!name) return;
    if (held[name].has(e.code)) e.preventDefault();
    releasePedal(name, e.code);
  });
  window.addEventListener('blur', clearInputs);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && playing()) showPage('pause');
  });
  const pinchDistance = () => {
    const [a, b] = touches.values();
    return Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY));
  };
  canvas.onpointerdown = e => {
    if (!playing()) return;
    canvas.setPointerCapture(e.pointerId);
    touches.set(e.pointerId, e);
  };
  canvas.onpointermove = e => {
    const previous = touches.get(e.pointerId);
    if (!previous || !playing()) return;
    const dist = touches.size === 2 && view.mode === 3 ? pinchDistance() : 0;
    touches.set(e.pointerId, e);
    if (dist) view.changeZoom(dist / pinchDistance());
    else view.drag(e.clientX - previous.clientX, e.clientY - previous.clientY);
  };
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = e => touches.delete(e.pointerId);
  canvas.onwheel = e => {
    if (playing() && view.mode === 3) {
      e.preventDefault();
      view.changeZoom(Math.exp(e.deltaY * .001));
    }
  };
  for (let i = 0; i <= 12; i++) {
    const tick = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    tick.setAttribute('d', `M 80 20 v ${i % 2 ? 3 : 6}`);
    tick.setAttribute('transform', `rotate(${-135 + 22.5 * i} 80 80)`);
    el('ticks').append(tick);
  }
}

export function notice(message) {
  el('notice').hidden = false;
  text(el('notice'), message);
}
export function initializeMenu(loadDetails) {
  map = new RailMap(el('route-map'), selectStop, {loadDetails});
  selectRoute(1);
  wireControls();
  window.addEventListener('pageshow', event => {
    // Back can restore form controls without restoring the page or firing change.
    if (!event.persisted && performance.getEntriesByType('navigation')[0]?.type !== 'back_forward') return;
    el('training').checked = false;
    refreshMode();
    el('loading').hidden = true;
    el('home').hidden = false;
  });
}

export function initialize(View, assets) {
  // Don't leave a live, unmonitored WebGL context waiting for image decoding.
  const gl = canvas.getContext('webgl2', { antialias: true });
  if (!gl) {
    notice('Link Simulator requires WebGL 2. Open this file in a current browser with hardware acceleration enabled.');
    return;
  }
  const options = new URLSearchParams(location.hash.slice(1));
  const line = Number(options.get('line')), first = Number(options.get('origin'));
  const launch = (line===1 || line===2) && Number.isInteger(first) && first>=0 && first<lines[line].stops.length-1;
  if (launch) {
    el('training').checked = options.get('training')==='1';
    sound.enabled = options.get('muted')!=='1';
    audioUI();
    selectRoute(line,options.get('reverse')==='1');
  }
  view = new View(canvas, gl, assets);
  map = new RailMap(el('route-map'), selectStop, assets);
  const data = { ...basemap, stationBlocks:assets.stationBlocks, landmarks };
  el('download-data').href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
  new ResizeObserver(() => {
    if (gl.isContextLost()) return;
    view.resize();
    draw();
  }).observe(canvas);
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    if (playing()) showPage('pause');
    view.release();
    notice('Reconnecting to the 3D renderer…');
  });
  canvas.addEventListener('webglcontextrestored', () => {
    const { mode, orbitSide, zoom, pan, tilt } = view;
    view = new View(canvas, gl, assets);
    if (drive) {
      view.start(route);
      Object.assign(view, { mode, orbitSide, zoom, pan, tilt });
      draw();
    } else view.menu(route);
    el('notice').hidden = true;
  });
  if (!launch) selectRoute(1);
  wireControls();
  if (launch) {
    origin = first;
    if (!el('training').checked) serviceOrigin = first;
    refreshLines();
    start();
  } else el('home').hidden = false;
}
