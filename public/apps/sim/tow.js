// 🪝 Tow Truck: three knobs move the boom and the hook. Drive around and pick up anything.
import { sfx, tone, toast } from '../../lib/core.js';
import { simPage } from './common.js';
import { switches, pushes, pedal, knob, knobKey, flip, show, held, holdKey } from './toy.js';
import { newYard, rigging, stepTow, letGo, BED, TALL, WORLD } from './towrules.js';

let yard = newYard();
const st = { beacon: true };
let beat = 0;
const ROAD = 372; // the road's y in the drawing
const wheel = (x) => `<g class="to-wheel" data-x="${x}"><circle r="26" fill="#111827"/><circle r="14" fill="#cbd5e1"/><path d="M0 -13V13M-13 0H13" stroke="#475569" stroke-width="5"/></g>`;
const SCENE = ['🌳', '🏠', '⛽', '🌲', '🏪', '🌳', '🏭', '🌲', '🏠', '🌵', '🏰', '🌳', '⛰️', '🌲'];

function view() {
  const turn = (k, label, less, more) => knob(k, label, less, more, () => yard[k], (n) => { yard[k] = n; });
  return simPage('sim-toy sim-tow', '🪝 Tow Truck', `<div class="sim-body toy">
    <div class="toy-view"><svg id="to-pic" viewBox="0 0 1000 430" role="img" aria-label="Tow truck">
      <rect x="-500" y="-1500" width="2000" height="3000" class="toy-sky"/><text x="900" y="80" font-size="64" text-anchor="middle" data-if="!night">☀️</text><text x="900" y="80" font-size="60" text-anchor="middle" data-if="night">🌙</text>
      <rect x="-500" y="320" width="2000" height="400" fill="#4d9a4a"/>
      <g id="to-far">${SCENE.map((e, i) => `<text x="${i * 340 + 100}" y="336" font-size="100" text-anchor="middle">${e}</text>`).join('')}</g><rect x="-500" y="345" width="2000" height="1500" fill="#475569"/>
      <g id="to-world"><path d="M-600 402H5200" stroke="#fde047" stroke-width="8" stroke-dasharray="80 60"/>
        <g id="to-truck">
          <path data-if="lights" d="M150 -50l520 -60v150z" fill="#fef08a" opacity=".5"/><path data-if="work" d="M-10 -84L-420 40H-120z" fill="#fef9c3" opacity=".45"/>
          <path d="M${BED.from} -${BED.high}H20V-34H${BED.from}z" fill="#475569" stroke="#1e293b" stroke-width="4"/><path d="M${BED.from} -${BED.high}H10" stroke="#facc15" stroke-width="6"/>
          <g data-if="legs"><path d="M${BED.from + 12} -36V-2M${BED.from - 6} -2H${BED.from + 30}M-6 -36V-2M-24 -2H12" stroke="#f97316" stroke-width="10"/></g>
          <path d="M12 -30V-130H88L112 -84H140Q150 -82 150 -70V-30z" fill="#f97316" stroke="#1e293b" stroke-width="5"/><path d="M34 -120H82L102 -84H34z" fill="#7dd3fc" stroke="#1e293b" stroke-width="4"/><text x="60" y="-88" font-size="32" text-anchor="middle">🧒</text>
          <text x="80" y="-48" font-size="26" font-weight="900" fill="#fff" text-anchor="middle">TOW</text><circle cx="144" cy="-56" r="9" fill="#fef9c3" stroke="#1e293b" stroke-width="3"/>
          <g class="to-beacon"><rect x="32" y="-146" width="40" height="15" rx="5" fill="#92400e"/><g data-if="beacon" class="dr-flash"><rect x="32" y="-146" width="40" height="15" rx="5" fill="#fbbf24"/><path d="M28 -140L-20 -160V-120zM76 -140L124 -160V-120z" fill="#fde047" opacity=".7"/></g></g>
          ${wheel(-140)}${wheel(-76)}${wheel(98)}</g>
        ${yard.loads.map((l, i) => `<g id="to-load-${i}"><text y="-6" font-size="96" text-anchor="middle">${l.emoji}</text><path d="M-36 -40L0 -${TALL - 9}L36 -40" fill="none" stroke="#dc2626" stroke-width="5"/><circle cy="-${TALL}" r="9" fill="none" stroke="#dc2626" stroke-width="6"/></g>`).join('')}
        <path id="to-cable" stroke="#111827" stroke-width="4"/><path id="to-boom" stroke="#1e293b" stroke-width="24" stroke-linecap="round"/><path id="to-boom2" stroke="#facc15" stroke-width="15" stroke-linecap="round"/>
        <path id="to-hook" d="M0 -14V0M0 0Q16 2 14 14Q8 26 -6 20Q-12 16 -10 10" fill="none" stroke="#dc2626" stroke-width="8" stroke-linecap="round"/>
      </g></svg></div>
    <div class="to-controls">
      <div class="to-knobs">${turn('boom', 'Boom', 'low', 'high')}${turn('long', 'Reach', 'short', 'long')}${turn('cable', 'Hook', 'up', 'down')}</div>
      <div class="to-drive">${pedal('back', '⬅️ BACK UP')}${pedal('go', 'DRIVE ➡️', 'green')}<button class="toy-pedal red" id="to-drop" data-act="to-drop">🪝 LET GO</button></div>
      <div class="toy-panel">${switches([['beacon', '🚨', 'Beacon'], ['lights', '💡', 'Lights'], ['work', '🔦', 'Work light'], ['legs', '🦿', 'Legs'], ['night', '🌙', 'Night']], st, 'to-flip')}${pushes([['honk', '📯', 'Horn'], ['reset', '🔄', 'Start over']], 'to-push')}</div>
    </div></div>`, false);
}

