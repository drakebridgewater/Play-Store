// Vehicle sounds made in the browser, no sound files: engines that follow the speed, horns, air brakes.
import { ac, ui } from '../../lib/core.js';
import { ENGINES, engineLoop, revs } from './engine.js';

const loops = {}; // kind -> AudioBuffer
let hissing = null; // one second of noise
let running = null; // { kind, src, tone, vol }
let quiet = 0;

function buffer(data) {
  const b = ac.createBuffer(1, data.length, ac.sampleRate);
  b.getChannelData(0).set(data);
  return b;
}
function filter(type, frequency, q = 0.7) {
  const f = ac.createBiquadFilter();
  f.type = type; f.frequency.value = frequency; f.Q.value = q;
  return f;
}
function volume(v) { const g = ac.createGain(); g.gain.value = v; return g; }
// Up quickly, hold, then fade out.
function swell(g, t, loud, hold, fade) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(loud, t + 0.02);
  g.gain.setValueAtTime(loud, t + hold);
  g.gain.exponentialRampToValueAtTime(0.0001, t + hold + fade);
}

// Call on every frame while the engine is on. When the calls stop (key off, another screen, an open
// window, the tablet asleep), the engine stops by itself.
export function engine(kind, mph, gas) {
  if (!ui.sound || !ac) { engineOff(); return; }
  if (running?.kind !== kind) {
    engineOff();
    loops[kind] ||= buffer(engineLoop(ENGINES[kind], ac.sampleRate));
    const src = ac.createBufferSource(); src.buffer = loops[kind]; src.loop = true;
    running = { kind, src, tone: filter('lowpass', 500), vol: volume(0) };
    src.connect(running.tone).connect(running.vol).connect(ac.destination);
    src.start();
  }
  const e = ENGINES[kind]; const r = revs(mph, e.gears); const t = ac.currentTime;
  running.src.playbackRate.setTargetAtTime(gas ? r * 1.06 : r, t, 0.09);
  running.tone.frequency.setTargetAtTime((gas ? 2000 : 1000) + r * 350, t, 0.1);
  running.vol.gain.setTargetAtTime(e.loud * (gas ? 1 : 0.6), t, 0.15);
  clearTimeout(quiet); quiet = setTimeout(engineOff, 300);
}
export function engineOff() {
  clearTimeout(quiet);
  if (!running) return;
  const { src, vol } = running; const t = ac.currentTime;
  running = null;
  src.playbackRate.setTargetAtTime(0.4, t, 0.2);
  vol.gain.setTargetAtTime(0, t, 0.1);
  src.stop(t + 0.8);
}

// The starter motor: ruh-ruh-ruh, while the engine fades in.
export function starter() {
  if (!ui.sound || !ac) return;
  const t = ac.currentTime; const o = ac.createOscillator(); const g = volume(0); const f = filter('lowpass', 1400);
  o.type = 'sawtooth'; o.frequency.value = 95;
  for (let i = 0; i < 5; i++) {
    const at = t + i * 0.11;
    o.frequency.setValueAtTime(95, at); o.frequency.linearRampToValueAtTime(150, at + 0.1);
    g.gain.setValueAtTime(0.16, at); g.gain.linearRampToValueAtTime(0.03, at + 0.1);
  }
  g.gain.linearRampToValueAtTime(0, t + 0.6);
  o.connect(f).connect(g).connect(ac.destination);
  o.start(t); o.stop(t + 0.62);
}

// notes sound together, like the trumpets of a real horn; times = how many honks.
export function horn({ notes, secs, times = 1 }) {
  if (!ui.sound || !ac) return;
  for (let n = 0; n < times; n++) {
    const t = ac.currentTime + n * (secs + 0.14);
    const g = volume(0); const bright = filter('peaking', 1300, 1); bright.gain.value = 8;
    swell(g, t, 0.24 / notes.length, secs, 0.1);
    bright.connect(filter('lowpass', 3200)).connect(g).connect(ac.destination);
    for (const note of notes) {
      for (const detune of [-5, 5]) {
        const o = ac.createOscillator();
        o.type = 'sawtooth'; o.detune.value = detune;
        o.frequency.setValueAtTime(note * 0.95, t); o.frequency.exponentialRampToValueAtTime(note, t + 0.07);
        o.connect(bright); o.start(t); o.stop(t + secs + 0.12);
      }
    }
  }
}

// Air brakes, and the bus door and suspension: tsh-pssshhh.
export function air(secs = 0.8) {
  if (!ui.sound || !ac) return;
  hissing ||= buffer(Float32Array.from({ length: ac.sampleRate }, () => Math.random() * 2 - 1));
  const t = ac.currentTime; const src = ac.createBufferSource(); const f = filter('bandpass', 5500); const g = volume(0);
  src.buffer = hissing; src.loop = true;
  f.frequency.setValueAtTime(5500, t); f.frequency.exponentialRampToValueAtTime(2400, t + secs);
  swell(g, t, 0.4, 0.05, secs);
  src.connect(f).connect(g).connect(ac.destination);
  src.start(t); src.stop(t + secs + 0.1);
}

// One beep of a reversing alarm.
export function backingBeep() {
  if (!ui.sound || !ac) return;
  const t = ac.currentTime; const o = ac.createOscillator(); const g = volume(0);
  o.type = 'square'; o.frequency.value = 1150;
  swell(g, t, 0.09, 0.4, 0.05);
  o.connect(filter('lowpass', 2600)).connect(g).connect(ac.destination);
  o.start(t); o.stop(t + 0.5);
}
