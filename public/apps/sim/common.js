// Shared by the simulators: the title bar, the helper line that tells (and reads out) what to do next,
// speech and sharp canvases.
import { bar, lsGet, lsSet, render } from '../../lib/core.js';

const talking = () => lsGet('simTalk') !== 'off';
let answer = null; // a pilot or fact being read out: the helper line waits for it
let answerEnds = 0; // …but not for long, because some tablets never say when speech ends
export const hush = () => { answer = null; globalThis.speechSynthesis?.cancel(); };
function speak(text) {
  if (!talking() || !globalThis.speechSynthesis) return null;
  hush();
  const u = new SpeechSynthesisUtterance(text.replace(/[\p{Extended_Pictographic}\u2190-\u21ff\ufe0f]/gu, ''));
  u.rate = 0.95;
  speechSynthesis.speak(u);
  return u;
}
export function say(text) {
  const u = speak(text);
  if (!u) return;
  const before = now;
  answer = u; answerEnds = Date.now() + 6000;
  u.onend = () => { if (answer !== u) return; answer = null; if (now !== before) speak(now); };
}

let now = ''; // what the helper line says
export const resetCoach = () => { now = ''; };
export function coach(text) {
  if (text === now) return;
  now = text;
  const el = document.getElementById('sim-coach');
  if (el) el.textContent = text;
  if (!answer || Date.now() > answerEnds) speak(text);
}

export const simPage = (cls, title, body, right = '') => `<div class="sim ${cls}">
  ${bar(title, `${right}<button class="btn icon" data-act="sim-talk" aria-label="Talking ${talking() ? 'on' : 'off'}">${talking() ? '🔊' : '🔇'}</button>`, '#/sim')}
  <button class="sim-coach" data-act="sim-again" aria-label="Read it again"><span>👉</span><b id="sim-coach" aria-live="polite">${now}</b><span>🗣️</span></button>
  ${body}</div>`;

export const commonActions = {
  'sim-again'() { speak(now); },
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
