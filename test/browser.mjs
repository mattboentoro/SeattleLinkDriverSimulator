import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import cues from '../src/announcement-cues.json' with { type: 'json' };

const url = pathToFileURL(resolve(process.argv[2] || 'dist/Link-Driver.html')).href;
const browser = await chromium.launch({ channel: 'chrome' });
const errors = [];
const mainGame = '.mode-card[data-mode="main"]', practice = '.mode-card[data-mode="practice"]';
const pauseHome = '.pause-actions [data-home]', currentStop = '#stop-list .current .stop-name';

// Hold one decoded image past the page load event, even on a warm cache.
function delayGameImage() {
  const decode = HTMLImageElement.prototype.decode;
  HTMLImageElement.prototype.decode = async function () {
    HTMLImageElement.prototype.decode = decode;
    await decode.call(this);
    await new Promise(resolve => { window.releaseImage = resolve; });
  };
}

async function launchFromMenu() {
  const page = await browser.newPage({viewport:{width:779,height:813},hasTouch:true,isMobile:true});
  const menu = pathToFileURL(resolve('dist/site/index.html')).href;
  const requests = [], analytics = [];
  await page.exposeFunction('captureAnalytics', (...args) => { analytics.push(args); });
  await page.addInitScript(() => {
    if (location.pathname.endsWith('/index.html')) window.gtag = window.captureAnalytics;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop) window.trainAudio = this.context;
      else window.voiceAudio = this.context;
      return start.apply(this, args);
    };
    // Observe the context before the Start click finishes bubbling.
    document.addEventListener('click', e => {
      if (e.target.closest('#start')) window.tapAudio = window.trainAudio;
    });
  });
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',request=>{
    if (request.url().startsWith('file:')) requests.push(new URL(request.url()).pathname.split('/').at(-1));
    if (/^https?:/.test(request.url())) errors.push(request.url());
  });
  await page.goto(menu);
  assert.ok(await page.isVisible('#home') && await page.isHidden('#loading'));
  // Chrome may request the tab icon before or after the first menu paint.
  assert.deepEqual(requests.filter(file => file !== 'favicon.png'), ['index.html','menu-tablet.webp']);
  assert.ok(await page.isHidden('#map-button'));
  const startGap = selector => page.locator(selector).evaluate(control =>
    document.getElementById('start').getBoundingClientRect().top - control.getBoundingClientRect().bottom);
  await page.keyboard.press('Enter');
  assert.equal(await page.textContent('#setup-title'),'Main Game');
  assert.ok(await page.isVisible('#setup') && await page.isHidden('#training-origin'));
  const difficulty = page.getByRole('group', { name: 'Difficulty' });
  const selectedLevel = () => difficulty.getByRole('button', { pressed: true }).innerText();
  assert.equal(await selectedLevel(), 'Medium');
  const mainGap = await startGap('#difficulty .segments');
  await difficulty.getByRole('button', { name: 'Hard' }).click();
  await page.keyboard.press('m');
  assert.ok(await page.isVisible('#map-panel'));
  assert.ok(await page.isHidden('#resume') && await page.isHidden('#map-note'));
  assert.ok(await page.isHidden('#download-data'));
  await page.click('#map-credits summary');
  assert.ok(await page.isVisible('#download-data'));
  assert.equal(await page.getAttribute('#download-data','href'),'Link-Driver-map.json');
  assert.ok(!requests.includes('station-blocks.js'));
  await page.locator('#stop-list button').filter({hasText:'Stadium'}).click();
  await page.waitForFunction(()=>window.stationBlocks?.tiles.length>0);
  assert.ok(await page.isVisible('#map-panel') && await page.isHidden('#select-station'));
  await page.keyboard.press('Escape');
  assert.ok(await page.isHidden('#panel') && await page.isVisible('#setup'));
  assert.equal(await selectedLevel(), 'Hard');
  await page.click('#close-setup');
  await page.click('#home [data-help]');
  assert.equal(await page.locator('#help-panel a[download]').count(), 0);
  await page.click('#understood');
  await page.click(practice);
  assert.ok(await page.isHidden('#difficulty'));
  assert.equal(await startGap('#training-origin'),mainGap);
  await page.click('[data-terminal="other"]');
  await page.selectOption('#training-origin',{label:'Stadium'});
  await page.locator('#setup').getByRole('button',{name:'Route Map',exact:true}).click();
  assert.ok(await page.isHidden('#download-data'));
  assert.doesNotMatch(await page.innerText('#map-panel'), /\d+ Stations|zoom in|starting station/i);
  assert.equal(await page.textContent(currentStop), 'Stadium');
  await page.click('[data-filter="2"]');
  assert.equal(await page.locator('#stop-list .current').count(), 0);
  await page.locator('#stop-list .stop').filter({hasText:'Judkins Park'}).click();
  assert.equal(await page.textContent(currentStop), 'Judkins Park');
  assert.equal(await page.innerText('#stop-list .current #select-station'), 'Select');
  await page.click('#map-done');
  assert.equal(await page.textContent('#training-origin option:checked'), 'Stadium');
  assert.equal(await page.getAttribute('[data-line="1"]','aria-pressed'), 'true');
  // Stadium and Judkins Park share stop code 54, but are on different branches.
  await page.click('#map-button');
  await page.locator('#stop-list button').filter({hasText:'Judkins Park'}).click();
  assert.ok(await page.isVisible('#panel'));
  assert.equal(await page.textContent('#training-origin option:checked'), 'Stadium');
  await page.click('#select-station');
  assert.ok(await page.isHidden('#panel') && await page.isVisible('#setup'));
  assert.equal(await page.textContent('#setup-title'),'Practice Mode');
  assert.equal(await page.getAttribute('[data-line="2"]','aria-pressed'), 'true');
  assert.equal(await page.getAttribute('[data-terminal="other"]','aria-pressed'), 'true');
  assert.equal(await page.locator('#training-origin option:checked').textContent(),'Judkins Park');
  assert.ok(!requests.includes('Link-Driver.js') && !requests.includes('Link-Driver.html'));
  assert.deepEqual(analytics, []);
  await page.evaluate(delayGameImage);
  await page.tap('#start');
  await page.waitForFunction(()=>!!window.releaseImage);
  assert.ok(await page.isVisible('#loading') && await page.isHidden('#home'));
  assert.ok(await page.evaluate(() => !!window.tapAudio && !window.voiceAudio), 'Unlock during Start, before assets finish');
  await page.waitForFunction(() => window.tapAudio.currentTime > 0);
  await page.evaluate(()=>window.releaseImage());
  await page.waitForSelector('#hud:visible, #notice:visible');
  assert.ok(await page.isVisible('#hud'),await page.textContent('#notice'));
  assert.equal(await page.textContent('#station'),'Judkins Park');
  assert.equal(await page.textContent('#stop-count'),'12 / 26');
  assert.equal(await page.textContent('#run-line'),'2');
  assert.ok(await page.isHidden('#points') && await page.isHidden('#loading'));
  assert.deepEqual(analytics, [['event', 'play_click', { route_id: '2', game_mode: 'practice' }]]);
  assert.ok(await page.evaluate(() => window.voiceAudio === window.tapAudio && window.tapAudio.state === 'running'),
    'The first announcement must use the context unlocked by Start');
  await page.click('#pause-btn');
  assert.equal(await page.textContent('#pause-line'),'2');
  assert.equal(await page.textContent('#direction'),'To Lynnwood City Center');
  assert.ok(await page.locator('#stop-list .before').evaluateAll(rows =>
    rows.length === 11 && rows.every(row => row.style.getPropertyValue('--trip-end') === '100%')));
  await page.goBack();
  await page.waitForSelector('#home:visible');
  assert.equal(page.url(),menu);
  assert.ok(await page.isHidden('#setup') && await page.isHidden('#loading'));
  await page.tap('#home .tools [data-audio]');
  await page.evaluate(() => { window.voiceAudio = null; });
  await page.click(mainGame);
  await page.click('[data-line="1"]');
  assert.ok(await page.isHidden('#training-origin'));
  assert.equal(await page.textContent('#start span'),'Start Main Game');
  await difficulty.getByRole('button', { name: 'Easy' }).click();
  await page.tap('#start');
  assert.equal(new URLSearchParams(new URL(page.url()).hash.slice(1)).get('difficulty'), 'easy');
  await page.waitForSelector('#station-timer:visible');
  assert.equal(await page.textContent('#station-time'), '1:30');
  assert.equal(await page.locator('#hud [data-audio]').getAttribute('aria-label'),'Enable Audio');
  assert.equal(await page.evaluate(() => window.voiceAudio), null, 'Respect an explicit mute on the next run');
  assert.equal(requests.filter(file => file === 'Link-Driver.js').length, 1);
  assert.ok(!requests.includes('Link-Driver.html'));
  assert.deepEqual(analytics, [
    ['event', 'play_click', { route_id: '2', game_mode: 'practice' }],
    ['event', 'play_click', { route_id: '1', game_mode: 'main' }]
  ]);
  await page.close();
}

