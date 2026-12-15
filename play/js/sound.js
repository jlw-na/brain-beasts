// Little synthesised sound effects, made in code, and the music: recorded clips (in music/), with tunes made
// in code as a fallback.
// iOS only allows sound after a touch, so call unlock() from a touch handler.

let ctx = null;

// Two volume knobs, set from Settings: one for sound effects, one for the music (every tune). Sounds made
// while their knob is off aren't made at all (cheaper than playing them silently on the A9), and music
// clips aren't loaded.
let sfxBus = null, musicBus = null;
let bus = null;                                  // the playing tune's own volume while it books its notes
let levels = { sound: true, music: true, volume: 3 };      // loud is how it always sounded
const VOLUMES = [0, 0.35, 0.65, 1];              // index: volume setting 1 (quiet) to 3 (loud)
const MUSIC_LEVEL = 0.55;                        // the music sits well under the sound effects at every volume
const FADE_IN = 1.0, FADE_OUT = 1.2;             // seconds: tunes fade in and out, so a change of place crossfades

/** Apply sound settings: { sound: bool, music: bool, volume: 1-3 }. */
export function setAudio(opts) {
  const musicWas = levels.music;
  levels = { ...levels, ...opts };
  route();
  if (levels.music !== musicWas) startTune(wanted); // stop the clip (no decoding while off), or start it again
}
function route() {
  if (!ctx) return;
  const v = VOLUMES[levels.volume] ?? 1;
  sfxBus.gain.value = levels.sound ? v : 0;
  musicBus.gain.value = levels.music ? v * MUSIC_LEVEL : 0;
}

/** A tune's own volume: fades up to `level` from `at` (audio clock), and fade() fades it out and lets go. */
function tuneVolume(level, at) {
  const ac = ctx;
  const startAt = at ?? ac.currentTime;
  const vol = ac.createGain();
  vol.gain.setValueAtTime(0, ac.currentTime);
  vol.gain.setValueAtTime(0, startAt);
  vol.gain.linearRampToValueAtTime(level, startAt + FADE_IN);
  vol.connect(musicBus);
  vol.fadeIn = at2 => {   // start the fade-in later (a clip begins once it has loaded)
    if (ac !== ctx || ac.state === 'closed') return;
    vol.gain.cancelScheduledValues(ac.currentTime);
    vol.gain.setValueAtTime(0, ac.currentTime);
    vol.gain.setValueAtTime(0, at2);
    vol.gain.linearRampToValueAtTime(level, at2 + FADE_IN);
  };
  vol.fade = (done, immediate = false) => {
    if (immediate || ac !== ctx || ac.state === 'closed') {
      if (done) done();
      try { vol.disconnect(); } catch (e) { /* already disconnected */ }
      return;
    }
    const t = ac.currentTime;
    vol.gain.cancelScheduledValues(t);
    vol.gain.setValueAtTime(vol.gain.value, t); // from wherever it is, even part way through fading in
    vol.gain.linearRampToValueAtTime(0, t + FADE_OUT);
    setTimeout(() => { if (done) done(); try { vol.disconnect(); } catch (e) {} }, FADE_OUT * 1000 + 100);
  };
  return vol;
}
const out = () => bus || sfxBus;
const silent = () => (bus ? !levels.music : !levels.sound);

// Audio lifecycle & iOS/WebKit recovery:
// When an iPad is minimised and locked, WebKit can leave AudioContext stuck in 'interrupted'/'suspended' or
// reporting 'running' with a frozen clock or silent/garbled hardware unit. Rebuilding a fresh AudioContext
// after returning from background (plus a frozen-clock safety net on taps) recovers cleanly every time.
let away = false;
let wasAway = false;
let pendingRebuild = false;
let needsRecovery = false;
let forceRebuild = false;
let wasInterrupted = false;
let rebuildTimer = null;
let healthTimer = null;
let lastTapReal = 0;
let lastTapAudio = 0;
let activeDisco = null; // { onBeat, stop } while the dance party is open

function setAudioSessionAmbient() {
  // On iOS 16.4+, keep WebKit's own audio session aligned with the native app's .ambient category so
  // it obeys the silent switch and doesn't fight AVAudioSession on unlock.
  if (navigator.audioSession && navigator.audioSession.type !== 'ambient') {
    try { navigator.audioSession.type = 'ambient'; } catch (e) { /* unsupported */ }
  }
}

/** Play a 1-sample silent buffer inside a touch gesture to nudge iOS WebKit's audio output awake. */
function kickSilent() {
  if (!ctx || ctx.state === 'closed') return;
  try {
    const b = ctx.createBuffer(1, 1, ctx.sampleRate);
    const s = ctx.createBufferSource();
    s.buffer = b;
    s.connect(ctx.destination);
    s.start(0);
  } catch (e) { /* ignore */ }
}

