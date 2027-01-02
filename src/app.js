import { Drive, EARLY_SECONDS, JOLT_LEVEL, SIGNAL_HOLD, clamp, feet } from './drive.js';
import { makeRoute, lines, terrainAt } from './routes.js';
import { RailMap, stationLabel } from './map.js';
import { basemap, landmarks } from './geography.js';
import { Sound } from './audio.js';

const CAMERAS = ['Driver', 'Chase', 'Cabin', 'Orbit'];
const CAB_CENTER_TOLERANCE = Math.PI / 180;
const TOAST_SECONDS = 2.15;
const el = id => document.getElementById(id);
const all = selector => document.querySelectorAll(selector);
const formatTime = seconds => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
const text = (node, value) => {
  if (node.textContent !== String(value)) node.textContent = value;
};
const scene = el('scene'), panel = el('panel'), setup = el('setup'), sound = new Sound();
const canvas = scene instanceof HTMLCanvasElement ? scene : document.createElement('canvas');
const trainingOrigin = el('training-origin'), hud = el('hud'), hudToggle = el('hud-toggle');
const desktop = matchMedia('(any-hover: hover) and (any-pointer: fine)');
const recenter = el('recenter'), scoreToast = el('score-toast'), stationTimer = el('station-timer');
const power = el('power-btn'), brake = el('brake-btn'), door = el('door');
const guide = el('guide'), aheadToast = el('target');
const held = { power: new Set(), brake: new Set() };
const pedalTaps = new Map();
const scoreQueue = [];
let route = makeRoute(1), drive, view, map;
let page, backToPause, animation, lastFrame, toastUntil, cameraHint, scoreUntil, approach;
const playing = () => drive?.state === 'driving' && !panel.open;
const pickingOrigin = () => !drive && setup.open && setup.dataset.mode === 'practice';
// Training also accepts a hardware keyboard in touch emulation.
const canHideHud = () => playing() && (drive.training || desktop.matches);

function selectRoute(line, reverse = route.reverse) {
  route = makeRoute(line, reverse);
  trainingOrigin.replaceChildren(...route.stops.slice(0, -1).map((stop, i) => new Option(stop.name, i)));
  for (const btn of all('[data-line]')) {
    const n = Number(btn.dataset.line);
    const data = lines[n];
    btn.setAttribute('aria-pressed', line === n);
    const startName = reverse ? data.short : 'Lynnwood';
    const endName = reverse ? 'Lynnwood' : data.short;
    btn.setAttribute('aria-label', `${n} Line: ${startName} to ${endName}`);
    const label = btn.querySelector('strong');
    label.firstChild.textContent = startName;
    label.lastChild.textContent = endName;
  }
  for (const button of all('[data-terminal]')) {
    const inbound = button.dataset.terminal === 'other';
    text(button, inbound ? 'Northbound' : line === 1 ? 'Southbound' : 'Eastbound');
    button.setAttribute('aria-pressed', reverse === inbound);
  }
  if (view) view.menu(route);
  else {
    scene.style.setProperty('--line-x', line===1 ? '0%' : '100%');
    scene.style.setProperty('--direction-y', reverse ? '100%' : '0%');
  }
}

function selectDifficulty(difficulty) {
  for (const button of all('[data-difficulty]'))
    button.setAttribute('aria-pressed', button.dataset.difficulty === difficulty);
}

function openSetup(mode) {
  const practice = mode === 'practice';
  setup.dataset.mode = mode;
  setup.querySelector('.mode-icon use').setAttribute('href', practice ? '#practice' : '#train');
  text(el('setup-title'), practice ? 'Practice Mode' : 'Main Game');
  text(el('setup-description'), practice ? 'Training & Free Roam' : 'Standard Passenger Service');
  text(el('start').querySelector('span'), practice ? 'Start Practice Run' : 'Start Main Game');
  el('difficulty').hidden = practice;
  setup.querySelector('.station-choice').hidden = !practice;
  setup.showModal();
  setup.scrollTop = 0;
}

