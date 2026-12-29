import test from 'node:test';
import assert from 'node:assert/strict';
import { Sound } from '../src/audio.js';

function setup(t, voices) {
  const spoken = [];
  const speech = Object.assign(new EventTarget(), {
    getVoices: () => voices,
    speak(words) { spoken.push(words); },
    cancel() {}
  });
  globalThis.window = {
    speechSynthesis: speech, navigator: { onLine: true },
    SpeechSynthesisUtterance: class {
      constructor(text) { this.text = text; }
    }
  };
  t.after(() => { delete globalThis.window; });
  const sound = new Sound();
  sound.setPaused(false);
  return { sound, spoken, speech };
}

const local = name => ({ name, lang: 'en-US', localService: true });

test('the same station uses different line voices regardless of the Mac or Windows default', t => {
  const mac = [local('Samantha'), local('Alex (Enhanced)')];
  const windows = [local('Microsoft David - English (United States)'), local('Microsoft Zira - English (United States)')];
  const { sound, spoken, speech } = setup(t, mac);
  for (const voices of [mac, windows]) {
    speech.getVoices = () => voices;
    sound.announce('Now arriving: Westlake', 1);
    sound.announce('Now arriving: Westlake', 2);
  }
  assert.deepEqual(spoken.map(words => words.voice), [mac[1], mac[0], windows[0], windows[1]]);
});

test('a late voice list speaks only the latest announcement and never replays muted or paused speech', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const voices = [];
  const { sound, spoken, speech } = setup(t, voices);
  sound.announce('First run', 1);
  sound.setPaused(true);
  sound.setPaused(false);
  t.mock.timers.tick(1000);
  sound.announce('Second run', 1);
  sound.toggle();
  sound.toggle();
  voices.push(local('Alex'));
  speech.dispatchEvent(new Event('voiceschanged'));
  sound.announce('Next stop: Westlake', 2);
  sound.announce('Now arriving: Westlake', 2);
  assert.equal(spoken.length, 0);
  voices.push(local('Samantha'));
  speech.dispatchEvent(new Event('voiceschanged'));
  t.mock.timers.tick(1000);
  assert.equal(spoken.length, 1);
  assert.equal(spoken[0].text, 'Now arriving: Westlake');
  assert.equal(spoken[0].voice, voices[1]);
});

test('prefer a matching installed English voice and vary pitch when the browser lacks a match', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const voices = [
    { name: 'Google UK English Female', lang: 'en-GB', localService: false },
    { name: 'Microsoft Guy Online (Natural)', lang: 'en-US', localService: false },
    { name: 'Daniel', lang: 'en-GB', localService: true }
  ];
  const { sound, spoken } = setup(t, voices);
  sound.announce('Next stop: SODO', 1);
  assert.equal(spoken[0].voice, voices[2]);
  assert.equal(spoken[0].lang, 'en-GB');
  voices.splice(1);
  sound.announce('Westlake', 1);
  t.mock.timers.tick(1000);
  assert.ok(!spoken[1].voice && spoken[1].pitch < 1);
  sound.announce('Westlake', 2);
  assert.equal(spoken[2].voice, voices[0]);
  window.navigator.onLine = false;
  sound.announce('Westlake', 2);
  t.mock.timers.tick(1000);
  assert.ok(!spoken[3].voice && spoken[3].pitch > 1);
});
