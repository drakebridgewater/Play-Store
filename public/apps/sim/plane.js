// 🛩️ Plane Buttons: a big panel of switches, and each one changes the airplane. Nothing to finish.
import { sfx, tone } from '../../lib/core.js';
import { simPage, say, pick } from './common.js';
import { switches, pushes, flip, show } from './toy.js';

const SW = [
  ['eng1', '🌀', 'Engine 1'], ['eng2', '🌀', 'Engine 2'], ['fly', '🛫', 'Fly'], ['gear', '🛞', 'Wheels'], ['flaps', '🪽', 'Flaps'], ['spoil', '🧱', 'Air brakes'],
  ['reverse', '💨', 'Reverse'], ['door', '🚪', 'Door'], ['cargo', '🧳', 'Cargo door'], ['slide', '🛝', 'Slide'], ['nose', '📡', 'Nose radar'], ['wipers', '🌧️', 'Wipers'],
  ['beam', '🔦', 'Big light'], ['strobe', '🚨', 'Blinkers'], ['cabin', '💡', 'Cabin lights'], ['belts', '💺', 'Seat belts'], ['smoke', '🌈', 'Rainbow smoke'], ['banner', '🎏', 'Banner'],
  ['night', '🌙', 'Night'], ['snow', '❄️', 'Snow'],
];
const PAINT = ['#2563eb', '#dc2626', '#16a34a', '#9333ea', '#f59e0b', '#ec4899', '#111827'];
const HELLO = ['Hello! This is your captain speaking.', 'Look out of the window! I see a cloud that looks like a bunny.', 'Snacks are coming. Who wants pretzels?', 'Please keep your dinosaurs under your seat.', 'We are going very fast. Wheee!'];
const st = { gear: true, paint: 0 };

const emoji = (e, x, y, size, extra = '') => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" ${extra}>${e}</text>`;
const engine = (k, x, y) => `<g transform="translate(${x} ${y})"><path data-if="${k}" class="pl-puff" d="M-62 -8Q-110 -14 -150 0Q-110 14 -62 8z" fill="#fdba74"/><rect x="-62" y="-26" width="112" height="52" rx="24" fill="var(--paint)" stroke="#1e293b" stroke-width="4"/>
  <ellipse cx="46" cy="0" rx="13" ry="26" fill="#1e293b"/><g class="pl-fan ${k}"><path d="M46 -22V22M38 -14L54 14M54 -14L38 14" stroke="#e2e8f0" stroke-width="4"/></g></g>`;
const wheel = (x, n) => `<g class="pl-gear" style="transform-origin:${x}px 262px"><rect x="${x - 5}" y="255" width="10" height="70" fill="#64748b"/>${Array.from({ length: n }, (_, i) => `<circle cx="${x + (i - (n - 1) / 2) * 38}" cy="332" r="19" fill="#111827" stroke="#94a3b8" stroke-width="6"/>`).join('')}</g>`;

