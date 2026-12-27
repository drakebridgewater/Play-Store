// Shared by the simulators: the title bar, the helper line that tells (and reads out) what to do next,
// 🎈 Free play (no helper line, no hints), speech and sharp canvases.
import { ac, bar, lsGet, lsSet, render, ui } from '../../lib/core.js';

export const free = () => lsGet('simFree') === 'on';
const talking = () => lsGet('simTalk') !== 'off';
let answer = null; // a pilot or fact being read out: the helper line waits for it
let answerEnds = 0; // …but not for long, because some tablets never say when speech ends
let speaking = null; // the line being fetched or read out
export const hush = () => { answer = null; speaking?.src?.stop(); speaking = null; globalThis.speechSynthesis?.cancel(); };
async function natural(words, u) {
  const r = await fetch(`/api/speech?t=${encodeURIComponent(words)}`);
  if (!r.ok) throw new Error('no natural voice');
  const sound = await ac.decodeAudioData(await r.arrayBuffer());
  if (speaking !== u) return; // something newer is being said, or talking was turned off
  if (ac.state !== 'running') throw new Error('sound is locked');
  const src = ac.createBufferSource();
  src.buffer = sound; src.connect(ac.destination);
  src.onended = () => u.onend?.();
  u.src = src; src.start();
}
function builtIn(words, u) {
  if (!globalThis.speechSynthesis) return;
  const b = new SpeechSynthesisUtterance(words);
  b.rate = 0.95; b.onend = () => u.onend?.();
  u.b = b; // Chrome can drop an utterance nobody holds, and then never says it ended
  speechSynthesis.speak(b);
}
function speak(text) {
  if (!talking()) return null;
  hush();
  const words = text.replace(/[\p{Extended_Pictographic}\u2190-\u21ff\ufe0f]/gu, '').replace(/\s+/g, ' ').trim();
  const u = { src: null, onend: null };
  speaking = u;
  natural(words, u).catch(() => { if (speaking === u) builtIn(words, u); });
  return u;
}
export function say(text) {
  const u = speak(text);
  if (!u) return;
  const before = now;
  answer = u; answerEnds = Date.now() + 10000;
  u.onend = () => { if (answer !== u) return; answer = null; if (now !== before) speak(now); };
}

let now = ''; // what the helper line says
export const resetCoach = () => { now = ''; };
export function coach(text) {
  if (free() || text === now) return;
  now = text;
  const el = document.getElementById('sim-coach');
  if (el) el.textContent = text;
  if (!answer || Date.now() > answerEnds) speak(text);
}

// guided: false = a simulator that never tells him what to do, so it has no helper line to switch off.
export const simPage = (cls, title, body, guided = true) => `<div class="sim ${cls} ${guided && free() ? 'free' : ''}">
  ${bar(title, `${guided ? `<button class="btn sim-free" data-act="sim-free" aria-label="${free() ? 'Help me' : 'Free play'}">${free() ? '👉 <span>Help me</span>' : '🎈 <span>Free play</span>'}</button>` : ''}<button class="btn icon" data-act="sound" aria-label="Sound effects ${ui.sound ? 'on' : 'off'}">${ui.sound ? '🔔' : '🔕'}</button><button class="btn icon" data-act="sim-talk" aria-label="Talking ${talking() ? 'on' : 'off'}">${talking() ? '🔊' : '🔇'}</button>`, '#/sim')}
  ${guided && !free() ? `<button class="sim-coach" data-act="sim-again" aria-label="Read it again"><span>👉</span><b id="sim-coach" aria-live="polite">${now}</b><span>🗣️</span></button>` : ''}
  ${body}</div>`;

export const commonActions = {
  'sim-again'() { speak(now); },
  'sim-free'() { lsSet('simFree', free() ? 'off' : 'on'); hush(); resetCoach(); render(); },
  'sim-talk'() { lsSet('simTalk', talking() ? 'off' : 'on'); hush(); render(); speak(now); },
};

// A canvas sized to its box at the screen's real sharpness.
export function canvas2d(id) {
  const c = document.getElementById(id);
  if (!c) return null;
  const r = devicePixelRatio || 1; const w = c.clientWidth; const h = c.clientHeight;
  if (c.width !== Math.round(w * r) || c.height !== Math.round(h * r)) { c.width = Math.round(w * r); c.height = Math.round(h * r); }
  const g = c.getContext('2d');
  g.setTransform(r, 0, 0, r, 0, 0);
  g.clearRect(0, 0, w, h);
  return { g, w, h };
}
export const setHtml = (id, html) => { const el = document.getElementById(id); if (el && el.dataset.was !== html) { el.dataset.was = html; el.innerHTML = html; } };
export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = (a) => a[Math.floor(Math.random() * a.length)];
