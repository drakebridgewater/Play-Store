// 🚌 Drive: a car, a bus and a semi truck. Hold the pedals to go, and press whatever looks fun.
import { sfx, tone, render } from '../../lib/core.js';
import { simPage, say, pick, setHtml } from './common.js';
import { engine, engineOff, starter, horn, air, backingBeep } from './synth.js';
import { switches, pushes, pedal, flip, show, held, holdKey } from './toy.js';

const em = (e, x, y, size, extra = '') => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" ${extra}>${e}</text>`;
const wheel = (x, r = 32) => `<g class="dr-wheel" data-x="${x}" data-r="${r}"><circle r="${r}" fill="#111827"/><circle r="${r * 0.55}" fill="#cbd5e1"/><path d="M0 ${-r * 0.5}V${r * 0.5}M${-r * 0.5} 0H${r * 0.5}" stroke="#475569" stroke-width="5"/></g>`;
// Lights that every vehicle has, at its own front (x, y) and back.
const lamps = (fx, fy, bx, by) => `<path data-if="lights" d="M${fx} ${fy}l1000 -95v310z" fill="#fef08a" opacity=".5"/><path data-if="high" d="M${fx} ${fy}l1000 -283v417z" fill="#fef9c3" opacity=".5"/>
  <circle cx="${fx - 8}" cy="${fy}" r="13" fill="#fef9c3" stroke="#1e293b" stroke-width="3"/><rect x="${bx}" y="${by - 14}" width="12" height="28" rx="4" class="dr-brake"/>
  <g class="dr-blink f"><circle cx="${fx - 10}" cy="${fy + 26}" r="11" fill="#fb923c"/></g><g class="dr-blink b"><circle cx="${bx + 8}" cy="${by + 28}" r="11" fill="#fb923c"/></g>`;
const smoke = (x, y) => `<g data-if="key" class="dr-smoke">${[0, 1, 2].map((i) => `<circle cx="${x}" cy="${y}" r="9" fill="#94a3b8" style="animation-delay:-${i * 0.5}s"/>`).join('')}</g>`;
const notes = (x, y) => `<g data-if="radio">${em('🎵', x, y, 38, 'class="dr-note"')}${em('🎶', x + 44, y - 16, 38, 'class="dr-note" style="animation-delay:-.6s"')}</g>`;