function wake() {
  // iOS puts AudioContext into 'interrupted' (not 'suspended') during StoreKit sheets, lock screen, or
  // backgrounding, so check !== 'running' rather than === 'suspended'.
  if (ctx && !away && ctx.state !== 'running' && ctx.state !== 'closed') {
    ctx.resume().catch(() => {});
  }
}

function onStateChange() {
  if (!ctx) return;
  if (ctx.state === 'interrupted') wasInterrupted = true;
  if (!away && ctx.state !== 'running' && ctx.state !== 'closed') wake();
}

function scheduleHealthCheck(escalateToRebuild = false) {
  clearTimeout(healthTimer);
  const checkCtx = ctx;
  if (!checkCtx) return;
  const t0 = checkCtx.currentTime;
  healthTimer = setTimeout(() => {
    healthTimer = null;
    if (away || ctx !== checkCtx) return;
    if (checkCtx.state !== 'running' || checkCtx.currentTime <= t0 + 0.01) {
      needsRecovery = true;
      if (escalateToRebuild) forceRebuild = true;
    }
  }, escalateToRebuild ? 300 : 450);
}

function tearDownCtx() {
  clearTimeout(rebuildTimer); rebuildTimer = null;
  clearTimeout(healthTimer); healthTimer = null;
  if (playing) { playing.stop(true); playing = null; }
  if (activeDisco?.stop) { activeDisco.stop(true); activeDisco.stop = null; }
  if (ctx) {
    const old = ctx;
    ctx = null;
    old.removeEventListener('statechange', onStateChange);
    try { old.close().catch(() => {}); } catch (e) { /* already closed */ }
  }
  sfxBus = null;
  musicBus = null;
  noiseBuf = null;
  decoded.clear();
  loading.clear();
  lastTapReal = 0;
  lastTapAudio = 0;
}

function initCtx(fromGesture = false) {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  setAudioSessionAmbient();
  ctx = new AC();
  sfxBus = ctx.createGain();
  musicBus = ctx.createGain();
  sfxBus.connect(ctx.destination);
  musicBus.connect(ctx.destination);
  route();
  ctx.addEventListener('statechange', onStateChange);
  if (fromGesture) kickSilent();
  ctx.resume().catch(() => {});
  if (activeDisco) {
    const onBeat = activeDisco.onBeat;
    activeDisco.stop = runClip('party', onBeat, () => runTune(disco(PARTY_BPM), onBeat));
  } else if (wanted) {
    startTune(wanted); // a tune asked for before the first touch (or before rebuild) starts now
  }
  scheduleHealthCheck(false);
}

function rebuildCtx(fromGesture = false) {
  pendingRebuild = false;
  needsRecovery = false;
  forceRebuild = false;
  wasInterrupted = false;
  tearDownCtx();
  initCtx(fromGesture);
}

export function unlock() {
  // If the user is actively tapping while the page is visible, clear any stale 'away' flag (e.g. after a
  // native modal sheet like StoreKit dismissed without firing visibilitychange).
  if (document.visibilityState !== 'hidden') away = false;
  if (away) return;

  if (!ctx || ctx.state === 'closed') {
    pendingRebuild = false;
    needsRecovery = false;
    forceRebuild = false;
    initCtx(true);
    return;
  }
  if (pendingRebuild) {
    rebuildCtx(true);
    return;
  }
  if (forceRebuild || (needsRecovery && ctx.state !== 'suspended')) {
    rebuildCtx(true);
    return;
  }
  if (needsRecovery || ctx.state !== 'running') {
    needsRecovery = false;
    setAudioSessionAmbient();
    kickSilent();
    ctx.resume().catch(() => {});
    scheduleHealthCheck(true);
    return;
  }
  // Passive frozen-clock check: if WebKit says 'running' while currentTime stopped advancing, rebuild now.
  const nowReal = performance.now();
  const nowAudio = ctx.currentTime;
  const gap = wasInterrupted ? 150 : 400;
  if (lastTapReal > 0 && nowReal - lastTapReal > gap && nowAudio <= lastTapAudio + 0.005) {
    rebuildCtx(true);
    return;
  }
  lastTapReal = nowReal;
  lastTapAudio = nowAudio;
  wasInterrupted = false;
}