function view() {
  return simPage('sim-toy sim-plane', '🛩️ Plane Buttons', `<div class="sim-body toy">
    <div class="toy-view"><svg id="pl-pic" viewBox="0 0 1000 430" role="img" aria-label="Airplane" style="--paint:${PAINT[st.paint]}">
      <rect x="-500" y="-1500" width="2000" height="3000" class="toy-sky"/>
      <g data-if="night">${Array.from({ length: 24 }, (_, i) => `<circle cx="${(i * 137) % 1000}" cy="${(i * 59) % 230}" r="${1.5 + (i % 3)}" fill="#fff"/>`).join('')}${emoji('🌙', 900, 80, 64)}</g>${emoji('☀️', 900, 84, 70, 'data-if="!night"')}
      <g class="pl-clouds">${[60, 380, 700, 1060, 1380, 1700].map((x, i) => emoji('☁️', x, 90 + (i % 3) * 110, 60 + (i % 3) * 20)).join('')}</g>
      <g class="pl-ground"><rect x="-500" y="350" width="2000" height="1500" fill="#4d9a4a"/><rect x="-500" y="346" width="2000" height="42" fill="#475569"/><path d="M-500 367H1500" stroke="#fff" stroke-width="5" stroke-dasharray="50 40"/></g>
      <g class="pl-plane">
        <g data-if="smoke">${['#ef4444', '#f97316', '#facc15', '#22c55e', '#3b82f6', '#a855f7'].map((c, i) => `<path class="pl-smoke" d="M130 ${166 + i * 12}Q0 ${150 + i * 14} -130 ${168 + i * 12}T-420 ${166 + i * 12}" fill="none" stroke="${c}" stroke-width="12"/>`).join('')}</g>
        <g data-if="banner"><path d="M150 120H60" stroke="#fff" stroke-width="3"/><rect x="-88" y="88" width="150" height="62" rx="6" fill="#fff" stroke="#dc2626" stroke-width="5"/><text x="-13" y="131" font-size="33" font-weight="900" fill="#dc2626" text-anchor="middle">HELLO!</text></g>
        <path d="M150 190L95 60H165L265 170z" fill="var(--paint)" stroke="#1e293b" stroke-width="4"/>${emoji('⭐', 160, 128, 40)}
        ${engine('eng2', 520, 262)}
        ${wheel(800, 1)}${wheel(470, 3)}
        <path d="M120 180Q150 160 260 158H800Q905 164 925 212Q905 262 800 266H330Q200 262 120 180z" fill="#f8fafc" stroke="#1e293b" stroke-width="4"/>
        <path d="M150 204Q190 216 300 222H918" stroke="var(--paint)" stroke-width="12" fill="none"/>
        <g data-if="nose">${emoji('📡', 905, 226, 52)}</g><path class="pl-nose" d="M862 172Q915 180 925 212Q915 246 862 256z" fill="var(--paint)" stroke="#1e293b" stroke-width="4"/>
        <path d="M806 168Q852 172 866 196H806z" fill="#7dd3fc" stroke="#1e293b" stroke-width="4"/>${emoji('🧑‍✈️', 826, 194, 24)}<path class="pl-wiper" d="M836 197V172" stroke="#111827" stroke-width="4"/>
        ${Array.from({ length: 11 }, (_, i) => `<rect class="pl-window" x="${300 + i * 38}" y="176" width="22" height="26" rx="8"/>`).join('')}
        <g data-if="cabin">${['🧒', '👵', '🐶', '👨', '🧑‍🚀', '🦖'].map((e, i) => emoji(e, 311 + i * 76, 198, 20)).join('')}</g>
        <g data-if="belts"><rect x="560" y="122" width="150" height="34" rx="8" fill="#111827"/><text x="635" y="146" font-size="20" font-weight="800" text-anchor="middle" fill="#fde047">💺 BUCKLE UP</text></g>
        <rect x="736" y="172" width="42" height="80" rx="6" fill="#1e293b"/>${emoji('👋', 757, 222, 30, 'data-if="door"')}<rect class="pl-door" x="736" y="172" width="42" height="80" rx="6" fill="#e2e8f0" stroke="#1e293b" stroke-width="4"/>
        <path data-if="door" d="M738 252L690 346M778 252L730 346M728 272h42M718 292h42M708 312h42M698 332h42" stroke="#94a3b8" stroke-width="7"/>
        <rect x="600" y="222" width="86" height="42" rx="4" fill="#1e293b"/><g data-if="cargo">${emoji('🧳', 624, 256, 30)}${emoji('🎁', 662, 256, 30)}</g><rect class="pl-cargo" x="600" y="222" width="86" height="42" rx="4" fill="#cbd5e1" stroke="#1e293b" stroke-width="4"/>
        <path data-if="slide" d="M232 226L262 238L150 346H70z" fill="#facc15" stroke="#a16207" stroke-width="5"/>
        <path class="pl-spoil" d="M400 232L440 226V210L400 216z" fill="#dc2626" stroke="#1e293b" stroke-width="3"/>
        <path d="M585 232L420 230L300 300H360z" fill="#cbd5e1" stroke="#1e293b" stroke-width="4"/><path class="pl-flap" d="M352 268L300 300H262z" fill="var(--paint)" stroke="#1e293b" stroke-width="3"/>
        ${engine('eng1', 470, 292)}
        <path data-if="reverse" class="pl-puff" d="M530 262l50 -18v14h60v10h-60v14zM530 306l50 -18v14h60v10h-60v14z" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/>
        <path data-if="beam" d="M900 236L1500 130V420z" fill="#fef08a" opacity=".55"/>
        <g data-if="strobe" class="pl-blink"><circle cx="128" cy="58" r="14" fill="#ef4444"/><circle cx="560" cy="152" r="12" fill="#ef4444"/><circle cx="296" cy="302" r="12" fill="#22c55e"/></g>
      </g>
      <g data-if="snow">${Array.from({ length: 26 }, (_, i) => `<circle class="pl-snow" cx="${(i * 83) % 1000}" cy="0" r="${4 + (i % 3) * 2}" fill="#fff" style="animation-delay:-${(i * 0.37) % 4}s"/>`).join('')}</g>
    </svg></div>
    <div class="toy-panel">${switches(SW, st, 'pl-flip')}${pushes([['paint', '🎨', 'Paint'], ['hello', '📢', 'Captain'], ['ding', '🔔', 'Ding'], ['zoom', '🚀', 'Vroom']], 'pl-push')}</div></div>`, false);
}

export const plane = {
  emoji: '🛩️', name: 'Plane Buttons', color: '#2563eb', view, tick() { show('pl-pic', st); },
  actions: {
    'pl-flip'(el) {
      const k = el.dataset.k;
      flip(st, k);
      if ((k === 'eng1' || k === 'eng2') && st[k]) tone([70, 110, 170, 250], 0.3, 'sawtooth', 0.15);
      if (k === 'belts') sfx.bell();
      if (k === 'reverse' && st[k]) tone([400, 250, 150], 0.25, 'sawtooth');
    },
    'pl-push'(el) {
      const k = el.dataset.k;
      if (k === 'paint') { st.paint = (st.paint + 1) % PAINT.length; document.getElementById('pl-pic').style.setProperty('--paint', PAINT[st.paint]); sfx.pop(); }
      if (k === 'hello') { sfx.bell(); say(pick(HELLO)); }
      if (k === 'ding') sfx.bell();
      if (k === 'zoom') tone([80, 120, 180, 260, 360, 260, 160], 0.25, 'sawtooth', 0.12);
    },
  },
};