function setTrainingOrigin(stop) {
  // A line filter resolves shared stops; otherwise keep the configured line when possible.
  const preferred = map.routes.length === 1 ? map.routes[0].line : route.line;
  const line = stop.services.includes(preferred) ? preferred : stop.services[0];
  // IDs count from Lynnwood. At either terminal only the departing direction is valid.
  const last = lines[line].stops.length - 1;
  const reverse = stop.id === last || (stop.id !== 0 && route.reverse);
  if (line !== route.line || reverse !== route.reverse) selectRoute(line, reverse);
  trainingOrigin.selectedIndex = reverse ? last - stop.id : stop.id;
  dismiss();
  trainingOrigin.scrollIntoView({ block: 'nearest' });
}

function focusStation(i) {
  const stop = map.stops[i], list = el('stop-list'), row = list.children[i];
  if (!drive) {
    const previous = list.children[map.index];
    previous?.classList.remove('current');
    previous?.querySelector('.stop').setAttribute('aria-pressed', false);
    row.classList.add('current');
    row.querySelector('.stop').setAttribute('aria-pressed', true);
  }
  map.index = i;
  if (pickingOrigin()) {
    const select = el('select-station') ?? document.createElement('button');
    select.id = 'select-station';
    select.textContent = 'Select';
    select.setAttribute('aria-description', stop.name);
    select.onclick = () => setTrainingOrigin(stop);
    row.append(select);
    map.focusNeighborhood(stop.xy);
  } else map.focusStop(stop);
  row.scrollIntoView({ block: 'nearest' });
}

function showMap(filter = 'all') {
  const routes = drive ? [route] : filter === 'all' ? [makeRoute(1), makeRoute(2)] : [makeRoute(Number(filter))];
  const origin = pickingOrigin() ? route.stops[trainingOrigin.selectedIndex] : null;
  el('map-credits').open = false;
  el('map-filters').hidden = !!drive;
  for (const button of all('[data-filter]')) button.setAttribute('aria-pressed', button.dataset.filter === filter);
  text(el('map-note'), '');
  map.show(routes, drive, origin);
  const mapPanel = el('map-panel');
  mapPanel.style.setProperty('--line', routes[0].bright);
  if (drive) {
    text(el('pause-line'), route.line);
    text(el('direction'), `To ${route.destination}`);
  } else {
    if (routes.length > 1) mapPanel.style.setProperty('--second-line', routes[1].bright);
    mapPanel.querySelector('.legend').replaceChildren(...routes.map(r => {
      const key = document.createElement('span');
      key.textContent = `${r.line} Line`;
      return key;
    }));
  }
  const list = el('stop-list');
  list.replaceChildren();
  for (const [i, st] of map.stops.entries()) {
    const item = document.createElement('div'), button = document.createElement('button');
    button.className = 'stop';
    const status = drive?.results[i] ?? 'next';
    item.className = i === map.index ? 'current' : status;
    const pin = document.createElement('span'), name = document.createElement('span'), tag = document.createElement('small');
    pin.className = 'pin';
    name.className = 'stop-name';
    name.textContent = stationLabel(st.name);
    if (drive) {
      // Each station pin is halfway down its row.
      if (i === drive.progressOrigin) item.style.setProperty('--trip-start', '50%');
      const passed = i < drive.progressOrigin ? 0 : clamp(map.progress.position - i + .5, 0, 1);
      item.style.setProperty('--trip-end', `${passed * 100}%`);
      tag.textContent = i === map.index ? 'Current' : status === 'missed' ? 'Missed' :
        i === map.stops.length - 1 ? 'End' : '';
    } else if (routes.length > 1) {
      item.dataset.lines = st.services.join('');
      button.setAttribute('aria-label', `${name.textContent}, ${st.services.map(n => `${n} Line`).join(' and ')}`);
      for (const n of st.services) {
        const badge = document.createElement('span');
        badge.className = `badge ${n === 1 ? 'one' : 'two'}`;
        badge.textContent = n;
        tag.append(badge);
      }
    }
    button.append(pin, name, tag);
    button.setAttribute('aria-pressed', i === map.index);
    button.onclick = () => focusStation(i);
    item.append(button);
    list.append(item);
  }
  const row = list.children[map.index];
  list.scrollTop = row ? row.offsetTop - list.offsetTop - list.clientHeight * .34 : 0;
}