// Hush while the game is put away (Home button, screen off, another app) and rebuild cleanly when it comes back.
// On Android the app keeps running in the background, so suspending immediately silences music and hums.
// On iOS/iPadOS, lock-screen interruptions often leave WebKit's AudioContext silent or garbled, so returning
// from away schedules a fresh AudioContext (or rebuilds synchronously on the first tap).
/** Called when the game is hidden (true) or shown again (false). */
export function setAway(isAway) {
  if (isAway) {
    away = true;
    wasAway = true;
    lastTapReal = 0;
    clearTimeout(rebuildTimer); rebuildTimer = null;
    clearTimeout(healthTimer); healthTimer = null;
    if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
    return;
  }
  if (!away && !wasAway) { wake(); return; }
  away = false;
  if (wasAway) {
    wasAway = false;
    if (ctx) {
      pendingRebuild = true;
      clearTimeout(rebuildTimer);
      rebuildTimer = setTimeout(() => {
        rebuildTimer = null;
        if (!away && pendingRebuild) rebuildCtx(false);
      }, 250);
    }
  } else {
    wake();
  }
}
document.addEventListener('visibilitychange', () => setAway(document.visibilityState === 'hidden'));
window.addEventListener('pageshow', () => setAway(false));
window.addEventListener('focus', () => { if (document.visibilityState !== 'hidden') setAway(false); });

function tone(freq, start, dur, { type = 'sine', vol = 0.25, slide = 1 } = {}) {
  if (!ctx || silent()) return;
  const t = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide !== 1) osc.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain);
  gain.connect(out());
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function notes(list, step, opts) {
  list.forEach((f, i) => tone(f, i * step, step * 1.6, opts));
}

// A hum whose pitch and volume climb together, for the build-up before growing up.
function rise(f0, f1, dur, { type = 'triangle', vol = 0.15 } = {}) {
  if (!ctx || silent()) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(f0, t);
  osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
  gain.gain.setValueAtTime(0.001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + dur * 0.9);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.15);
  osc.connect(gain);
  gain.connect(out());
  osc.start(t);
  osc.stop(t + dur + 0.2);
}

// One second of white noise, made once and reused, for hissy sounds (fire, wind, rubble).
let noiseBuf = null;
function noise(start, dur, { vol = 0.15, freq = 1200, q = 1, type = 'bandpass', slide = 1 } = {}) {
  if (!ctx || silent()) return;
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const t = ctx.currentTime + start;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(freq, t);
  if (slide !== 1) filter.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(out());
  src.start(t);
  src.stop(t + Math.min(dur, 0.98) + 0.02);
}

// The sound of each element's attack as it is thrown.
const cast = {
  fire:     () => { noise(0, 0.4, { freq: 500, slide: 3, vol: 0.22 }); tone(180, 0, 0.3, { type: 'sawtooth', vol: 0.05, slide: 1.8 }); },
  water:    () => { tone(500, 0, 0.12, { slide: 0.5, vol: 0.2 }); tone(620, 0.08, 0.12, { slide: 0.5, vol: 0.18 }); tone(740, 0.16, 0.12, { slide: 0.5, vol: 0.16 }); },
  grass:    () => { noise(0, 0.3, { freq: 3500, type: 'highpass', vol: 0.07 }); notes([784, 988, 1175], 0.06, { type: 'triangle', vol: 0.1 }); },
  electric: () => { tone(1400, 0, 0.15, { type: 'sawtooth', vol: 0.08, slide: 0.2 }); tone(900, 0.05, 0.15, { type: 'square', vol: 0.06, slide: 0.3 }); noise(0, 0.2, { freq: 4000, vol: 0.08 }); },
  ice:      () => notes([1568, 2093, 1760, 2349], 0.05, { vol: 0.12 }),
  rock:     () => { tone(140, 0, 0.25, { type: 'square', vol: 0.1, slide: 0.5 }); noise(0, 0.3, { freq: 300, type: 'lowpass', vol: 0.2 }); },
};