// Drawn facing right with the road at y = 0, up is minus.
const RIGS = {
  car: {
    e: '🚗', name: 'Car', top: 90, horn: { notes: [415, 523], secs: 0.2, times: 2 },
    sw: [['roof', '☀️', 'Open roof'], ['trunk', '🧳', 'Trunk'], ['window', '🪟', 'Window'], ['surf', '🏄', 'Surfing']],
    art: `${smoke(-172, -34)}<g class="dr-trunk"><path d="M-160 -100H-92V-88H-160z" fill="#b91c1c" stroke="#1e293b" stroke-width="4"/></g>${em('🧸', -124, -92, 38, 'data-if="trunk"')}
      ${em('🧒', 2, -106, 46)}${em('🐶', -52, -106, 40)}<path data-if="!window" d="M-84 -98L-56 -148H36L74 -98z" fill="#7dd3fc" opacity=".55"/>
      <g data-if="!roof"><path d="M-92 -96L-60 -156H40L84 -96" fill="none" stroke="#dc2626" stroke-width="13" stroke-linejoin="round"/><path d="M-10 -156V-96" stroke="#dc2626" stroke-width="9"/></g><path data-if="roof" d="M42 -150L84 -96" stroke="#dc2626" stroke-width="10"/>
      <path class="dr-wiper" d="M80 -100L58 -138" stroke="#111827" stroke-width="5"/>
      <path d="M-168 -30V-84Q-164 -100 -146 -100H92Q168 -92 176 -56V-30z" fill="#dc2626" stroke="#1e293b" stroke-width="4"/><path d="M-14 -96V-34M-24 -74h-20" stroke="#7f1d1d" stroke-width="4"/>
      <g data-if="surf"><path d="M-120 -172Q0 -196 130 -172Q0 -158 -120 -172z" fill="#22d3ee" stroke="#0e7490" stroke-width="4"/></g>${lamps(178, -66, -172, -66)}${notes(110, -170)}${wheel(-100)}${wheel(104)}`,
  },
  bus: {
    e: '🚌', name: 'Bus', top: 55, horn: { notes: [311, 392], secs: 0.6 }, wide: true,
    sw: [['door', '🚪', 'Bus door'], ['stop', '🛑', 'Stop sign'], ['kneel', '⬇️', 'Kneel down'], ['inside', '💡', 'Inside lights'], ['ramp', '♿', 'Ramp']],
    art: `${smoke(-262, -26)}<path d="M-255 -28V-186Q-250 -206 -230 -206H196Q250 -204 254 -150V-28z" fill="#facc15" stroke="#1e293b" stroke-width="5"/><path d="M-255 -78H254M-255 -62H254" stroke="#1e293b" stroke-width="5"/>
      ${[0, 1, 2, 3, 4].map((i) => `<rect class="dr-win" x="${-236 + i * 72}" y="-180" width="60" height="58" rx="8"/>${em(['👧', '👴', '🐻', '👩', '🦖'][i], -206 + i * 72, -130, 42)}`).join('')}
      <path d="M214 -184Q244 -180 247 -120H214z" fill="#7dd3fc" stroke="#1e293b" stroke-width="4"/>${em('🧑‍✈️', 226, -126, 26)}<path class="dr-wiper" d="M240 -122L228 -170" stroke="#111827" stroke-width="5"/>
      <rect x="132" y="-184" width="66" height="152" rx="6" fill="#1e293b"/>${em('👋', 165, -92, 40, 'data-if="door"')}<g class="dr-door"><rect x="132" y="-184" width="66" height="152" rx="6" fill="#bae6fd" stroke="#1e293b" stroke-width="5"/><path d="M165 -184V-32" stroke="#1e293b" stroke-width="5"/></g>
      <path data-if="ramp" d="M130 -34H200L236 0H94z" fill="#94a3b8" stroke="#1e293b" stroke-width="4"/>
      <g data-if="stop"><path d="M-14 -96h-20" stroke="#1e293b" stroke-width="6"/><polygon points="-58,-128 -34,-128 -18,-112 -18,-88 -34,-72 -58,-72 -74,-88 -74,-112" fill="#dc2626" stroke="#fff" stroke-width="4"/><text x="-46" y="-94" font-size="18" font-weight="900" fill="#fff" text-anchor="middle">STOP</text><g class="dr-flash"><circle cx="-62" cy="-134" r="8" fill="#ef4444"/><circle cx="-30" cy="-134" r="8" fill="#ef4444"/></g></g>
      <rect x="-110" y="-236" width="240" height="34" rx="6" fill="#111827"/><text id="dr-sign" x="10" y="-212" font-size="23" font-weight="800" fill="#fb923c" text-anchor="middle"></text>
      ${lamps(256, -56, -260, -60)}${notes(200, -226)}${wheel(-160, 34)}${wheel(66, 34)}`,
  },
  semi: {
    e: '🚛', name: 'Semi truck', top: 45, horn: { notes: [185, 233, 277], secs: 1.1 }, wide: true,
    sw: [['doors', '📦', 'Back doors'], ['unhook', '🔗', 'Unhook trailer'], ['party', '🎄', 'Party lights'], ['bed', '🛏️', 'Bed light'], ['hood', '🔧', 'Open hood']],
    art: `<g id="dr-trailer"><rect x="-340" y="-216" width="390" height="172" rx="6" fill="#f8fafc" stroke="#1e293b" stroke-width="5"/>${em('🍌', -240, -106, 64)}<text x="-110" y="-116" font-size="42" font-weight="900" fill="#ca8a04" text-anchor="middle">BANANAS</text>
        <g data-if="doors"><rect x="-342" y="-208" width="66" height="156" fill="#1e293b"/>${em('🐵', -308, -70, 48)}${em('📦', -308, -130, 44)}<path d="M-342 -212L-390 -196V-36L-342 -48z" fill="#cbd5e1" stroke="#1e293b" stroke-width="4"/></g>
        <g data-if="party" class="dr-party">${Array.from({ length: 12 }, (_, i) => `<circle cx="${-324 + i * 33}" cy="-216" r="8" fill="${['#ef4444', '#facc15', '#22c55e', '#38bdf8'][i % 4]}"/>`).join('')}</g>
        <path data-if="unhook" d="M10 -44V-2M-6 -2H26" stroke="#475569" stroke-width="9"/>${wheel(-290, 30)}${wheel(-222, 30)}</g>
      ${smoke(92, -262)}<rect x="86" y="-256" width="13" height="120" fill="#94a3b8" stroke="#1e293b" stroke-width="3"/><rect x="-20" y="-52" width="180" height="20" fill="#475569"/>
      <path d="M104 -40V-214H190L226 -136H318Q332 -130 332 -110V-40z" fill="#2563eb" stroke="#1e293b" stroke-width="5"/><g data-if="hood">${em('⚙️', 280, -138, 44)}</g><path class="dr-hood" d="M230 -136H318Q332 -130 332 -112H230z" fill="#1d4ed8" stroke="#1e293b" stroke-width="4"/>
      <rect x="112" y="-196" width="26" height="30" rx="5" class="dr-bed"/><path d="M150 -200H184L212 -138H150z" fill="#7dd3fc" stroke="#1e293b" stroke-width="4"/>${em('🧑', 172, -144, 38)}<path class="dr-wiper" d="M208 -140L188 -186" stroke="#111827" stroke-width="5"/>
      ${lamps(334, -84, -20, -46)}${notes(230, -226)}${wheel(24, 32)}${wheel(118, 32)}${wheel(280, 32)}`,
  },
};
const COMMON = [['key', '🔑', 'Engine'], ['lights', '💡', 'Lights'], ['high', '🔦', 'Bright lights'], ['left', '⬅️', 'Left blinker'], ['right', '➡️', 'Right blinker'], ['hazard', '⚠️', 'Hazards'], ['wipers', '🧹', 'Wipers'], ['radio', '📻', 'Radio'], ['back', '🔙', 'Reverse'], ['night', '🌙', 'Night'], ['rain', '🌧️', 'Rain']];
const SIGNS = ['TO THE ZOO', 'TO SCHOOL', 'TO THE BEACH', 'TO THE MOON', 'TO GRANDMA'];
const TALK = { car: ['Are we there yet?', 'I want ice cream!', 'Woof woof!'], bus: ['Next stop, the zoo!', 'Please hold on tight!', 'All aboard!'], semi: ['Breaker breaker, this is Banana Truck!', 'Ten four, good buddy!', 'I have one million bananas.'] };
const SCENE = ['🌳', '🏠', '🌲', '🐄', '⛽', '🌳', '🏫', '🐎', '🌲', '🏪', '🌻', '🎡'];