function showResults() {
  if (drive.training) {
    text(el('end-note'), `${route.line} Line · ${route.stops[drive.origin].name} to ${route.destination}`);
    return;
  }
  let note = 'Trip completed successfully!';
  if (drive.state === 'lost') note = 'Your safety score reached zero.';
  else if (!drive.won) note = `You missed the final stop at ${route.destination}.`;
  text(el('end-difficulty'), `${drive.difficulty} difficulty`);
  text(el('end-note'), note);
  text(el('final'), drive.score.toLocaleString('en-US'));
  text(el('served'), `${drive.served} / ${route.stops.length - drive.origin}`);
  text(el('missed'), drive.missed);
  text(el('riders'), drive.boarded);
  text(el('crashes'), drive.crashes);
  text(el('jolts'), drive.jolts);
  text(el('trip-time'), formatTime(Math.floor(drive.time)));
}

function showPage(name) {
  cancelAnimationFrame(animation);
  clearInputs();
  scoreToast.hidden = true;
  sound.setPaused(true);
  const returningToMap = name === 'pause' && backToPause;
  backToPause = name === 'help' && page === 'pause';
  page = name;
  panel.dataset.page = name;
  panel.toggleAttribute('data-results', name === 'end' && !drive.training);
  panel.toggleAttribute('data-win', name === 'end' && drive.won);
  const title = {
    help: 'How to Play', pause: 'Game Paused', map: 'Route Map',
    end: drive?.training ? 'Training Complete' : drive?.won ? 'Game Won' : drive?.state === 'lost' ? 'Game Over' : 'End of the Line'
  };
  text(el('panel-title'), title[name]);
  const body = el(name === 'pause' ? 'map-panel' : `${name}-panel`);
  for (const section of all('.panel-body')) section.hidden = section !== body;
  el('dismiss').hidden = name === 'end';
  if (name === 'end') showResults();
  if (!panel.open) panel.showModal();
  if (body === el('map-panel') && !returningToMap) showMap();
  body.scrollTop = 0;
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
  document.body.classList.add('selecting');
  el('home').hidden = false;
  hud.hidden = true;
  stationTimer.hidden = true;
  refreshMode();
  view?.menu(route);
}

function refreshMode() {
  const training = drive?.training ?? false;
  for (const item of all('[data-service]')) item.hidden = training;
  for (const item of all('[data-training]')) item.hidden = !training;
}

function showHud(visible) {
  hud.hidden = !visible;
  // Move the live overlays rather than restarting them when the HUD changes.
  if (visible) {
    door.before(recenter);
    hud.querySelector('.subrow').prepend(stationTimer);
    el('notices').prepend(scoreToast);
  } else {
    aheadToast.hidden = true;
    hudToggle.after(recenter, stationTimer, scoreToast);
  }
  recenter.hidden = true;
  hudToggle.setAttribute('aria-expanded', visible);
  text(hudToggle.querySelector('span'), visible ? 'Hide Controls' : 'Show Controls');
}

function cabPanned() {
  return view.mode === 0 && Math.hypot(view.pan, view.tilt) > CAB_CENTER_TOLERANCE;
}

function hideEdgeControls() {
  hudToggle.hidden = true;
  if (hud.hidden) recenter.hidden = true;
}

function startRun({ training, origin, difficulty }) {
  cancelAnimationFrame(animation);
  panel.close();
  page = null;
  document.body.classList.remove('selecting');
  el('home').hidden = true;
  showHud(true);
  drive = new Drive(route, origin, { training, difficulty });
  if (!training) {
    selectDifficulty(drive.difficulty);
    text(el('points'), drive.score);
  }
  refreshMode();
  document.body.style.setProperty('--run-color', route.color);
  document.body.style.setProperty('--run-bright', route.bright);
  text(el('run-line'), route.line);
  text(el('stop-total'), route.stops.length - drive.progressOrigin);
  scoreQueue.length = 0;
  toastUntil = scoreUntil = 0;
  clearInputs();
  view.start(route);
  camera(0);
  draw();
  beginLoop();
  sound.announce([drive.stop.name, `${route.line} Line to ${route.destination}`]);
}