export const sfx = {
  tap:    () => tone(660, 0, 0.08, { type: 'triangle', vol: 0.15 }),
  munch:  () => { tone(180, 0, 0.08, { type: 'square', vol: 0.08 }); tone(150, 0.14, 0.08, { type: 'square', vol: 0.08 }); tone(170, 0.28, 0.08, { type: 'square', vol: 0.08 }); },
  giggle: () => notes([880, 990, 880, 1100], 0.07, { type: 'triangle', vol: 0.15 }),
  boing:  () => tone(300, 0, 0.25, { slide: 2.4, vol: 0.2 }),
  crack:  () => tone(1200, 0, 0.06, { type: 'square', vol: 0.12, slide: 0.4 }),
  hatch:  () => notes([523, 659, 784, 1047], 0.1, { type: 'triangle' }),
  // Hatching: the egg rattles and hums up, then bursts with a crackle, a pop and a sparkly fanfare.
  hatchCharge: () => { rise(220, 660, 0.7, { vol: 0.12 }); for (let t = 0; t < 0.6; t += 0.15) tone(1100 + t * 600, t, 0.05, { type: 'square', vol: 0.06, slide: 0.5 }); },
  hatchBurst: () => {
    noise(0, 0.22, { freq: 2200, vol: 0.18, slide: 0.4 });
    tone(220, 0, 0.18, { type: 'triangle', vol: 0.2, slide: 3 });
    notes([523, 659, 784, 1047], 0.08, { type: 'square', vol: 0.06 });
    [523, 659, 784, 1047].forEach(f => tone(f, 0.3, 1, { type: 'triangle', vol: 0.08 }));
    [1568, 2093, 2637, 3136].forEach((f, i) => tone(f, 0.45 + i * 0.08, 0.35, { type: 'sine', vol: 0.05 }));
  },
  grow:   () => notes([392, 523, 659, 784, 1047, 1319], 0.09, { type: 'triangle' }),
  coin:   () => { tone(988, 0, 0.08, { type: 'square', vol: 0.1 }); tone(1319, 0.08, 0.2, { type: 'square', vol: 0.1 }); },
  no:     () => { tone(220, 0, 0.12, { type: 'sawtooth', vol: 0.08 }); tone(196, 0.13, 0.16, { type: 'sawtooth', vol: 0.08 }); },
  snore:  () => tone(110, 0, 0.6, { vol: 0.08, slide: 0.8 }),
  hit:    () => { tone(160, 0, 0.12, { type: 'square', vol: 0.14, slide: 0.5 }); tone(90, 0.02, 0.15, { vol: 0.2, slide: 0.6 }); },
  superHit: () => { tone(900, 0, 0.08, { type: 'square', vol: 0.12, slide: 0.3 }); tone(120, 0.06, 0.25, { type: 'square', vol: 0.16, slide: 0.4 }); },
  whoosh: () => tone(500, 0, 0.18, { type: 'triangle', vol: 0.1, slide: 2.5 }),
  win:    () => notes([523, 659, 784, 659, 784, 1047], 0.12, { type: 'triangle' }),
  lose:   () => notes([392, 349, 311, 262], 0.18, { type: 'triangle', vol: 0.18 }),
  heal:   () => notes([659, 784, 988], 0.08, { type: 'sine', vol: 0.2 }),
  buy:    () => { tone(988, 0, 0.08, { type: 'square', vol: 0.1 }); notes([784, 988, 1175, 1568], 0.08, { type: 'triangle', vol: 0.2 }); },
  cast:   el => (cast[el] || cast.fire)(),
  // Training and dreams
  punch:  () => { tone(120, 0, 0.1, { type: 'square', vol: 0.12, slide: 0.6 }); noise(0, 0.08, { freq: 800, vol: 0.12 }); },
  pop:    () => tone(700, 0, 0.12, { type: 'triangle', vol: 0.18, slide: 1.8 }),
  ding:   () => notes([880, 1319], 0.08, { type: 'triangle', vol: 0.2 }),
  // Strong's element pads (up to 6): each its own note in C major pentatonic, so a combo is a little tune too.
  pad:    i => { tone([523, 587, 659, 784, 880, 1047][i % 6], 0, 0.38, { type: 'triangle', vol: 0.22 }); noise(0, 0.05, { freq: 900, vol: 0.06 }); },
  star:   i => tone([523, 587, 659, 784, 880, 988, 1047, 1175, 1319, 1568][i % 10], 0, 0.3, { type: 'sine', vol: 0.18 }),
  chime:  () => notes([784, 988, 1175, 1568, 1976], 0.07, { type: 'sine', vol: 0.18 }),
  // Chalk on a board: short scratchy strokes for about `secs`.
  chalk:  (secs = 0.7) => { for (let t = 0; t < secs - 0.05; t += 0.12) noise(t, 0.08, { freq: 2600 + (t * 1700) % 1400, q: 2, vol: 0.07 }); },
  // Sleepy sheep: a soft "baa", and a little hop over the fence.
  baa:    () => { tone(330, 0, 0.35, { type: 'triangle', vol: 0.1, slide: 0.85 }); tone(336, 0.02, 0.33, { type: 'sine', vol: 0.06, slide: 0.85 }); },
  hop:    () => notes([523, 784], 0.09, { type: 'sine', vol: 0.14 }),
  // Growing up: the build-up, then the big moment
  charge: () => { rise(180, 720, 2.6, { vol: 0.14 }); rise(270, 1080, 2.6, { type: 'sine', vol: 0.06 }); },
  fanfare: () => {
    notes([523, 659, 784], 0.1, { type: 'square', vol: 0.07 });
    [523, 659, 784, 1047].forEach(f => tone(f, 0.32, 1.2, { type: 'triangle', vol: 0.09 }));
    [1568, 2093, 2637].forEach((f, i) => tone(f, 0.55 + i * 0.09, 0.4, { type: 'sine', vol: 0.06 }));
  },
};