let rig = 'car';
const st = {}; // the switches stay as he left them when he changes vehicle
let v = 0; let x = 0; let away = 0; let sign = 0; let beat = 0;

function view() {
  const r = RIGS[rig];
  return simPage('sim-toy sim-drive', '🚌 Drive', `<div class="sim-body toy">
    <div class="toy-view"><svg id="dr-pic" viewBox="0 0 1000 430" role="img" aria-label="${r.name}">
      <rect x="-500" y="-1500" width="2000" height="3000" class="toy-sky"/>${em('☀️', 880, 90, 70, 'data-if="!night"')}${em('🌙', 880, 90, 64, 'data-if="night"')}
      <rect x="-500" y="250" width="2000" height="400" fill="#4d9a4a"/><g id="dr-scene">${SCENE.map((e, i) => em(e, 0, 268, i % 3 ? 84 : 110)).join('')}</g>
      <rect x="-500" y="290" width="2000" height="1500" fill="#475569"/><path id="dr-line" d="M-500 392H1700" stroke="#fde047" stroke-width="9" stroke-dasharray="80 60"/>
      <g transform="translate(${r.wide ? 500 : 480} 345)"><g class="dr-rig ${rig}">${r.art}</g></g>
      <g data-if="rain" class="dr-rain">${Array.from({ length: 40 }, (_, i) => `<path d="M${(i * 71) % 1000} ${(i * 97) % 430}l-10 32" stroke="#bae6fd" stroke-width="4"/>`).join('')}</g></svg></div>
    <div class="dr-pick">${Object.entries(RIGS).map(([k, o]) => `<button data-act="dr-rig" data-k="${k}" aria-pressed="${k === rig}">${o.e} ${o.name}</button>`).join('')}<b id="dr-mph"></b></div>
    <div class="dr-controls"><div class="toy-panel">${switches([...COMMON, ...r.sw], st, 'dr-flip')}${pushes([['honk', '📯', 'Horn'], ['talk', '🎙️', 'Talk'], ...(rig === 'bus' ? [['sign', '🪧', 'Change sign']] : []), ...(rig === 'car' ? [] : [['psst', '💨', 'Air brake']])], 'dr-push')}</div>
      <div class="dr-pedals">${pedal('brake', 'BRAKE', 'red')}${pedal('gas', 'GAS', 'green')}</div></div></div>`, false);
}