function tick(dt) {
  const gas = (held('go') ? 1 : 0) - (held('back') ? 1 : 0);
  if (gas && st.legs) st.legs = false; // the legs fold up by themselves
  const what = stepTow(yard, dt, gas);
  if (what === 'hook') { tone([500, 900], 0.08, 'square'); toast(`🪝 Got the ${yard.loads[yard.hooked].name}!`); }
  if (what === 'thud') tone([110, 70], 0.18, 'square');
  if ((beat -= dt) <= 0) { beat = 0.7; if (yard.v < -5) tone([1000], 0.25, 'square'); }
  show('to-pic', st);
  const set = (id, a, v) => document.getElementById(id)?.setAttribute(a, v);
  const at = (p) => `${p.x.toFixed(1)} ${(ROAD - p.y).toFixed(1)}`;
  const { base, tip, hook } = rigging(yard);
  const cam = 560 - yard.x;
  set('to-world', 'transform', `translate(${cam.toFixed(1)} 0)`); set('to-far', 'transform', `translate(${((WORLD[0] - yard.x) * 0.8).toFixed(1)} 0)`);
  set('to-truck', 'transform', `translate(${yard.x.toFixed(1)} ${ROAD})`);
  document.querySelectorAll('.to-wheel').forEach((w) => w.setAttribute('transform', `translate(${w.dataset.x} -26) rotate(${((yard.x / 26) * 57.3 % 360).toFixed(1)})`));
  set('to-boom', 'd', `M${at(base)}L${at(tip)}`); set('to-boom2', 'd', `M${at(base)}L${at(tip)}`);
  const end = yard.hooked == null ? hook : { x: hook.x, y: yard.loads[yard.hooked].y + TALL }; // slack while the load is on the ground
  set('to-cable', 'd', `M${at(tip)}L${end.x.toFixed(1)} ${(ROAD - end.y - 12).toFixed(1)}`); set('to-hook', 'transform', `translate(${at(end)})`);
  yard.loads.forEach((l, i) => set(`to-load-${i}`, 'transform', `translate(${at(l)})`));
  const drop = document.getElementById('to-drop'); if (drop) drop.disabled = yard.hooked == null;
}

const KEYS = { ArrowRight: 'go', ArrowLeft: 'back' };
export const tow = {
  emoji: '🪝', name: 'Tow Truck', color: '#ea580c', view, tick,
  keydown(e) { if (!knobKey(e) && KEYS[e.key]) { e.preventDefault(); holdKey(e.key, KEYS[e.key]); } },
  keyup(e) { holdKey(e.key); },
  actions: {
    'to-flip'(el) { flip(st, el.dataset.k); },
    'to-drop'() { if (letGo(yard)) tone([700, 350], 0.1, 'square'); },
    'to-push'(el) {
      if (el.dataset.k === 'honk') { tone([260, 260], 0.3, 'sawtooth', 0.35); return; }
      const { boom, long, cable } = yard; yard = { ...newYard(), boom, long, cable }; sfx.pop(); // the knobs stay where they are
    },
  },
};