// ---------- Music ----------
// Every tune is made from the same tones and noise as the sound effects, so there are no audio files. Notes
// are booked a moment ahead on the audio clock (a timer tops them up), so the beat stays steady even if a
// frame is slow, and suspending the audio while the game is put away (setAway) simply pauses the tune.
// Only one tune plays at a time, through its own volume (faded out when it stops) and the Music setting.

/** Frequency of a note name such as 'A4', 'C#5' or 'Bb3'. */
function hz(name) {
  const m = /^([A-G])([#b]?)(\d)$/.exec(name);
  const semis = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  return 440 * Math.pow(2, (semis + (Number(m[3]) - 4) * 12) / 12);
}

/**
 * A tune written as bars of eight quavers, e.g. 'A4 . C5 . E5 . D5 C5' ('.' holds the note before, or rests).
 * Returns, for each sixteenth of the whole tune, null or { f: frequency, len: length in sixteenths }.
 */
function score(bars) {
  const steps = [];
  for (const bar of bars) {
    const t = bar.trim().split(/\s+/);
    for (let k = 0; k < 8; k++) {
      let len = 2;
      for (let j = k + 1; j < 8 && t[j] === '.'; j++) len += 2;
      steps.push(t[k] && t[k] !== '.' ? { f: hz(t[k]), len: Math.min(len, 6) } : null, null);
    }
  }
  return steps;
}

/**
 * Plays a tune until the returned function is called. `tune` is { bpm, gain, book(i, at, step) }: book()
 * makes the notes of sixteenth number i, `at` seconds from now (one sixteenth lasts `step` seconds).
 * `onBeat(n)` is called on every beat, in time with the sound, for flashing lights.
 */
function runTune(tune, onBeat = null) {
  const ac = ctx;
  if (!ac) return () => {};
  const step = 60 / tune.bpm / 4;
  const vol = tuneVolume(tune.gain);
  let n = 0;
  let next = ac.currentTime + 0.1;
  let stopped = false;
  const beats = [];
  const timer = setInterval(() => {
    if (stopped || ac !== ctx) { clearInterval(timer); return; }
    bus = vol; // the tune's notes go through its own volume and the Music setting
    try {
      while (next < ac.currentTime + 0.25) {
        tune.book(n, next - ac.currentTime, step);
        if (n % 4 === 0) beats.push({ when: next, beat: n / 4 });
        n++;
        next += step;
      }
    } finally { bus = null; }
    while (beats.length && beats[0].when <= ac.currentTime) {
      const b = beats.shift();
      if (onBeat) onBeat(b.beat);
    }
  }, 40);
  return (immediate = false) => {
    if (stopped) return;
    stopped = true;
    clearInterval(timer);
    vol.fade(null, immediate);
  };
}

// Drums, shared by the tunes.
const kick = (at, vol = 0.32) => tone(150, at, 0.22, { slide: 0.3, vol });
const snare = (at, vol = 0.13) => { noise(at, 0.14, { freq: 1800, q: 0.8, vol }); tone(220, at, 0.06, { type: 'triangle', vol: vol * 0.6, slide: 0.6 }); };
const hat = (at, vol = 0.025) => noise(at, 0.03, { freq: 9000, type: 'highpass', vol });
const tom = (at, f, vol = 0.18) => tone(f, at, 0.2, { slide: 0.55, vol });

/**
 * Where sixteenth number i falls in a looping tune: { k: sixteenth within the tune, note, bar }, or null
 * during the quiet after it. `restBars` of quiet follow each time through, so the calm tunes come and go
 * instead of playing on and on.
 */
function looped(bars, restBars = 0) {
  const steps = score(bars);
  const loop = steps.length + restBars * 16;
  return i => {
    const k = i % loop;
    return k < steps.length ? { k, note: steps[k], bar: Math.floor(k / 16) } : null;
  };
}

// The meadow: a gentle walking tune for the home screen, the house and the shop. Plays twice through
// (about 40 seconds), then rests for about 20.
const HOME_CHORDS = [['C3', 'G3', 'E4'], ['A2', 'E3', 'C4'], ['F2', 'C3', 'A3'], ['G2', 'D3', 'B3'],
  ['C3', 'G3', 'E4'], ['A2', 'E3', 'C4'], ['F2', 'C3', 'A3'], ['C3', 'G3', 'E4']].map(c => c.map(hz));
const HOME_TUNE = [
  'E5 . G5 . A5 G5 E5 .', 'C5 . E5 . D5 C5 A4 .', 'A4 . C5 . D5 . F5 E5', 'D5 . . . B4 . G4 .',
  'E5 . G5 . C6 . A5 G5', 'E5 . D5 . C5 . A4 .', 'F4 A4 C5 . D5 . E5 .', 'D5 . B4 . C5 . . .',
];
const homeAt = looped([...HOME_TUNE, ...HOME_TUNE], 8);
const HOME = {
  bpm: 96, gain: 1.2,
  book(i, at, step) {
    const p = homeAt(i);
    if (!p) return;
    const s = p.k % 16;
    const chord = HOME_CHORDS[p.bar % 8];
    if (s === 0 || s === 8) tone(chord[0], at, step * 7, { type: 'triangle', vol: 0.09 });        // bass
    if (s % 2 === 0) tone(chord[[1, 2, 1, 2][(s / 2) % 4]] * 2, at, step * 1.8, { vol: 0.03 });    // soft arpeggio
    if (p.note) tone(p.note.f, at, step * p.note.len * 0.95, { type: 'triangle', vol: 0.07 });     // the tune
    if (s === 4 || s === 12) noise(at, 0.05, { freq: 6000, type: 'highpass', vol: 0.012 });        // brush
  },
};

// The lullaby: a slow music box while the creature sleeps. Plays through twice, then rests half as long.
const LULLABY_ROOTS = ['F2', 'C3', 'D3', 'C3', 'Bb2', 'F2', 'C3', 'F2'].map(hz);
const LULLABY_TUNE = [
  'C6 . A5 . F5 . A5 .', 'G5 . E5 . C5 . E5 .', 'F5 . A5 . D6 . C6 .', 'A5 . G5 . . . . .',
  'D6 . Bb5 . F5 . Bb5 .', 'C6 . A5 . F5 . A5 .', 'G5 . E5 . G5 . Bb5 .', 'A5 . . . F5 . . .',
];
const lullabyAt = looped([...LULLABY_TUNE, ...LULLABY_TUNE], 8);
const LULLABY = {
  bpm: 68, gain: 1.05,
  book(i, at, step) {
    const p = lullabyAt(i);
    if (!p) return;
    const s = p.k % 16;
    const root = LULLABY_ROOTS[p.bar % 8];
    if (s === 0) tone(root, at, step * 14, { vol: 0.07 });
    if (s === 8) tone(root * 1.5, at, step * 6, { vol: 0.04 });
    if (p.note) {
      tone(p.note.f, at, 1.2, { vol: 0.07 });       // the music box's pin
      tone(p.note.f * 2, at, 0.5, { vol: 0.015 });  // and its sparkle
    }
  },
};

// Battle: a bouncy, brave fight tune in A minor, round and round while the creatures fight.
const BATTLE_ROOTS = ['A2', 'A2', 'F2', 'G2', 'A2', 'A2', 'F2', 'E2'].map(hz);
const battleAt = looped([
  'A4 A4 C5 . E5 . D5 C5', 'E5 . . . A4 . . .', 'F4 A4 C5 . F5 . E5 C5', 'D5 . B4 . G4 . B4 D5',
  'A4 A4 C5 . E5 . D5 C5', 'E5 . G5 . A5 . . .', 'A5 . G5 . F5 . E5 .', 'E5 . D5 . B4 . G#4 .',
]);
const BATTLE = {
  bpm: 140, gain: 1,
  book(i, at, step) {
    const p = battleAt(i);
    const s = p.k % 16;
    const root = BATTLE_ROOTS[p.bar];
    if (s === 0 || s === 8 || (s === 10 && p.bar % 2)) kick(at, 0.28);
    if (s === 4 || s === 12) snare(at);
    if (s % 2 === 0) {
      hat(at);
      tone(root * (s % 4 === 0 ? 1 : 2), at, step * 1.6, { type: 'square', vol: 0.045 });          // galloping bass
    }
    if (p.note) tone(p.note.f, at, step * p.note.len * 0.85, { type: 'square', vol: 0.04 });
    if (p.bar === 7 && s >= 12) tom(at, [196, 175, 147, 131][s - 12]);                              // fill back to the top
  },
};

// The boss: darker and heavier, in D minor, with a drum on every beat and a low growl under the tune.
const BOSS_ROOTS = ['D2', 'D2', 'Bb1', 'A1', 'D2', 'D2', 'G1', 'A1'].map(hz);
const bossAt = looped([
  'D4 . D4 F4 A4 . G4 F4', 'E4 . F4 . D4 . . .', 'D4 . F4 . Bb4 . A4 G4', 'A4 . . . C#5 . E5 .',
  'D5 . C5 . A4 . F4 .', 'G4 . F4 . E4 . D4 .', 'Bb4 . A4 . G4 . Bb4 .', 'A4 . G4 . F4 . E4 .',
]);
const BOSS = {
  bpm: 128, gain: 0.9,
  book(i, at, step) {
    const p = bossAt(i);
    const s = p.k % 16;
    const root = BOSS_ROOTS[p.bar];
    if (s % 4 === 0 || s === 14) kick(at, 0.3);
    if (s === 4 || s === 12) snare(at, 0.15);
    if (s % 2 === 1) hat(at, 0.02);
    if (s % 2 === 0) tone(root * (s % 8 === 6 ? 4 : 2), at, step * 1.8, { type: 'sawtooth', vol: 0.035 }); // growl
    if (s === 0) tone(root * 2, at, step * 15, { type: 'triangle', vol: 0.06 });                            // held low note
    if (p.note) tone(p.note.f, at, step * p.note.len * 0.9, { type: 'sawtooth', vol: 0.03 });
    if ((p.bar === 3 || p.bar === 7) && s >= 12) tom(at, [220, 196, 165, 147][s - 12], 0.2);
  },
};

// Dance party (if its clip won't load): a little disco loop, four-on-the-floor kick, claps, hi-hats, a bouncing octave bass and chord
// stabs over C, A minor, F and G.
function disco(bpm) {
  const chords = [
    { bass: 65.41, notes: [523, 659, 784] },     // C
    { bass: 55.0,  notes: [440, 523, 659] },     // A minor
    { bass: 43.65, notes: [349, 440, 523] },     // F
    { bass: 49.0,  notes: [392, 494, 587] },     // G
  ];
  const tune = [784, 0, 659, 0, 784, 880, 784, 0, 659, 0, 587, 0, 523, 0, 0, 0];
  return {
    bpm, gain: 1,
    book(i, at, step) {
      const s = i % 16;
      const chord = chords[Math.floor(i / 16) % chords.length];
      if (s % 4 === 0) kick(at);
      if (s === 4 || s === 12) noise(at, 0.14, { freq: 1600, q: 0.8, vol: 0.12 });                   // clap
      if (s % 2 === 0) hat(at, 0.03);                                                                  // closed hat
      else if (s % 4 === 2) noise(at, 0.09, { freq: 7000, type: 'highpass', vol: 0.05 });              // open hat
      if (s % 2 === 0) tone(chord.bass * (s % 4 === 0 ? 2 : 4), at, step * 1.6, { type: 'square', vol: 0.05 }); // bass
      if (s === 6 || s === 14) chord.notes.forEach(f => tone(f, at, step * 1.8, { type: 'triangle', vol: 0.045 })); // stabs
      if (Math.floor(i / 16) % 2 === 1 && tune[s]) tone(tune[s] * 2, at, step * 1.5, { vol: 0.06 });   // tune every other bar
    },
  };
}

const TRAINING_GAIN = 0.45; // training plays the battle music softly, under its games' own sounds
const TUNES = { home: HOME, lullaby: LULLABY, battle: BATTLE, boss: BOSS,
  training: { ...BATTLE, gain: BATTLE.gain * TRAINING_GAIN } };

// ---------- Recorded music ----------
// Tracks by Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0
// (credited in About & credits), cut down to short mono clips by tools/music_cut/make_clips.py.
// Each loop carries half a second of wrap-around at both ends and plays between loopStart and loopEnd, so
// however much silence a browser's MP3 decoder adds at the very start, the join lands inside matching sound.
// A clip without loop points (`length` and `rest`) plays once and then rests. A clip that can't be loaded falls
// back to the tune made in code for that place, so there's always music.
//
// Memory: a decoded clip is raw sound, about 10 MB a minute, so only the two most recent are kept (by file,
// so training and battle share one).
const CLIPS = {
  home:    { src: 'music/home.mp3', loopStart: 0.5, loopEnd: 65.3554 },
  lullaby: { src: 'music/lullaby.mp3', loopStart: 0.5, loopEnd: 90.5 },
  battle:  { src: 'music/battle.mp3', loopStart: 0.5, loopEnd: 38.9 },
  boss:    { src: 'music/boss.mp3', loopStart: 0.5, loopEnd: 57.183 },
  training: { src: 'music/battle.mp3', loopStart: 0.5, loopEnd: 38.9, gain: TRAINING_GAIN }, // the battle clip, softly
  party:   { src: 'music/party.mp3', loopStart: 0.5, loopEnd: 61.94, bpm: 125 }, // beat 0 at loopStart
};
const CLIP_GAIN = 0.4;  // the clips are levelled loud: this matches them to the tunes made in code, under the sound effects
const decoded = new Map();  // file -> AudioBuffer, oldest first
const loading = new Map();  // file -> Promise<AudioBuffer>

function loadClip(name, ac = ctx) {
  const src = CLIPS[name].src;
  if (decoded.has(src)) {
    const buf = decoded.get(src);
    decoded.delete(src);
    decoded.set(src, buf); // now the most recent
    return Promise.resolve(buf);
  }
  if (loading.has(src)) return loading.get(src);
  const p = fetch(src)
    .then(r => { if (!r.ok) throw new Error(`music ${name}: ${r.status}`); return r.arrayBuffer(); })
    .then(data => {
      if (!ac || ac !== ctx || ac.state === 'closed') throw new Error('audio context replaced');
      return new Promise((ok, fail) => ac.decodeAudioData(data, ok, fail));
    })
    .then(buf => {
      if (ac === ctx) {
        decoded.set(src, buf);
        while (decoded.size > 2) decoded.delete(decoded.keys().next().value);
      }
      return buf;
    })
    .finally(() => { if (loading.get(src) === p) loading.delete(src); });
  loading.set(src, p);
  return p;
}

/**
 * Plays a clip until the returned function is called. `onBeat(n)` (clips with a bpm) is called on every
 * beat, in time with the sound; it still ticks with the music turned off, for the party's lights.
 * `fallback()` starts the tune made in code instead, if the clip won't load.
 */
function runClip(name, onBeat, fallback) {
  const ac = ctx;
  const clip = CLIPS[name];
  const vol = tuneVolume(CLIP_GAIN * (clip.gain ?? 1));
  const sources = new Set();
  const timers = [];
  let stopped = false;
  let stopFallback = null;

  const beats = t0 => {
    if (!onBeat || !clip.bpm) return;
    const len = 60 / clip.bpm;
    let n = 0;
    timers.push(setInterval(() => {
      if (stopped || ac !== ctx) return;
      while (!stopped && ac === ctx && t0 + n * len <= ac.currentTime) onBeat(n++);
    }, 40));
  };
  const play = buf => {
    const s = ac.createBufferSource();
    s.buffer = buf;
    s.connect(vol);
    s.onended = () => { sources.delete(s); try { s.disconnect(); } catch (e) {} };
    sources.add(s);
    return s;
  };

  if (!levels.music) {
    beats(ac.currentTime + 0.05); // quiet, but the lights keep the beat
  } else {
    loadClip(name, ac).then(buf => {
      if (stopped || ac !== ctx || ac.state === 'closed') return;
      const t0 = ac.currentTime + 0.05;
      vol.fadeIn(t0); // the fade starts with the sound, however long the clip took to load
      if (clip.loopEnd) {
        const s = play(buf);
        s.loop = true;
        s.loopStart = clip.loopStart;
        s.loopEnd = clip.loopEnd;
        s.start(t0, clip.loopStart);
      } else {
        let at = t0; // play it, rest, play it again (timed on the audio clock, so it waits while away)
        const queue = () => { play(buf).start(at); at += clip.length + clip.rest; };
        queue();
        timers.push(setInterval(() => { if (!stopped && ac === ctx && ac.currentTime > at - 1) queue(); }, 500));
      }
      beats(t0);
    }).catch(() => {
      if (!stopped && ac === ctx) stopFallback = fallback();
    });
  }

  return (immediate = false) => {
    if (stopped) return;
    stopped = true;
    timers.forEach(clearInterval);
    if (stopFallback) stopFallback(immediate);
    vol.fade(() => sources.forEach(s => { try { s.stop(); } catch (e) { /* not started */ } try { s.disconnect(); } catch (e) {} }), immediate);
  };
}

let wanted = null;    // the tune for where the game is (kept even before sound can start)
let playing = null;   // { name, stop } of the tune playing now

function startTune(name) {
  if (playing) { playing.stop(); playing = null; }
  if (!name || !TUNES[name] || !ctx || !levels.music) return; // music off: nothing to play (or decode)
  playing = { name, stop: runClip(name, null, () => runTune(TUNES[name])) };
}

/**
 * The tune for where the game is now: 'home', 'lullaby', 'battle', 'boss', 'training', or null for quiet. Asking for
 * the tune that is already on carries on with it, so screens can ask every time they draw.
 */
export function music(name) {
  if (name === wanted) return;
  wanted = name;
  startTune(name);
}

/** The dance party's beat: the recording's own, which the dancers' CSS animations follow too. */
export const PARTY_BPM = CLIPS.party.bpm;

/**
 * The dance party's music (it stops any other tune). Returns a function that stops it.
 * `onBeat(n)` is called on every beat, for flashing lights.
 */
export function discoMusic(onBeat = null) {
  music(null);
  if (activeDisco?.stop) activeDisco.stop();
  const handle = { onBeat, stop: null };
  activeDisco = handle;
  if (ctx) handle.stop = runClip('party', onBeat, () => runTune(disco(PARTY_BPM), onBeat));
  return () => {
    if (activeDisco === handle) activeDisco = null;
    if (handle.stop) { handle.stop(); handle.stop = null; }
  };
}