function tick(dt) {
  const gas = held('gas'); const brake = held('brake');
  if (gas && !st.key) { st.key = true; starter(); } // the pedal starts the engine too
  const want = gas ? (st.back ? -20 : 65) : 0;
  const rate = brake ? 60 : gas ? (Math.sign(want) === -Math.sign(v) ? 45 : 16) : 9;
  const was = v;
  v += Math.max(-rate * dt, Math.min(rate * dt, (brake ? 0 : want) - v));
  x += v * 9 * dt;
  if (st.key) engine(rig, v, gas); else engineOff();
  if (brake && was && !v && rig !== 'car') air(); // big brakes let their air out when it stops
  // An unhooked trailer stays where it was left; hooking it up brings it back.
  away = st.unhook ? Math.max(-3000, Math.min(0, away - v * 9 * dt)) : Math.min(0, away + 900 * dt);
  show('dr-pic', st);
  const pic = document.getElementById('dr-pic');
  pic.classList.toggle('braking', brake);
  if ((beat -= dt) <= 0) { const backing = st.back && Math.abs(v) > 1; beat = backing ? 0.9 : 0.5; if (backing) backingBeep(); else if (st.left || st.right || st.hazard) tone([900], 0.02, 'square'); }
  pic.querySelectorAll('.dr-wheel').forEach((w) => { const r = Number(w.dataset.r); const moved = w.parentNode.id === 'dr-trailer' ? x + away : x; w.setAttribute('transform', `translate(${w.dataset.x} ${-r}) rotate(${((moved / r) * 57.3 % 360).toFixed(1)})`); });
  document.getElementById('dr-trailer')?.setAttribute('transform', `translate(${away.toFixed(1)} 0)`);
  document.getElementById('dr-line').setAttribute('stroke-dashoffset', (x % 140).toFixed(1));
  const wide = SCENE.length * 230;
  [...document.getElementById('dr-scene').children].forEach((t, i) => t.setAttribute('x', (((i * 230 - x * 0.7) % wide + wide) % wide - 400).toFixed(1)));
  setHtml('dr-mph', `${Math.round(Math.abs(v))} mph`);
  const s = document.getElementById('dr-sign'); if (s && s.textContent !== SIGNS[sign]) s.textContent = SIGNS[sign];
}

const KEYS = { ArrowRight: 'gas', ArrowUp: 'gas', ArrowLeft: 'brake', ArrowDown: 'brake' };
export const drive = {
  emoji: '🚌', name: 'Drive', color: '#ca8a04', view, tick,
  keydown(e) { if (KEYS[e.key]) { e.preventDefault(); holdKey(e.key, KEYS[e.key]); } },
  keyup(e) { holdKey(e.key); },
  actions: {
    'dr-rig'(el) { rig = el.dataset.k; away = 0; st.unhook = false; v = 0; sfx.pop(); render(); },
    'dr-flip'(el) {
      const k = el.dataset.k;
      flip(st, k);
      if (k === 'key' && st.key) starter();
      if (k === 'radio' && st.radio) tone([523, 659, 784, 659, 523, 784, 1047], 0.16, 'triangle', 0.15);
      if (k === 'kneel' || k === 'door') air(0.5);
    },
    'dr-push'(el) {
      const k = el.dataset.k;
      if (k === 'honk') horn(RIGS[rig].horn);
      if (k === 'talk') say(pick(TALK[rig]));
      if (k === 'sign') { sign = (sign + 1) % SIGNS.length; sfx.pop(); }
      if (k === 'psst') air();
    },
  },
};
