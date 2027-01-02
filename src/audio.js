import cues from './announcement-cues.json' with { type: 'json' };

// iOS treats Web Audio as ambient (silenced by the ringer switch) by default.
function setSessionType(type) {
  const session = navigator.audioSession;
  if (!session || session.type === type) return;
  try {
    session.type = type;
  } catch (error) {
    console.warn(`Could not set the audio session to ${type}:`, error);
  }
}

// Decode once at the recording's sample rate, without opening the speakers
// before the player starts a run.
export async function decodeAnnouncements(bytes) {
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!Offline) return null;
  try {
    return await new Offline(1, 1, 24000).decodeAudioData(bytes.buffer);
  } catch (error) {
    console.warn('Could not decode the onboard announcements; using browser speech.', error);
    return null;
  }
}

export class Sound {
  constructor() {
    this.enabled = true;
    this.paused = true;
    this.announcementSources = [];
  }
  get needsResume() {
    const state = this.ctx?.state;
    return this.enabled && (state === 'suspended' || state === 'interrupted');
  }
  unlock() {
    if (!this.enabled) return;
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    setSessionType('playback');
    if (!this.ctx) {
      const ctx = this.ctx = new Context();
      this.master = ctx.createGain();
      this.master.gain.value = .44;
      this.master.connect(ctx.destination);
      this.motor = ctx.createGain();
      this.motor.gain.value = 0;
      this.motor.connect(this.master);
      this.tones = ['sine', 'triangle', 'sine'].map((type, i) => {
        const o = ctx.createOscillator(), gain = ctx.createGain();
        o.type = type;
        gain.gain.value = [.77, .24, .095][i];
        o.connect(gain).connect(this.motor);
        o.start();
        return o;
      });
      const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = 2 * Math.random() - 1;
      const source = ctx.createBufferSource();
      source.buffer = noise;
      source.loop = true;
      this.filter = ctx.createBiquadFilter();
      this.filter.type = 'lowpass';
      this.roll = ctx.createGain();
      this.roll.gain.value = 0;
      source.connect(this.filter).connect(this.roll).connect(this.master);
      const patter = ctx.createBiquadFilter();
      patter.type = 'bandpass';
      patter.frequency.value = 2200;
      this.rain = ctx.createGain();
      this.rain.gain.value = 0;
      source.connect(patter).connect(this.rain).connect(this.master);
      source.start();
    }
    if (this.needsResume)
      this.ctx.resume().catch(error => console.warn('Could not resume game audio:', error));
  }
  setPaused(paused) {
    this.paused = paused;
    if (paused || !this.enabled) {
      this.stopAnnouncement();
      this.rain?.gain.setTargetAtTime(0, this.ctx.currentTime, .024);
      if (this.ctx) setSessionType('auto');
    } else this.unlock();
    if (this.ctx) this.master.gain.setTargetAtTime(paused || !this.enabled ? 0 : .44, this.ctx.currentTime, .024);
  }
  toggle() {
    this.enabled = !this.enabled;
    this.setPaused(this.paused);
  }
  motion(d) {
    if (this.ctx?.state !== 'running' || !this.enabled || this.paused) return;
    const t = this.ctx.currentTime;
    const freq = 41 + d.v * 4.8;
    this.tones.forEach((osc, i) => osc.frequency.setTargetAtTime(freq * [1, 2.013, 4.01][i], t, .07));
    const volume = (.016 + .043 * Math.min(1.4, Math.abs(d.accel))) * Math.min(1, d.v * 2);
    this.motor.gain.setTargetAtTime(volume, t, .11);
    this.filter.frequency.setTargetAtTime(99 + d.v * 15, t, .11);
    this.roll.gain.setTargetAtTime(Math.min(.39, d.v * .02) + d.shake * 1.2, t, .08);
    this.rain.gain.setTargetAtTime(.044 * d.rain, t, .1);
  }
  chime(notes, interval = .16, length = .45, type = 'sine') {
    const ctx = this.ctx;
    if (!ctx || !this.enabled || this.paused) return;
    notes.forEach((note, i) => {
      const t = ctx.currentTime + interval * i;
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = note;
      gain.gain.setValueAtTime(.0001, t);
      gain.gain.exponentialRampToValueAtTime(.143, t + .018);
      gain.gain.exponentialRampToValueAtTime(.0001, t + length);
      osc.connect(gain).connect(this.master);
      osc.start(t);
      osc.stop(t + length + .018);
    });
  }
  stopAnnouncement() {
    for (const source of this.announcementSources) {
      source.onended = null;
      source.stop();
    }
    this.announcementSources.length = 0;
    this.speech?.cancel();
  }
  announce(phrases, delay = 0) {
    if (!this.enabled || this.paused) return;
    this.stopAnnouncement();
    const ctx = this.ctx;
    if (!ctx) return this.speak(phrases);

    // A bell-like high-low cue, with a softer octave and a faint third harmonic.
    const tone = ctx.createOscillator(), volume = ctx.createGain();
    this.bell ??= ctx.createPeriodicWave(new Float32Array(4), Float32Array.of(0, 1, .1, .04));
    tone.setPeriodicWave(this.bell);
    tone.connect(volume).connect(this.master);
    const start = ctx.currentTime + delay;
    for (const [i, frequency] of [439, 329].entries()) {
      const at = start + i * .86;
      tone.frequency.setValueAtTime(frequency, at);
      volume.gain.setValueAtTime(0, at);
      volume.gain.linearRampToValueAtTime(.22, at + .022);
      volume.gain.exponentialRampToValueAtTime(.075, at + .36);
      volume.gain.exponentialRampToValueAtTime(.032, at + .76);
      volume.gain.linearRampToValueAtTime(0, at + .82);
    }
    const end = start + 1.68;
    tone.start(start);
    tone.stop(end);
    this.announcementSources.push(tone);

    if (!this.playClips(phrases, end)) tone.onended = () => this.speak(phrases);
  }
  playClips(phrases, at = this.ctx?.currentTime) {
    if (!this.ctx || !this.announcements) return false;
    const missing = phrases.find(phrase => !cues[phrase]);
    if (missing) {
      console.warn('Missing onboard announcement:', missing);
      return false;
    }
    // Use the audio clock for the whole call, including the pauses between
    // phrases. Stopping the scheduled sources also cancels words not yet heard.
    for (const phrase of phrases) {
      const [offset, duration] = cues[phrase];
      const source = this.ctx.createBufferSource();
      source.buffer = this.announcements;
      source.connect(this.master);
      source.start(at, offset, duration);
      this.announcementSources.push(source);
      at += duration;
    }
    return true;
  }
  speak(phrases) {
    this.speech ??= window.speechSynthesis;
    if (!this.speech || !window.SpeechSynthesisUtterance) return;
    const text = phrases.join('. ').replaceAll('/', ', ').replace('SeaTac', 'Sea Tack').replace('SODO', 'So Dough');
    const words = new window.SpeechSynthesisUtterance(text);
    const voice = this.speech.getVoices().find(v => v.lang.toLowerCase() === 'en-us' && v.localService);
    if (voice) words.voice = voice;
    words.lang = 'en-US';
    words.rate = .97;
    words.volume = .84;
    this.speech.speak(words);
  }
  event(e, side) {
    if (!this.enabled || this.paused) return;
    if (e.type === 'next') this.announce(['Next stop', e.text]);
    if (e.type === 'arrive') this.announce(['Now entering', e.text, side < 0 ? 'Doors to my left' : 'Doors to my right']);
    if (e.type === 'open' || e.type === 'close') {
      this.stopAnnouncement();
      if (!this.playClips([e.text]) && e.type === 'close') this.chime([656, 522], .98, 1.3);
    }
    // The PA cue sounds just after the doors reach their stops, not on release.
    if (e.type === 'opened') this.announce([e.text], .3);
    if (e.type === 'ready' || e.type === 'clear') this.chime([927], .2, .52);
    if (e.type === 'points') {
      if (e.change > 0) this.chime([523, 659, 784], .09);
      else this.chime([247, 185], .2, .47, 'triangle');
    }
  }
}
