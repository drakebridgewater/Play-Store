// Parts for the just-press-things simulators: switches, hold-down pedals and turning knobs.
// Nothing is ever locked or wrong: every switch works at any time.
import { tone } from '../../lib/core.js';

// ---- switches. defs: [key, emoji, name]. state[key] is true or false.
export const switches = (defs, state, act) => defs.map(([k, e, name]) => `<button class="toy-sw" data-act="${act}" data-k="${k}" aria-pressed="${!!state[k]}"><span>${e}</span><b>${name}</b><i></i></button>`).join('');
export const pushes = (defs, act) => defs.map(([k, e, name]) => `<button class="toy-sw push" data-act="${act}" data-k="${k}"><span>${e}</span><b>${name}</b></button>`).join('');
export function flip(state, k) { state[k] = !state[k]; tone(state[k] ? [440, 660] : [440, 300], 0.07, 'triangle', 0.06); }

// Shows the switches and the picture as they are now. In a drawing, class "on-<key>" is set on the
// svg for things that move, and data-if="key" (or "!key") parts appear and disappear.
export function show(svgId, state) {
  const svg = document.getElementById(svgId);
  if (!svg) return;
  const on = Object.keys(state).filter((k) => state[k] === true);
  const cls = `toy-pic ${on.map((k) => `on-${k}`).join(' ')}`;
  if (svg.getAttribute('class') === cls) return;
  svg.setAttribute('class', cls);
  for (const el of svg.querySelectorAll('[data-if]')) { const k = el.dataset.if; el.style.display = (k[0] === '!' ? !state[k.slice(1)] : state[k]) ? '' : 'none'; }
  for (const b of document.querySelectorAll('.toy-sw[aria-pressed]')) b.setAttribute('aria-pressed', !!state[b.dataset.k]);
}

// ---- pedals: work for as long as a finger is down, several at once.
const down = new Map(); // finger (or key) -> what it holds
export const held = (what) => [...down.values()].includes(what);
export const holdKey = (key, what) => { if (what) down.set(key, what); else down.delete(key); };
export const pedal = (what, label, cls = '') => `<button class="toy-pedal ${cls}" data-act="toy-hold" data-tap data-what="${what}">${label}</button>`;

// ---- knobs: drag around them. Each has a value from 0 to 1.
const knobs = {};
let turning = null; // { id, knob, a, x, y }
const deg = (v) => -135 + v * 270;
export function knob(id, label, less, more, get, set) {
  knobs[id] = { get, set };
  return `<div class="toy-knob"><button id="knob-${id}" data-act="toy-knob" data-tap data-id="${id}" role="slider" aria-label="${label}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(get() * 100)}"><i style="transform:rotate(${deg(get())}deg)"></i></button><b>${label}</b><small><span>${less}</span><span>${more}</span></small></div>`;
}
function setKnob(id, v) {
  const k = knobs[id]; const was = k.get(); const now = Math.max(0, Math.min(1, v));
  k.set(now);
  if (Math.floor(was * 12) !== Math.floor(now * 12)) tone([200 + now * 300], 0.03, 'square'); // clicks as it turns
  const el = document.getElementById(`knob-${id}`);
  if (el) { el.firstElementChild.style.transform = `rotate(${deg(now)}deg)`; el.setAttribute('aria-valuenow', Math.round(now * 100)); }
}
const angle = (e) => (Math.atan2(e.clientY - turning.y, e.clientX - turning.x) * 180) / Math.PI;
window.addEventListener('pointermove', (e) => {
  if (!turning || e.pointerId !== turning.id) return;
  const a = angle(e); const by = ((a - turning.a + 540) % 360) - 180;
  turning.a = a;
  setKnob(turning.knob, knobs[turning.knob].get() + by / 270);
});
for (const t of ['pointerup', 'pointercancel']) window.addEventListener(t, (e) => { down.delete(e.pointerId); if (turning?.id === e.pointerId) turning = null; });
for (const t of ['blur', 'hashchange']) window.addEventListener(t, () => { down.clear(); turning = null; });
// Arrow keys turn the knob that has the focus.
export function knobKey(e) {
  const id = document.activeElement?.closest?.('.toy-knob button')?.dataset.id;
  const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
  if (!id || !by) return false;
  e.preventDefault(); setKnob(id, knobs[id].get() + by * 0.04);
  return true;
}

export const toyActions = {
  'toy-hold'(el, e) {
    if (e.type !== 'click') { down.set(e.pointerId, el.dataset.what); return; }
    down.set('nudge', el.dataset.what); setTimeout(() => down.delete('nudge'), 600); // keyboard: one press is a nudge
  },
  'toy-knob'(el, e) {
    if (e.type === 'click') return;
    el.focus();
    const b = el.getBoundingClientRect();
    turning = { id: e.pointerId, knob: el.dataset.id, x: b.x + b.width / 2, y: b.y + b.height / 2 };
    turning.a = angle(e);
  },
};