function clearInputs() {
  hideEdgeControls();
  held.power.clear();
  held.brake.clear();
  pedalTaps.clear();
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
    if (event.type === 'points') {
      scoreQueue.push(event);
      continue;
    }
    sound.event(event, drive.stop.side);
    if (event.type === 'warning') toast(event.text);
  }
  drive.events.length = 0;
  // Door opening can earn both a stop bonus and Early in the same frame.
  if (scoreQueue.length && (scoreToast.hidden || drive.time >= scoreUntil)) {
    const event = scoreQueue.shift();
    sound.event(event);
    showScoreChange(event);
  }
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
  text(el('station'), stationLabel(d.stop.name));
  text(el('stage'), d.platform ? 'At Station' : 'Next Station');
  text(el('stop-number'), d.next + 1 - d.progressOrigin);
  if (!d.training) text(el('onboard'), d.onboard);
  const seconds = d.stationSeconds;
  stationTimer.hidden = seconds === null || d.state !== 'driving';
  if (!stationTimer.hidden) {
    stationTimer.dataset.tone = d.platform || seconds >= EARLY_SECONDS ? 'line' : seconds >= 10 ? 'caution' : 'danger';
    text(el('station-time'), seconds === 0 ? 'Late' : formatTime(seconds));
  }
  text(el('limit'), d.limit);
  text(el('speed'), d.speedText);
  text(el('traction'), d.traction);
  el('needle').setAttribute('stroke-dasharray', `${d.mph * 1.25} 100`);
  hud.classList.toggle('fast', d.overspeeding);
  const nextLimit = d.nextLimit;
  const preview = el('slow');
  preview.hidden = !nextLimit;
  if (nextLimit) {
    const percent = nextLimit.remaining * 100;
    text(el('next-limit'), nextLimit.mph);
    el('limit-progress').setAttribute('stroke-dasharray', `${percent} 100`);
    preview.dataset.tone = percent <= 25 ? 'danger' : 'caution';
    preview.setAttribute('aria-valuenow', Math.ceil(percent));
    preview.setAttribute('aria-valuetext', `${nextLimit.mph} mph in ${feet(nextLimit.distance)}`);
  }
  guide.hidden = d.platform;
  door.hidden = !d.platform;
  if (d.platform) {
    approach = null;
    aheadToast.hidden = true;
    door.disabled = !['closed', 'ready'].includes(d.doors);
    text(door.querySelector('span'), { closed: 'Open Doors', opening: 'Opening…',
      boarding: d.plan?.board.length ? 'Boarding…' : 'Unloading…', ready: 'Close Doors', closing: 'Closing…' }[d.doors]);
  } else drawApproach(d);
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
}

function drawApproach(d) {
  const { leg, red } = d;
  const end = red ? leg.stopAt : leg.end;
  if (approach?.end !== end) {
    // Start a fresh approach when a signal clears, even partway through a leg.
    approach = { end, distance: d.target, toastUntil: 0 };
    hud.classList.toggle('hazard', red);
    text(aheadToast, !red ? 'Platform Ahead' : leg.hazard === 'work' ? 'Work Truck Ahead' : 'Intersection Ahead');
  }
  const progress = clamp(red && d.holdTime ? d.holdTime / SIGNAL_HOLD : 1 - d.target / approach.distance, 0, 1);
  el('progress').style.width = `${progress * 100}%`;
  guide.setAttribute('aria-valuenow', Math.floor(progress * 100));
  if (progress >= .5 && !approach.toastUntil) {
    approach.toastUntil = d.time + TOAST_SECONDS;
    aheadToast.hidden = hud.hidden;
  }
  if (d.time >= approach.toastUntil) aheadToast.hidden = true;
}

function showScoreChange({ change, text: reason, total }) {
  const gain = change > 0, tile = el('points').parentElement;
  scoreUntil = drive.time + 2.5;
  tile.classList.toggle('gain', gain);
  tile.classList.toggle('loss', !gain);
  scoreToast.dataset.tone = gain ? 'plus' : 'minus';
  text(el('points'), total);
  text(el('toast-total'), total);
  text(el('toast-change'), `${gain ? '+' : '−'}${Math.abs(change)}  ${reason}`);
  scoreToast.hidden = false;
}

function toast(message, isCameraHint = false) {
  text(el('toast'), message);
  toastUntil = drive.time + TOAST_SECONDS;
  cameraHint = isCameraHint;
}

function cycleCamera() {
  camera((view.mode + 1) % CAMERAS.length);
}

function camera(mode) {
  recenter.hidden = true;
  view.setCamera(mode, terrainAt(route, drive.s).station?.side ?? drive.stop.side);
  text(el('view-name'), CAMERAS[mode]);
  if (mode === 3) toast('Drag to orbit · pinch or scroll to zoom', true);
  else if (mode === 2) toast('Drag to look around the cabin', true);
  else if (cameraHint) toastUntil = 0;
}