async function play(mobile) {
  const viewport = mobile ? { width: 390, height: 844 } : { width: 1280, height: 768 };
  const page = await browser.newPage({ viewport, hasTouch: mobile, isMobile: mobile });
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => { if (/^https?:/.test(r.url())) errors.push(r.url()); });
  page.on('console', m => {
    if (m.type() === 'error' || m.text().includes('INVALID_OPERATION')) errors.push(m.text().slice(0, 200));
  });
  const click = selector => mobile ? page.tap(selector) : page.click(selector);
  const get = selector => page.locator(selector).textContent();
  const screenshot = async file => {
    if (!process.env.CAPTURE) return;
    await page.screenshot({ path: resolve('dist', `${mobile ? 'mobile' : 'wide'}-${file}.png`) });
  };
  // Observe the Web Audio schedule without replacing the decoder or speakers.
  await page.addInitScript(mobile => {
    // Chrome has Web Audio but may not expose the iPhone audio session API.
    if (mobile && !navigator.audioSession)
      Object.defineProperty(navigator, 'audioSession', { value: { type: 'auto' } });
    const stop = OscillatorNode.prototype.stop, start = AudioBufferSourceNode.prototype.start;
    window.doorClips = [];
    OscillatorNode.prototype.stop = function (when) {
      if (this.type === 'custom' && when > this.context.currentTime) {
        window.gameAudio = this.context;
        window.lastCall = { end: when, clips: [] };
      }
      return stop.apply(this, arguments);
    };
    AudioBufferSourceNode.prototype.start = function (when, offset, duration) {
      if (!this.loop) {
        if (when <= this.context.currentTime) window.doorClips.push([offset, duration]);
        else window.lastCall?.clips.push([when, offset, duration]);
      }
      return start.apply(this, arguments);
    };
  }, mobile);
  const checkAnnouncement = async (...phrases) => {
    const call = await page.evaluate(() => window.lastCall);
    assert.ok(call, 'Missing announcement chime');
    assert.equal(call.clips.length, phrases.length);
    let earliest = call.end;
    for (const [i, [when, offset, duration]] of call.clips.entries()) {
      assert.ok(when >= earliest, `Overlapping announcement: ${phrases[i]}`);
      assert.deepEqual([offset, duration], cues[phrases[i]]);
      earliest = when + duration;
    }
  };
  await page.addInitScript(delayGameImage);
  await page.goto(url);
  await page.waitForFunction(() => !!window.releaseImage);
  assert.ok(await page.isVisible('#loading'));
  assert.ok(await page.isHidden('#home'));
  await screenshot('loading');
  await page.keyboard.press('Enter');
  await page.keyboard.press('m');
  assert.ok(await page.isHidden('#hud') && await page.isHidden('#panel'));
  await page.evaluate(() => window.releaseImage());
  await page.waitForSelector('#home:visible, #notice:visible');
  assert.ok(await page.isVisible(mainGame) && await page.isVisible(practice), await get('#notice'));
  assert.ok(await page.isHidden('#loading'));
  assert.ok(await page.evaluate(() => ['Highway Gothic', 'Inter', 'Barlow', 'Noto Sans Condensed'].every(name =>
    [...document.fonts].some(face => face.family.includes(name) && face.status === 'loaded'))));
  assert.ok(await page.isHidden('#setup'));
  const origin = page.locator('#training-origin'), visibility = page.locator('#hud-toggle');
  const scoreToast = page.locator('#score-toast'), timer = page.locator('#station-timer');
  const training = page.locator('.subrow [data-training]');
  const checkToast = async selector => {
    const toast = page.locator(selector);
    await toast.waitFor();
    const { centered, text } = await toast.evaluate(el => {
      const { left, top, width } = el.getBoundingClientRect();
      const inset = parseFloat(getComputedStyle(document.querySelector('.flight')).marginTop);
      const centered = Math.abs(left + width / 2 - innerWidth / 2) < 1 && Math.abs(top - inset) < 1 &&
        getComputedStyle(el).pointerEvents === 'none';
      return { centered, text: el.innerText };
    });
    assert.ok(centered, `${selector} should overlay the top center without blocking controls`);
    return text;
  };
  const timerStyle = () => page.evaluate(() => {
    const pill = document.getElementById('station-timer');
    const { fontSize, backgroundColor, color } = getComputedStyle(pill);
    return { visible: !!pill.offsetWidth, fontSize, backgroundColor, color };
  });
  assert.ok(await origin.isHidden());
  await screenshot('home');
  const north = 'Lynnwood City Center', far = mobile ? 'Downtown Redmond' : 'Federal Way Downtown';
  for (const [end, start, destination] of [['other', far, north], ['north', north, far]]) {
    await click(mainGame);
    if (mobile && end === 'other') await click('[data-line="2"]');
    assert.ok(await origin.isHidden());
    const button = `[data-terminal="${end}"]`;
    assert.equal(await get(button), end === 'other' ? 'Northbound' : mobile ? 'Eastbound' : 'Southbound');
    await click(button);
    assert.equal(await page.getAttribute(button, 'aria-pressed'), 'true');
    await click(`[data-difficulty="${end === 'other' ? 'easy' : 'medium'}"]`);
    if (end === 'other') await screenshot('main-setup');
    await click('#start');
    assert.equal(await get('#station'), start);
    assert.equal(await timer.innerText(), end === 'other' ? '1:30' : '1:00');
    if (mobile && end === 'other') {
      assert.equal(await page.evaluate(() => navigator.audioSession.type), 'playback');
      // Reproduce a stopped audio clock even when Chrome allows autoplay on this machine.
      const stoppedAt = await page.evaluate(async () => {
        await window.gameAudio.suspend();
        return window.gameAudio.currentTime;
      });
      assert.equal(await page.getByText('Tap for sound', { exact:true }).count(), 0);
      await page.tap('#scene');
      await page.waitForFunction(t => window.gameAudio.currentTime > t, stoppedAt);
    }
    await click('#view-button');
    assert.equal(await get('#view-name'), 'Chase');
    await screenshot(`elevated-${end}`);
    if (mobile && end === 'other') {
      // Mobile Chrome can suppress tap zoom on a responsive page even without a touch policy.
      const surfaces = page.locator('#home, #setup, #panel, #stop-list, #view-name');
      assert.ok(await surfaces.evaluateAll(nodes => nodes.every(el => getComputedStyle(el).touchAction === 'manipulation')),
        'Disable tap zoom without blocking scrolling or pinch zoom');
      const label = await page.locator('#view-name').boundingBox();
      const scale = await page.evaluate(() => visualViewport.scale);
      for (let i = 0; i < 3; i++) await page.touchscreen.tap(label.x + label.width / 2, label.y + label.height / 2);
      assert.equal(await get('#view-name'), 'Driver', 'Each tap should cycle the camera');
      assert.equal(await page.evaluate(() => visualViewport.scale), scale);
    }
    const card = await page.locator('#stations').boundingBox();
    const x = card.x + card.width / 2, y = card.y + card.height / 2;
    if (mobile) await page.touchscreen.tap(x, y);
    else await page.mouse.click(x, y);
    assert.ok(await page.isHidden('#panel'), 'The station card is informational');
    await page.keyboard.press('m');
    assert.ok(await page.isHidden('#panel'), 'The standalone map is only available before a run');
    await click('#pause-btn');
    assert.equal(await get('#panel-title'), 'Game Paused');
    if (mobile) assert.equal(await page.evaluate(() => navigator.audioSession.type), 'auto');
    assert.equal(await get('#direction'), `To ${destination}`);
    assert.equal(await get(currentStop), start);
    assert.ok(await page.isHidden('#map-filters') && await page.isHidden('#map-done'));
    assert.equal(await page.locator('#stop-list .stop').count(), mobile ? 26 : 27);
    assert.equal(await get('#stop-list > :last-child .stop-name'), destination);
    await click('#dismiss');
    await click('#pause-btn');
    await click(pauseHome);
  }
  await click(mainGame);
  await click('#map-button');
  const stationNames = () => page.locator('#stop-list .stop-name').allTextContents();
  const legend = () => page.locator('#map-panel .legend span').allTextContents();
  const network = await stationNames();
  assert.deepEqual(await legend(), ['1 Line', '2 Line']);
  assert.equal(network.length, 39);
  assert.equal(new Set(network).size, 39);
  assert.ok(network.includes("Int'l District / Chinatown") && network.includes("Tukwila Int'l Blvd"));
  assert.equal(await page.getAttribute('[data-filter="all"]', 'aria-pressed'), 'true');
  const shared = page.locator('#stop-list button').first();
  assert.deepEqual(await shared.locator('.badge').allTextContents(), ['1', '2']);
  const gestures = await shared.locator(':scope > span:not(.pin)').evaluate(label => {
    const selection = getSelection();
    selection.selectAllChildren(label);
    const selected = selection.toString();
    selection.removeAllRanges();
    const drag = new DragEvent('dragstart', { bubbles:true, cancelable:true });
    return { selected, canDrag:label.dispatchEvent(drag) };
  });
  assert.deepEqual(gestures, { selected:'', canDrag:false });
  assert.ok(await shared.evaluate(row => {
    const name = row.querySelector('span:not(.pin)').getBoundingClientRect();
    const [one, two] = [...row.querySelectorAll('.badge')].map(el => el.getBoundingClientRect());
    return one.top >= name.bottom && one.left === name.left && one.top === two.top &&
      one.right < two.left && one.height <= name.height && two.height <= name.height;
  }));
  assert.doesNotMatch(await page.innerText('#map-panel'), /Seattle|Landmark|Elevated|At grade|Underground|Open cut/i);
  await screenshot('route');
  const filtersAtLeft = () => page.locator('#map-filters').evaluate(filters =>
    filters.getBoundingClientRect().left === document.querySelector('.atlas').getBoundingClientRect().left);
  assert.ok(await filtersAtLeft());
  if (mobile) {
    await page.setViewportSize({ width: 480, height: 320 });
    assert.ok(await filtersAtLeft());
    await page.setViewportSize(viewport);
  }
  await click('#stop-list > :last-child .stop');
  assert.ok((await get('#stop-list .current')).startsWith('Downtown Redmond'));
  assert.deepEqual(await stationNames(), network);
  for (const [line, count, terminal] of [[1, 27, 'Federal Way Downtown'], [2, 26, 'Downtown Redmond']]) {
    await click(`[data-filter="${line}"]`);
    const names = await stationNames();
    assert.equal(names.length, count);
    assert.equal(names[0], north);
    assert.equal(names.at(-1), terminal);
    assert.deepEqual(await legend(), [`${line} Line`]);
    assert.ok(await page.locator('#stop-list .pin').evaluateAll(pins =>
      pins.every(pin => getComputedStyle(pin).borderColor === getComputedStyle(pins[0]).borderColor)));
    assert.ok(names.includes(line === 1 ? 'Stadium' : 'Judkins Park'));
    assert.ok(!names.includes(line === 1 ? 'Judkins Park' : 'Stadium'));
  }
  await click('[data-filter="all"]');
  assert.deepEqual(await stationNames(), network);
  await click('#zoom-in');
  await click('#zoom-fit');
  const station = mobile ? 'Bellevue Downtown' : 'Beacon Hill';
  const stop = page.locator('#stop-list button').filter({ hasText: station });
  if (mobile) await stop.tap();
  else await stop.click();
  assert.ok((await get('#stop-list .current')).startsWith(station));
  await screenshot('station-map');
  await click('#map-done');
  assert.ok(await page.isVisible('#setup'));
  assert.equal(await page.getAttribute('[data-terminal="north"]', 'aria-pressed'), 'true');
  assert.equal(await page.getAttribute('[data-line][aria-pressed=true]', 'data-line'), mobile ? '2' : '1');
  await click('#start');
  assert.equal(await get('#station'), north);
  await checkAnnouncement(north, `${mobile ? 2 : 1} Line to ${far}`);
  assert.equal(await get('#stage'), 'At Station');
  assert.equal(await get('#stop-count'), `1 / ${mobile ? 26 : 27}`);
  assert.ok(await training.isHidden());
  assert.equal(await timer.innerText(), '1:00');
  const preview = await timerStyle();
  assert.equal(await timer.getAttribute('data-tone'), 'line');
  assert.notEqual(preview.backgroundColor, await page.locator('#run-line').evaluate(el => getComputedStyle(el).backgroundColor));
  await page.mouse.move(viewport.width / 2, 3);
  if (mobile) {
    await page.keyboard.press('h');
    assert.ok(await visibility.isHidden() && await page.isVisible('#hud'));
  } else {
    await visibility.click();
    await page.mouse.move(viewport.width / 2, viewport.height / 2);
    assert.ok(await page.isHidden('#hud') && await visibility.isHidden() && await scoreToast.isHidden() && await timer.isHidden());
    await page.keyboard.press('h');
    assert.ok(await page.isVisible('#hud'));
  }
  assert.ok(await page.isVisible('#door') && await page.isHidden('#guide'));
  await screenshot('platform');
  const noticeTop = () => page.locator('#notices').evaluate(el => el.getBoundingClientRect().top);
  const beforeBoarding = await noticeTop();
  await click('#door');
  await page.waitForFunction(() => Number(document.querySelector('#onboard').textContent) > 3);
  assert.ok(await page.isVisible('#door-monitor') && await page.isHidden('#guide'));
  assert.equal(await noticeTop(), beforeBoarding, 'The door camera must not push toasts down');
  assert.equal(await timer.innerText(), '1:00');
  const hudLayout = async () => {
    const layout = await page.evaluate(() => {
      const box = selector => document.querySelector(selector).getBoundingClientRect();
      const card = box('.route-inset'), name = box('#station'), progress = box('#stop-count');
      const dial = box('.dial'), limit = box('.speed-sign'), brake = box('#brake-btn'), power = box('#power-btn');
      const controls = [...document.querySelectorAll('.subrow > :not([hidden])')];
      const rects = controls.map(el => el.getBoundingClientRect());
      return {
        width: card.width, height: card.height,
        compact: Math.max(dial.height,brake.height,power.height) < innerWidth * .3 &&
          dial.right < limit.left && limit.right + 12 < brake.left && brake.right < power.left &&
          [brake,power].every(r => r.width >= 44 && r.height >= 44 && r.right <= innerWidth),
        fits: card.right < box('.stats').left && box('.stats').right <= innerWidth &&
          name.right < progress.left && name.height === progress.height && progress.right < card.right &&
          rects.every(r => r.top === rects[0].top && r.bottom < card.bottom && r.right < card.right),
        gaps: [rects[0].top - box('#stations').bottom, ...rects.slice(1).map((r, i) => r.left - rects[i].right)],
        sizes: controls.map((el, i) => [rects[i].height, parseFloat(getComputedStyle(el).fontSize)])
      };
    });
    assert.ok(layout.fits, 'Station, progress and controls must fit beside the score and pause button');
    assert.ok(layout.gaps[0] > 0 && layout.gaps.every(g => Math.abs(g - layout.gaps[0]) < .1));
    return layout;
  };
  const layout = await hudLayout();
  if (mobile) {
    assert.ok(await page.evaluate(() => document.querySelector('#view-button').getBoundingClientRect().bottom <
      document.querySelector('#door-monitor').getBoundingClientRect().top));
    await page.setViewportSize({ width: 320, height: 568 });
    const small = await hudLayout();
    assert.ok(small.compact && layout.compact, 'Portrait instruments and pedals should leave a gap and remain tappable');
    await page.setViewportSize({ width: 828, height: 408 });
    const landscape = await hudLayout();
    assert.ok(small.width < layout.width && layout.width < landscape.width);
    assert.ok(small.height < layout.height && layout.height < landscape.height);
    await page.setViewportSize({ width: 768, height: 1024 });
    const large = await hudLayout();
    assert.deepEqual(large.gaps, landscape.gaps);
    for (const [i, [height, font]] of landscape.sizes.entries())
      assert.ok(height < large.sizes[i][0] && font < large.sizes[i][1], 'Controls should shrink with the station card');
    await page.setViewportSize(viewport);
  }
  await screenshot('transfer');
  await click('#view-button');
  await click('#view-button');
  assert.equal(await get('#view-name'), 'Cabin');
  await checkToast('#toast');
  await page.waitForFunction(() => document.querySelector('#door').textContent.includes('Close'));
  await checkAnnouncement(`This is the ${mobile ? 2 : 1} Line to ${far}`);
  assert.ok(await page.isHidden('#guide'));
  assert.equal(await get('#onboard'), '16');
  await screenshot('riders');
  if (mobile) await click('#door');
  else {
    await page.keyboard.press('h');
    await page.keyboard.press('d');
  }
  await page.waitForFunction(() => document.querySelector('#points').textContent === '110');
  const reward = await checkToast('#score-toast');
  if (mobile) {
    assert.equal(reward, '+10 Station Served');
    assert.ok(await scoreToast.locator('.score').isHidden());
  } else {
    assert.ok(await page.isHidden('#hud'));
    assert.match(reward, /110\s*\+10\s+Station Served/);
    await page.keyboard.press('4');
    assert.ok(await scoreToast.isVisible() && await page.isHidden('#toast'));
    await screenshot('score-gain');
  }
  assert.deepEqual(await page.evaluate(() => window.doorClips), [cues['Doors opening'], cues['Doors closing']]);
  assert.equal(await get('#stage'), 'Next Station');
  assert.equal(await get('#stop-count'), `2 / ${mobile ? 26 : 27}`);
  const countdown = await timerStyle();
  assert.equal(countdown.visible, mobile, 'At departure the timer is visible only with controls shown');
  assert.equal(countdown.fontSize, preview.fontSize);
  assert.equal(countdown.backgroundColor, preview.backgroundColor);
  assert.equal(countdown.color, preview.color);
  if (!mobile) {
    await scoreToast.waitFor({state:'hidden'});
    assert.ok(await page.isHidden('#hud'));
    await page.keyboard.press('h');
  }
  assert.ok(await page.isHidden('#door') && await page.isHidden('#target'));
  const approach = page.locator('#guide');
  const trainAtTip = () => approach.evaluate(bar => {
    const fill = bar.querySelector('#progress').getBoundingClientRect();
    const train = bar.querySelector('svg').getBoundingClientRect();
    const nose = bar.querySelector('use').getBoundingClientRect();
    const center = box => box.top + box.height / 2;
    return train.width > 0 && train.left >= fill.left && Math.abs(nose.right - fill.right) < .1 &&
      Math.abs(center(train) - center(fill)) < .1 && train.bottom <= innerHeight &&
      train.top >= document.querySelector('.controller').getBoundingClientRect().bottom;
  });
  assert.ok(await approach.isVisible());
  assert.ok(await page.evaluate(() => {
    const style = selector => getComputedStyle(document.querySelector(selector));
    const line = style('#run-line').backgroundColor;
    const bar = document.querySelector('#guide').getBoundingClientRect();
    return style('#target').color === line && style('#progress').backgroundColor === line &&
      bar.width > innerWidth * .9 && bar.bottom <= innerHeight && bar.top > document.querySelector('.controller').getBoundingClientRect().bottom;
  }));
  for (const [code, name] of [['2', 'Chase'], ['4', 'Orbit'], ['5', 'Orbit'], ['c', 'Driver']]) {
    await page.keyboard.press(code);
    assert.equal(await get('#view-name'), name);
    await screenshot(name);
  }
  assert.equal(await page.locator('.controller button').count(), 2);
  const session = mobile ? await page.context().newCDPSession(page) : null;
  const touch = (type,touchPoints) => session.send('Input.dispatchTouchEvent', {type,touchPoints});
  const look = async (dx, dy) => {
    const { width, height } = page.viewportSize();
    const x = width / 2, y = height / 2;
    if (mobile) {
      await touch('touchStart',[{x,y}]);
      await touch('touchMove',[{x:x+dx,y:y+dy}]);
      await touch('touchEnd',[]);
    } else {
      await page.mouse.move(x,y);
      await page.mouse.down();
      await page.mouse.move(x+dx,y+dy);
      await page.mouse.up();
    }
  };
  const recenter = page.locator('#recenter');
  assert.ok(await recenter.isHidden());
  await look(68,0);
  await recenter.waitFor();
  assert.ok(await recenter.getByText('Recenter', { exact:true }).isVisible());
  const button = await recenter.boundingBox();
  assert.ok(Math.abs(button.x + button.width / 2 - viewport.width / 2) < 1 && button.y + button.height < (await approach.boundingBox()).y);
  // Dragging back by hand can leave a pixel of pan and tilt.
  await look(-67,1);
  await recenter.waitFor({state:'hidden'});
  if (mobile) await page.setViewportSize({ width: 828, height: 408 });
  await look(65,22);
  await recenter.waitFor();
  if (mobile) {
    const { x, y, width, height } = await recenter.boundingBox();
    assert.ok(await recenter.locator('span').isVisible());
    assert.ok(Math.abs(x + width / 2 - 414) < 1 && y + height < (await approach.boundingBox()).y);
  }
  await click('#recenter');
  await recenter.waitFor({state:'hidden'});
  if (mobile) await page.setViewportSize(viewport);
  await page.keyboard.press('3');
  await look(54,32);
  assert.ok(await recenter.isHidden());
  await page.keyboard.press('1');
  async function contact(selector, id) {
    const { x, y, width, height } = await page.locator(selector).boundingBox();
    return { id, x: x + width / 2, y: y + height / 2 };
  }
  async function pedal(name, down) {
    if (!mobile) {
      const key = name === 'power' ? 'Space' : 'Backspace';
      return down ? page.keyboard.down(key) : page.keyboard.up(key);
    }
    if (!down) return touch('touchEnd', []);
    const finger = await contact(`#${name}-btn`, 1);
    await touch('touchStart', [finger]);
    return finger;
  }
  async function tapWhileHolding(finger, selector) {
    const tap = await contact(selector, 2);
    await touch('touchStart', [finger, tap]);
    await touch('touchEnd', [tap]);
  }
  if (mobile) {
    // A tap followed by a hold can trigger the iOS loupe on the second touch.
    await page.locator('.controller').evaluate(controls => {
      window.pedalTouches = [];
      controls.addEventListener('touchstart', e => {
        window.pedalTouches.push([e.target.closest('button').id, e.defaultPrevented]);
      }, { passive:true });
    });
    await page.tap('#power-btn');
  }
  const powerFinger = await pedal('power', true);
  if (mobile) {
    await tapWhileHolding(powerFinger, '#view-button');
    assert.equal(await get('#view-name'), 'Chase');
  }
  await page.waitForFunction(() => parseInt(document.querySelector('#power-btn .percent').textContent) > 20);
  assert.equal(await get('#traction'), 'Power');
  assert.ok(await page.isVisible('#power-btn svg') && await page.isVisible('#power-btn .percent'));
  assert.equal(await page.isVisible('#power-btn kbd'), !mobile);
  const [brake, power] = await page.locator('.pedal').evaluateAll(buttons => buttons.map(button => {
    const { backgroundColor, backdropFilter, opacity } = getComputedStyle(button);
    return { backgroundColor, backdropFilter, opacity };
  }));
  assert.equal(brake.backdropFilter, 'none');
  assert.equal(brake.opacity, '1');
  assert.equal(power.opacity, '1');
  assert.notEqual(power.backgroundColor, brake.backgroundColor);
  await page.waitForFunction(() => Number(document.querySelector('#speed').textContent) >= 18);
  await checkAnnouncement('Next stop', 'Mountlake Terrace');
  assert.ok(await trainAtTip());
  assert.equal(await page.getByText(/^Next stop:/i).count(), 0);
  assert.equal(await get('#power-btn .percent'), '100%');
  await pedal('power', false);
  await page.waitForFunction(() => document.querySelector('#traction').textContent === 'Coast');
  if (mobile) await page.tap('#brake-btn');
  const brakeFinger = await pedal('brake', true);
  if (mobile) {
    await tapWhileHolding(brakeFinger, '#view-button');
    assert.equal(await get('#view-name'), 'Cabin');
  }
  await page.waitForFunction(() => parseInt(document.querySelector('#brake-btn .percent').textContent) >= 15);
  await pedal('brake', false);
  if (mobile) assert.deepEqual(await page.evaluate(() => window.pedalTouches), [
    ['power-btn', true], ['power-btn', true], ['brake-btn', true], ['brake-btn', true]
  ]);
  await page.waitForFunction(() => document.querySelector('#traction').textContent === 'Coast');
  assert.equal(await get('#points'), '110');
  assert.equal(await get('#brake-btn .percent'), '0%');
  await pedal('brake', true);
  await page.waitForSelector('#brake-btn.risk');
  await screenshot('braking');
  if (!mobile) await page.keyboard.press('h');
  await page.waitForFunction(() => document.querySelector('#points').textContent === '105');
  if (!mobile) {
    assert.ok(await scoreToast.isVisible() && await page.isHidden('#points'));
    assert.match(await scoreToast.innerText(), /^105\s*−5\s+Hard Breaking$/);
    await page.keyboard.press('h');
  }
  assert.ok(await page.isVisible('#points') && await scoreToast.isVisible() && await page.isHidden('#toast'));
  assert.ok(await scoreToast.locator('.score').isHidden());
  assert.equal(await scoreToast.innerText(), '−5 Hard Breaking');
  await screenshot('jolt');
  await page.waitForFunction(() => document.querySelector('#speed').textContent === '0');
  // Braking effort drops to zero at a stop, even with the control held.
  await page.waitForFunction(() => getComputedStyle(document.querySelector('#brake-btn')).backgroundColor ===
    getComputedStyle(document.querySelector('#power-btn')).backgroundColor);
  assert.ok(await page.isHidden('#brake-btn .percent'));
  await pedal('brake', false);
  assert.equal(await get('#points'), '105');
  assert.equal(page.url(), url);
  await click('#pause-btn');
  assert.ok(await page.isVisible('#route-map') && await page.isVisible('#resume'));
  assert.equal(await get('#stop-list .served'), north);
  assert.equal(await get(currentStop), 'Mountlake Terrace');
  assert.doesNotMatch(await page.innerText('#map-panel'), /\+10|points/i);
  await screenshot('pause');
  assert.ok(await page.evaluate(mobile => {
    const box = selector => document.querySelector(selector).getBoundingClientRect();
    const dialog = box('#panel:modal'), map = box('.atlas'), list = box('#stop-list');
    const audio = box('.settings [data-audio]'), full = box('.settings [data-full]');
    const help = box('.settings [data-help]'), home = box('.pause-actions [data-home]'), resume = box('#resume');
    return dialog.top > 0 && dialog.left > 0 && dialog.right < innerWidth && dialog.bottom < innerHeight &&
      map.bottom < help.top && help.top === audio.top && help.right < audio.left &&
      list.bottom < home.top && home.top === resume.top && home.right < resume.left && resume.bottom < dialog.bottom &&
      (mobile ? full.width === 0 && audio.bottom < list.top : map.right < list.left && map.top === list.top);
  }, mobile));
  const routeStrokes = await page.locator('#route-map').evaluate(canvas => {
    const c = canvas.getContext('2d'), stroke = c.stroke, dotted = [];
    const color = document.getElementById('map-panel').style.getPropertyValue('--line');
    c.stroke = function (...args) {
      // At overview zoom the route uses map units; pin outlines are only a few pixels wide.
      if (this.strokeStyle === color && this.lineWidth > 5) dotted.push(this.getLineDash().length > 0);
      stroke.apply(this, args);
    };
    document.getElementById('zoom-fit').click();
    c.stroke = stroke;
    return dotted;
  });
  assert.ok(routeStrokes.includes(true) && routeStrokes.includes(false), 'Show the route ahead and the traveled path');
  const sound = '.settings [data-audio]', full = '.settings [data-full]';
  await click(sound);
  assert.equal(await page.getAttribute(`${sound} use`, 'href'), '#mute');
  assert.equal(await page.getAttribute(sound, 'aria-pressed'), 'false');
  await click(sound);
  assert.equal(await page.getAttribute(sound, 'aria-pressed'), 'true');
  if (!mobile && await page.isVisible(full)) {
    await click(full);
    await page.waitForSelector(`${full}[aria-pressed="true"]`);
    await click(full);
    await page.waitForSelector(`${full}[aria-pressed="false"]`);
  }
  await click('.settings [data-help]');
  assert.equal(await page.isVisible('#help-panel .hud-hint'), !mobile);
  await click('#understood');
  assert.ok(await page.isVisible('#resume') && await page.isVisible('#route-map'));
  await click(pauseHome);
  await click(practice);
  assert.equal(await get('#start span'), 'Start Practice Run');
  assert.ok(await origin.isVisible());
  assert.equal(await origin.inputValue(), '0');
  if (mobile) {
    await page.setViewportSize({ width: 568, height: 320 });
    const [one,two] = await page.locator('.line').evaluateAll(lines => lines.map(el => el.getBoundingClientRect().toJSON()));
    assert.ok(one.right < two.left && one.top === two.top && one.width === two.width);
    assert.ok(await page.locator('#setup').evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight));
    await screenshot('compact-setup');
    await page.setViewportSize(viewport);
  }
  const choices = origin.locator('option');
  assert.equal(await choices.count(), mobile ? 25 : 26);
  assert.equal(await choices.first().textContent(), north);
  assert.ok(!(await choices.allTextContents()).includes(far));
  if (mobile) {
    await origin.selectOption({ label: 'International District/Chinatown' });
    await click('#start');
    assert.equal(await get('#station'), "Int'l District / Chinatown");
    assert.equal(await get('#stop-count'), '14 / 26');
    await click('#pause-btn');
    assert.equal(await get(currentStop), await get('#station'));
    await click('#resume');
    await page.keyboard.down('Space');
    await page.waitForFunction(() => Number(document.querySelector('#speed').textContent) >= 13);
    await page.keyboard.up('Space');
    await page.keyboard.down('Backspace');
    await page.getByText('Intersection Ahead', { exact: true }).waitFor();
    await checkToast('#target');
    assert.ok(Number(await approach.getAttribute('aria-valuenow')) >= 50);
    assert.ok(await trainAtTip());
    await page.waitForFunction(() => document.querySelector('#speed').textContent === '0');
    await page.keyboard.up('Backspace');
    await page.getByRole('progressbar', { name: 'Platform Ahead' }).waitFor();
    assert.ok(await page.isHidden('#toast') && await page.isHidden('#target'));
    const nextLimit = page.getByRole('progressbar', { name: 'Next speed limit' });
    assert.ok(await nextLimit.isHidden());
    await page.keyboard.down('Space');
    await nextLimit.waitFor();
    assert.equal(await nextLimit.getAttribute('data-tone'), 'caution');
    assert.match(await nextLimit.innerText(), /^25\s+NEXT$/);
    const limitBox = await page.locator('.speed-sign').boundingBox(), nextBox = await nextLimit.boundingBox();
    assert.ok(limitBox.width > nextBox.width && limitBox.y + limitBox.height < nextBox.y);
    assert.ok(await page.locator('.limit-stack :is(b,strong)').evaluateAll(labels =>
      labels.every(label => getComputedStyle(label).fontFamily.includes('Highway Gothic'))));
    await screenshot('next-limit');
    await page.keyboard.press('h');
    await page.waitForFunction(() => Number(document.querySelector('#guide').getAttribute('aria-valuenow')) >= 50);
    assert.ok(await approach.isHidden() && await page.isHidden('#target'));
    await page.keyboard.press('h');
    assert.ok(await approach.isVisible() && await page.isHidden('#target'));
    await page.waitForFunction(() => Number(document.querySelector('#slow').getAttribute('aria-valuenow')) <= 25);
    await page.keyboard.up('Space');
    assert.equal(await nextLimit.getAttribute('data-tone'), 'danger');
    await page.waitForFunction(() => document.querySelector('#limit').textContent === '25');
    await checkAnnouncement('Now entering', 'Judkins Park', 'Doors to my left');
    assert.ok(await nextLimit.isHidden(), 'Do not preview the increase to 55 mph');
    assert.ok(await page.isVisible('.speed-sign'));
    await click('#pause-btn');
    await click(pauseHome);
    await click(practice);
  }
  await click('[data-terminal="other"]');
  assert.equal(await choices.first().textContent(), far);
  assert.equal(await origin.inputValue(), '0');
  const penultimate = 'Mountlake Terrace';
  assert.equal(await choices.last().textContent(), penultimate);
  await origin.selectOption({ label: penultimate });
  await screenshot('training-menu');
  await click('#start');
  assert.equal(await get('#station'), penultimate);
  // A hardware keyboard still works in touch emulation, before any mouse movement.
  await page.keyboard.press('h');
  assert.ok(await page.isHidden('#hud') && await visibility.isHidden());
  await page.keyboard.press('h');
  assert.ok(await page.isVisible('#hud'));
  assert.equal(await training.innerText(), 'Training');
  const totalStops = mobile ? 26 : 27;
  assert.equal(await get('#stop-count'), `${totalStops - 1} / ${totalStops}`);
  const practicePills = (await hudLayout()).sizes;
  assert.equal(practicePills.length, 2);
  assert.deepEqual(practicePills[0], practicePills[1], 'Training and camera pills should match in height and font size');
  assert.ok(await timer.isHidden());
  assert.ok(await page.isHidden('#points'));
  assert.ok(await page.isHidden('#onboard'));
  assert.ok(await page.isEnabled('#power-btn'));
  await screenshot('training');
  if (!mobile) {
    await look(64,0);
    await recenter.waitFor();
    await page.mouse.move(viewport.width / 2, 3);
    await visibility.click();
    await page.mouse.move(viewport.width / 2, viewport.height / 2);
    assert.ok(await visibility.isHidden() && await page.isHidden('#hud') && await recenter.isHidden());
    await page.mouse.move(viewport.width / 2, viewport.height - 4);
    await recenter.waitFor();
    assert.ok(await recenter.locator('span').isVisible());
    assert.ok(await page.isHidden('#guide') && await page.isHidden('#stations'));
    await page.mouse.move(20, viewport.height - 4);
    await recenter.waitFor({state:'hidden'});
    await page.mouse.move(viewport.width / 2, viewport.height - 4);
    await recenter.click();
    await recenter.waitFor({state:'hidden'});
    await look(1,-1);
    await page.mouse.move(viewport.width / 2, viewport.height - 4);
    assert.ok(await recenter.isHidden(), 'Bottom hover must not reveal Recenter in a centered Driver view');
    assert.ok(await page.isHidden('#hud'));
    await page.keyboard.press('d');
    await page.waitForFunction(() => document.querySelector('#door span').textContent === 'Close Doors');
    assert.ok(await page.locator('#door-monitor').evaluate(el => el.hidden));
    await page.keyboard.press('h');
    await page.waitForSelector('#door-monitor:visible');
    await page.keyboard.press('d');
    await page.waitForSelector('#door-monitor', { state: 'hidden' });
    await page.keyboard.press('h');
    await page.keyboard.press('p');
    assert.ok(await page.isVisible('#map-panel'));
    await page.keyboard.press('Escape');
    assert.ok(await page.isHidden('#hud'));
    await screenshot('training-clean');
  }
  const departure = await pedal('power', true);
  await page.waitForFunction(() => Number(document.querySelector('#speed').textContent) >= 2);
  if (mobile) await tapWhileHolding(departure, '#pause-btn');
  await pedal('power', false);
  assert.equal(await get('#station'), north);
  assert.equal(await get('#stop-count'), `${totalStops} / ${totalStops}`);
  if (!mobile) {
    await page.mouse.move(viewport.width / 2, 3);
    await visibility.click();
    assert.ok(await page.isVisible('#hud'));
    await click('#pause-btn');
  }
  assert.ok(await page.isVisible('#map-panel'));
  assert.doesNotMatch(await page.innerText('#map-panel'), /served|missed|\+10/i);
  await click('#stop-list > :first-child .stop');
  assert.ok(await page.isVisible('#map-panel') && await page.isHidden('#select-station'));
  assert.equal(await get(currentStop), north);
  await click('#resume');
  assert.equal(await get('#station'), north);
  await click('#pause-btn');
  assert.doesNotMatch(await page.innerText('#map-panel'), /Line to|Training|points/i);
  if (mobile) await page.setViewportSize({ width: 568, height: 320 });
  const mainMenu = page.getByRole('button', { name: 'Main Menu', exact: true });
  assert.ok(await page.locator('#map-panel').evaluate(p =>
    p.scrollHeight <= p.clientHeight && p.scrollWidth <= p.clientWidth));
  if (mobile) await mainMenu.tap();
  else await mainMenu.click();
  assert.ok(await page.isVisible('#home') && await page.isHidden('#hud') && await page.isHidden('#panel'));
  if (mobile) await page.setViewportSize(viewport);
  await click(mainGame);
  assert.ok(await origin.isHidden());
  await click('#start');
  assert.equal(await get('#station'), far);
  assert.ok(await page.isVisible('#points'));
  assert.ok(await training.isHidden());
  assert.equal(await get('#points'), '100');
  assert.ok(await page.isVisible('#onboard'));
  assert.ok(await page.isDisabled('#power-btn'));
  // The fixed stadium district is streamed in only near these stations.
  await click('#pause-btn');
  await click(pauseHome);
  await click(practice);
  const district = mobile ? 'Judkins Park' : 'Stadium';
  await origin.selectOption({ label: district });
  await click('#start');
  assert.equal(await get('#station'), district);
  assert.equal(await get('#view-name'), 'Driver');
  const cameraWidth = (await page.locator('#view-button').boundingBox()).width;
  for (const name of ['Chase', 'Cabin', 'Orbit', 'Driver']) {
    await click('#view-button');
    assert.equal(await get('#view-name'), name);
    assert.equal((await page.locator('#view-button').boundingBox()).width, cameraWidth);
    if (name === 'Orbit') await screenshot('stadium-district');
  }
  await click('#pause-btn');
  await click(pauseHome);
  await click(practice);
  await click('#map-button');
  // Use the painted label's position, not a fixed viewport coordinate.
  const map = page.locator('#route-map');
  const position = await map.evaluate((canvas, name) => {
    const c = canvas.getContext('2d'), draw = c.fillText;
    let point;
    c.fillText = function (text, x, y, ...args) {
      if (text === name) point = { x: x + this.measureText(text).width / 2, y };
      draw.call(this, text, x, y, ...args);
    };
    document.getElementById('zoom-fit').click();
    c.fillText = draw;
    return point;
  }, north);
  assert.ok(position);
  if (mobile) await map.tap({ position });
  else await map.click({ position });
  assert.equal(await get(currentStop), north);
  assert.equal(await origin.locator('option:checked').textContent(), district);
  assert.ok(await page.locator('#select-station').evaluate(button => {
    const label = button.parentElement.querySelector('.stop-name').getBoundingClientRect();
    return button.getBoundingClientRect().left >= label.right && getComputedStyle(button).backgroundColor === 'rgba(0, 0, 0, 0)';
  }));
  await click('#select-station');
  assert.ok(await page.isVisible('#setup') && await page.isHidden('#panel'));
  assert.equal(await origin.locator('option:checked').textContent(), north);
  assert.equal(await page.getAttribute('[data-terminal="north"]','aria-pressed'), 'true');
  assert.equal(await page.getAttribute('[data-line][aria-pressed=true]','data-line'), mobile ? '2' : '1');
  if (mobile) await click('[data-terminal="other"]');
  await click('#map-button');
  const airport = page.locator('#stop-list button').filter({ hasText: 'SeaTac/Airport' });
  if (mobile) await airport.tap();
  else await airport.click();
  assert.ok(await page.isVisible('#panel'));
  await click('#select-station');
  assert.ok(await page.isVisible('#setup') && await page.isHidden('#panel'));
  assert.equal(await page.getAttribute('[data-line="1"]','aria-pressed'), 'true');
  assert.equal(await origin.locator('option:checked').textContent(), 'SeaTac/Airport');
  await click('#start');
  assert.equal(await get('#station'), 'SeaTac/Airport');
  await click('#pause-btn');
  await screenshot('airport-map');
  await click('#resume');
  await page.keyboard.press('4');
  await page.waitForFunction(() => document.querySelector('#view-name').textContent === 'Orbit');
  await click('#door');
  await page.waitForFunction(() => document.querySelector('#door span').textContent === 'Close Doors');
  await screenshot('airport');
  if (mobile) {
    await click('#door');
    await page.waitForSelector('#power-btn:enabled');
    await page.keyboard.down('Space');
    await page.waitForSelector('#guide:visible');
    await page.keyboard.up('Space');
    assert.equal(await get('#station'), "Tukwila Int'l Blvd");
  }
  assert.ok(await page.isHidden('#notice'));
  assert.equal(await page.evaluate(() => document.querySelector('#scene').getContext('webgl2').getError()), 0);
  await page.close();
}

try {
  if (!process.argv[2]) await launchFromMenu();
  await play(false);
  await play(true);
  assert.deepEqual(errors.slice(0, 3), []);
  console.log('Desktop and mobile journeys passed with no network requests.');
} finally {
  await browser.close();
}