function audioUI() {
  for (const button of all('[data-audio]')) {
    const desc = sound.enabled ? 'Mute Audio' : 'Enable Audio';
    button.title = desc;
    button.querySelector('use').setAttribute('href', sound.enabled ? '#sound' : '#mute');
    if (button.hasAttribute('aria-pressed')) button.setAttribute('aria-pressed', sound.enabled);
    else button.setAttribute('aria-label', desc);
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
  // iOS can show the magnifier on a tap followed by a hold even with
  // user-select disabled. Pointer events still drive the pedal.
  button.addEventListener('touchstart', event => {
    if (event.cancelable) event.preventDefault();
  }, { passive: false });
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

function bindPedalTaps() {
  // Multi-touch can suppress the normal click. Remember which HUD buttons
  // overlapped a pedal press, even if the pedal finger lifts first.
  hud.addEventListener('touchstart', event => {
    if (event.touches.length < 2 || !playing()) return;
    const fingers = Array.from(event.touches);
    if (!fingers.some(t => t.target.closest('.pedal'))) return;
    for (const touch of fingers) {
      const button = touch.target.closest('#hud button:enabled:not(.pedal)');
      if (button) pedalTaps.set(touch.identifier, button);
    }
  }, { passive: true });
  hud.ontouchend = hud.ontouchcancel = event => {
    for (const touch of event.changedTouches) {
      const button = pedalTaps.get(touch.identifier);
      if (!button) continue;
      pedalTaps.delete(touch.identifier);
      if (event.type === 'touchcancel') continue;
      if (event.cancelable) event.preventDefault();
      if (playing() && button.contains(document.elementFromPoint(touch.clientX, touch.clientY))) button.click();
    }
  };
}

const keys = {
  Space: 'power', KeyW: 'power', ArrowUp: 'power',
  Backspace: 'brake', KeyS: 'brake', ArrowDown: 'brake'
};
const touches = new Map();
function wireControls(start) {
  // Recover after an OS interruption or when opening a run link without a gesture.
  const retryAudio = () => {
    if (playing() && sound.needsResume) sound.unlock();
  };
  for (const type of ['touchend', 'click', 'keydown'])
    document.addEventListener(type, retryAudio, { passive: true });
  document.addEventListener('dragstart', e => {
    if (e.composedPath().some(node => node instanceof HTMLButtonElement)) e.preventDefault();
  });
  all('.mode-card').forEach(button => button.onclick = () => openSetup(button.dataset.mode));
  el('close-setup').onclick = () => setup.close();
  el('start').onclick = () => {
    const training = setup.dataset.mode === 'practice';
    const difficulty = setup.querySelector('[data-difficulty][aria-pressed="true"]').dataset.difficulty;
    start(training, training ? trainingOrigin.selectedIndex : 0, difficulty);
  };
  el('again').onclick = () => start(drive.training, drive.origin, drive.difficulty);
  all('[data-difficulty]').forEach(button => button.onclick = () => selectDifficulty(button.dataset.difficulty));
  all('[data-line]').forEach(button => {
    button.onclick = () => {
      const line = Number(button.dataset.line);
      if (line !== route.line) selectRoute(line);
    };
  });
  all('[data-terminal]').forEach(button => {
    button.onclick = () => {
      const reverse = button.dataset.terminal === 'other';
      if (reverse !== route.reverse) selectRoute(route.line, reverse);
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
  document.addEventListener('fullscreenchange', () => {
    el('map-panel').querySelector('[data-full]').setAttribute('aria-pressed', !!document.fullscreenElement);
  });
  all('[data-help]').forEach(b => b.onclick = () => showPage('help'));
  all('[data-home]').forEach(b => b.onclick = home);
  el('resume').onclick = el('map-done').onclick = el('dismiss').onclick = el('understood').onclick = dismiss;
  el('map-button').onclick = () => showPage('map');
  all('[data-filter]').forEach(button => button.onclick = () => showMap(button.dataset.filter));
  el('pause-btn').onclick = () => showPage('pause');
  el('view-button').onclick = cycleCamera;
  recenter.onclick = () => camera(0);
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
  bindPedal(power, 'power');
  bindPedal(brake, 'brake');
  bindPedalTaps();
  window.addEventListener('keydown', e => {
    if (!el('loading').hidden || e.altKey || e.ctrlKey || e.metaKey || e.target === trainingOrigin) return;
    if (!drive && e.code === 'KeyM' && !e.repeat && (!panel.open || page === 'map')) {
      if (panel.open) dismiss();
      else showPage('map');
      return;
    }
    if (panel.open) return;
    if (!drive) {
      if (e.repeat) return;
      if (e.code === 'Digit1' || e.code === 'Digit2') {
        if (!setup.open) openSetup('main');
        setup.querySelector(`[data-line="${e.code.at(-1)}"]`).click();
      }
      if (e.code === 'Enter' && !e.target.closest('button')) {
        if (setup.open) el('start').click();
        else openSetup('main');
      }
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
    else if (code === 'KeyC') cycleCamera();
    else if (/^Digit[1-9]$/.test(code) && Number(code.at(-1)) <= CAMERAS.length) camera(Number(code.at(-1)) - 1);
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

function notice(message) {
  el('notice').hidden = false;
  text(el('notice'), message);
}

function initializeView(View, assets) {
  sound.announcements = assets.announcements;
  // Don't leave a live, unmonitored WebGL context waiting for image decoding.
  const gl = canvas.getContext('webgl2', { antialias: true });
  if (!gl) throw new Error('WebGL 2 is required. Use a current browser with hardware acceleration enabled.');
  if (scene !== canvas) {
    canvas.id = 'scene';
    canvas.setAttribute('aria-label', '3D light rail simulation');
    scene.replaceWith(canvas);
  }
  view = new View(canvas, gl, assets);
  map.aerial = assets.aerial;
  map.stationBlocks = assets.stationBlocks;
  if (!el('download-data').hasAttribute('href')) {
    const data = { ...basemap, stationBlocks:assets.stationBlocks, landmarks };
    el('download-data').href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
  }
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
}

export function initialize(loadGame, site) {
  const loading = el('loading');
  let gameLoad, pendingRun;
  map = new RailMap(el('route-map'), focusStation, { loadDetails: site?.loadDetails });

  async function openGame(run) {
    pendingRun = run;
    try {
      if (!view) {
        el('home').hidden = true;
        loading.hidden = false;
        const { View, assets } = await (gameLoad ??= loadGame());
        // Back can cancel a launch while the game is downloading.
        if (pendingRun !== run) return;
        initializeView(View, assets);
      }
      if (run) startRun(run);
      else {
        selectRoute(1);
        el('home').hidden = false;
      }
    } catch (error) {
      if (!view) gameLoad = null;
      if (pendingRun !== run) return;
      sound.setPaused(true);
      notice(`Could not start Link Simulator. ${error.message || 'Game assets failed to load.'} Reload the page to try again.`);
    } finally {
      if (pendingRun === run) {
        pendingRun = null;
        loading.hidden = true;
      }
    }
  }

  function start(training, origin, difficulty) {
    if (!loading.hidden) return;
    // Keep the AudioContext created by this tap alive through the first 3D load.
    sound.unlock();
    setup.close();
    if (site && !drive) {
      site.trackLaunch(route.line, training);
      const options = new URLSearchParams({ line:route.line, reverse:+route.reverse, origin,
        training:+training, muted:+!sound.enabled });
      if (!training) options.set('difficulty', difficulty);
      const url = `${location.protocol === 'file:' ? '' : 'Link-Driver.html'}#${options}`;
      if (history.state?.inGame) history.replaceState({ inGame: true }, '', url);
      else history.pushState({ inGame: true }, '', url);
    }
    openGame({ training, origin, difficulty });
  }

  function openLocation() {
    const options = new URLSearchParams(location.hash.slice(1));
    const line = Number(options.get('line')), origin = Number(options.get('origin'));
    setup.close();
    if ((line===1 || line===2) && Number.isInteger(origin) && origin>=0 && origin<lines[line].stops.length-1) {
      sound.enabled = options.get('muted')!=='1';
      audioUI();
      selectRoute(line, options.get('reverse')==='1');
      openGame({ training:options.get('training')==='1', origin, difficulty:options.get('difficulty') ?? undefined });
    } else if (site) {
      pendingRun = null;
      if (!view) el('notice').hidden = true;
      loading.hidden = true;
      home();
    } else openGame();
  }

  wireControls(start);
  if (site) {
    selectRoute(1);
    window.addEventListener('popstate', openLocation);
  }
  if (!site || location.hash) openLocation();
}
