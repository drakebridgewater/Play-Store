// 🦖 Dino Park control room: watch the island map, fix fences, feed dinosaurs and drive the tour car.
// Things go wrong now and then, and every problem is fixed by tapping what's flashing.
import { sfx, tone, openModal, closeModal, drawModal, toast } from '../../lib/core.js';
import { simPage, coach, free, say, setHtml, rand, pick } from './common.js';

const R = 58; // paddock size on the map
const DINOS = [
  { id: 'trex', name: 'T-Rex', x: 175, y: 170, c: '#a16207', food: '🍖', fact: 'T-Rex had teeth as long as bananas!' },
  { id: 'brachio', name: 'Brachiosaurus', x: 300, y: 135, c: '#4d7c0f', food: '🌿', fact: 'Brachiosaurus was taller than a house!' },
  { id: 'trike', name: 'Triceratops', x: 425, y: 170, c: '#b45309', food: '🌿', fact: 'Triceratops means three horn face!' },
  { id: 'raptor', name: 'Velociraptor', x: 175, y: 335, c: '#0f766e', food: '🍖', fact: 'Real Velociraptors were as big as a turkey, with feathers!' },
  { id: 'ptera', name: 'Pteranodon', x: 300, y: 370, c: '#7c3aed', food: '🐟', fact: 'Pteranodon had wings wider than a car is long!' },
  { id: 'anky', name: 'Ankylosaurus', x: 425, y: 335, c: '#475569', food: '🌿', fact: 'Ankylosaurus had a tail like a hammer!' },
];
// Little drawings, all facing right, on a 100 x 80 box.
const legs = (...xs) => xs.map((x) => `<path d="M${x} 50V72h6" stroke-width="7"/>`).join('');
const eye = (x, y) => `<circle cx="${x}" cy="${y}" r="2.4" fill="#fff" stroke="#111" stroke-width="1.5"/>`;
const SHAPES = {
  trex: `<path d="M6 40Q24 50 42 44" stroke-width="10"/><ellipse cx="46" cy="43" rx="18" ry="13"/><path d="M56 36L68 20" stroke-width="14"/><rect x="62" y="8" width="32" height="13" rx="5"/><path d="M70 25H88" stroke-width="5"/><path d="M62 42l9 3v5" stroke-width="4"/>${legs(38, 52)}${eye(72, 13)}`,
  brachio: `<path d="M4 58Q14 44 28 44" stroke-width="8"/><ellipse cx="44" cy="46" rx="23" ry="14"/><path d="M60 40Q76 32 78 12" stroke-width="9"/><ellipse cx="84" cy="10" rx="10" ry="6"/>${legs(28, 40, 50, 60)}${eye(85, 8)}`,
  trike: `<path d="M6 54L20 46" stroke-width="9"/><ellipse cx="40" cy="45" rx="24" ry="16"/><circle cx="66" cy="36" r="16" fill="#fbbf24" stroke="none"/><ellipse cx="77" cy="44" rx="14" ry="10"/><path d="M72 34L84 18M80 35L94 22M89 40l5-8" stroke="#fef3c7" stroke-width="4"/>${legs(26, 38, 50, 60)}${eye(76, 42)}`,
  raptor: `<path d="M4 34Q24 44 40 42" stroke-width="7"/><ellipse cx="45" cy="42" rx="15" ry="9"/><path d="M56 38L68 22" stroke-width="8"/><path d="M66 20H90" stroke-width="9"/><path d="M58 42l10 5" stroke-width="4"/><path d="M60 16l-4-9M66 12l-2-9" stroke="#f97316" stroke-width="4"/>${legs(40, 50)}${eye(74, 18)}`,
  ptera: `<path d="M48 40L4 14Q18 40 40 50zM52 40L78 6Q74 36 60 50z" stroke-width="3"/><ellipse cx="52" cy="46" rx="16" ry="8"/><path d="M64 42L98 48L66 50z" stroke-width="3"/><path d="M66 42L52 26" stroke-width="6"/>${eye(69, 44)}`,
  anky: `<path d="M12 50H30" stroke-width="7"/><circle cx="9" cy="50" r="8"/><path d="M22 52Q46 14 72 52z" stroke-width="4"/><path d="M34 36l-3-9M46 30v-10M58 35l4-9" stroke="#fde68a" stroke-width="5"/><ellipse cx="80" cy="50" rx="11" ry="8"/>${legs(32, 44, 58)}${eye(83, 47)}`,
};
const dino = (d) => `<g fill="${d.c}" stroke="${d.c}" stroke-linecap="round" stroke-linejoin="round">${SHAPES[d.id]}</g>`;

const st = {
  dinos: DINOS.map((d) => ({ ...d, px: d.x, py: d.y, tx: d.x, ty: d.y, left: false, fence: true, off: 0, hungry: false, out: false })),
  car: { a: 0, speed: 0, go: true, lights: false, stuck: false },
  next: 7, fixed: 0, storm: 0,
};
const loose = () => st.dinos.find((d) => d.out);
const road = (a) => [300 + Math.cos(a) * 255, 252 + Math.sin(a) * 210];

function view() {
  return simPage('sim-park', '🦖 Dino Park', `<div class="sim-body pk">
    <section class="pk-bezel pk-map">
      <svg viewBox="0 0 600 504" role="group" aria-label="Island map">
        <rect width="600" height="504" fill="#2563eb"/><ellipse cx="300" cy="252" rx="292" ry="244" fill="#fde68a"/><ellipse cx="300" cy="252" rx="282" ry="234" fill="#3f8f5b"/>
        <path d="M60 300Q150 230 232 262T540 230" fill="none" stroke="#38bdf8" stroke-width="9" opacity=".6"/>
        <ellipse cx="300" cy="252" rx="255" ry="210" fill="none" stroke="#d6d3c4" stroke-width="16"/><ellipse cx="300" cy="252" rx="255" ry="210" fill="none" stroke="#78716c" stroke-width="2" stroke-dasharray="10 10"/>
        <text x="300" y="266" font-size="40" text-anchor="middle">🏢</text>
        ${DINOS.map((d) => `<g class="pk-pad" id="pk-pad-${d.id}" data-act="pk-tap" data-id="${d.id}" role="button" tabindex="0" aria-label="${d.name}">
          <polygon points="${[0, 1, 2, 3, 4, 5].map((i) => { const a = (i + 0.5) * Math.PI / 3; return `${(d.x + R * Math.cos(a)).toFixed(0)},${(d.y + R * Math.sin(a)).toFixed(0)}`; }).join(' ')}"/>
          <text x="${d.x}" y="${d.y + 50}" class="pk-name">${d.name}</text><text x="${d.x}" y="${d.y - 32}" class="pk-flag" id="pk-flag-${d.id}"></text></g>`).join('')}
        <g id="pk-car"><circle r="19" fill="#fff" stroke="#dc2626" stroke-width="4"/><text font-size="24" text-anchor="middle" y="9">🚙</text></g>
        ${DINOS.map((d) => `<g id="pk-d-${d.id}" class="pk-dino" data-act="pk-tap" data-id="${d.id}"><rect width="100" height="80" fill="transparent"/>${dino(d)}</g>`).join('')}
        <rect id="pk-storm" width="600" height="504" fill="#1e1b4b" pointer-events="none"/>
      </svg>
    </section>
    <section class="pk-side">
      <div class="pk-bezel"><h3>TOUR CAR</h3><div id="pk-carbox" class="pk-screen"></div>
        <div class="pk-keys"><button data-act="pk-go">⏯️ Go / Stop</button><button data-act="pk-lights">💡 Lights</button><button data-act="pk-honk">📯 Honk</button></div></div>
      <div class="pk-bezel"><h3>GLITCHES</h3><div id="pk-rows" class="pk-rows"></div></div>
      <div class="pk-keys"><button data-act="pk-storm">⛈️ Make a storm!</button><span class="pk-score">🔧 <b id="pk-fixed"></b> fixed</span></div>
    </section></div>`);
}

const status = (d) => (d.out ? ['bad', 'ESCAPED', '🚨'] : !d.fence ? ['bad', 'FAILED', '⚡'] : d.hungry ? ['warn', 'HUNGRY', d.food] : ['ok', 'CLEAR', '']);

function trouble() {
  const calm = st.dinos.filter((d) => d.fence && !d.hungry && !d.out);
  const kind = Math.random();
  if (kind < 0.2 && !st.car.stuck) { st.car.stuck = true; sfx.huh(); return; }
  if (!calm.length || st.dinos.length - calm.length >= 2) return; // two problems at a time is plenty
  const d = pick(calm);
  if (kind < 0.6) { d.fence = false; d.off = 0; sfx.buzz(); } else { d.hungry = true; sfx.huh(); }
}

function advise() {
  const out = loose();
  if (out && !out.fence) return `The ${out.name} got out! First fix its fence. Tap it!`;
  if (out) return `Fence fixed! Now tap the ${out.name} to call it home with a snack.`;
  const off = st.dinos.find((d) => !d.fence);
  if (off) return `Uh oh! The ${off.name} fence is broken. Tap it to fix it!`;
  if (st.car.stuck) return 'The tour car is not responding! Tap Restart the car.';
  const h = st.dinos.find((d) => d.hungry);
  if (h) return `The ${h.name} is hungry. Tap it to feed it!`;
  return 'All clear! Tap a dinosaur to hear it roar.';
}

function tick(dt) {
  if (!free() && (st.next -= dt) <= 0) { st.next = rand(12, 20); trouble(); }
  st.storm = Math.max(0, st.storm - dt);
  for (const d of st.dinos) {
    if (!d.fence && !d.out && (d.off += dt) > (free() ? 2 : 20)) { d.out = true; [d.tx, d.ty] = road(Math.atan2(d.y - 252, d.x - 300)); sfx.buzz(); }
    const dx = d.tx - d.px; const dy = d.ty - d.py; const len = Math.hypot(dx, dy);
    const v = (d.out || Math.hypot(d.px - d.x, d.py - d.y) > R ? 45 : 9) * dt;
    if (len > v) { d.px += (dx / len) * v; d.py += (dy / len) * v; d.left = dx < 0; } else if (!d.out && Math.random() < dt / 2) { d.tx = d.x + rand(-26, 26); d.ty = d.y + rand(-12, 14); }
    document.getElementById(`pk-d-${d.id}`)?.setAttribute('transform', `translate(${d.px.toFixed(1)} ${d.py.toFixed(1)}) scale(${d.left ? -0.62 : 0.62} .62) translate(-50 -44)`);
    const [cls, , flag] = status(d);
    document.getElementById(`pk-pad-${d.id}`)?.setAttribute('class', `pk-pad ${d.fence ? '' : 'off'} ${cls}`);
    const f = document.getElementById(`pk-flag-${d.id}`); if (f && f.textContent !== flag) f.textContent = flag;
  }
  const c = st.car; const out = loose();
  const want = c.go && !c.stuck && !out ? 20 : 0;
  c.speed += Math.max(-25 * dt, Math.min(10 * dt, want - c.speed));
  c.a += c.speed * 0.006 * dt;
  document.getElementById('pk-car')?.setAttribute('transform', `translate(${road(c.a).map((n) => n.toFixed(1)).join(' ')})`);
  document.getElementById('pk-storm')?.setAttribute('opacity', st.storm ? (0.35 + 0.15 * Math.sin(st.storm * 3)).toFixed(2) : '0');
  setHtml('pk-carbox', `<span class="pk-suv ${c.lights ? 'lit' : ''}">🚙</span><b class="pk-mph">${Math.round(c.speed)} mph</b>${c.stuck ? '<button class="pk-tag bad" data-act="pk-restart">NOT RESPONDING · 🔄 Restart the car</button>'
    : out ? '<span class="pk-tag bad">DINO ON THE ROAD!</span>' : `<span class="pk-tag ok">${c.go ? 'DRIVING' : 'PARKED'}</span>`}`);
  setHtml('pk-rows', st.dinos.map((d) => { const [cls, word, flag] = status(d); return `<button data-act="pk-row" data-id="${d.id}"><span class="pk-tag ${cls}">${word}</span> ${d.name} ${flag}</button>`; }).join(''));
  setHtml('pk-fixed', String(st.fixed));
  coach(advise());
}

const roar = (d) => (d.id === 'ptera' || d.id === 'raptor' ? tone([900, 1200, 800], 0.18, 'sawtooth', 0.12) : tone([130, 95, 70], 0.4, 'sawtooth', 0.18));

// ⚡ Flip the switches in the order shown.
const SWITCHES = [['#dc2626', '▲'], ['#2563eb', '■'], ['#16a34a', '●'], ['#ca8a04', '★']];
function fixFence(d) {
  const order = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
  const spots = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
  let n = 0;
  const key = (i, extra) => `<span class="pk-key ${extra}" style="--c:${SWITCHES[i][0]}">${SWITCHES[i][1]}</span>`;
  openModal({
    render: () => `<div class="sheet pk-fix"><button class="btn icon close" data-act="close" aria-label="Close">✕</button>
      <h2>⚡ Fix the ${d.name} fence</h2><p class="center">Flip the switches in this order:</p>
      <div class="pk-order">${order.map((i, at) => key(i, at < n ? 'done' : at === n ? 'now' : '')).join('<i>→</i>')}</div>
      <div class="pk-switches">${spots.map((i) => `<button data-act="flip" data-tap data-i="${i}" class="${order.indexOf(i) < n ? 'on' : ''}" style="--c:${SWITCHES[i][0]}" aria-label="Switch ${SWITCHES[i][1]}"><b>${SWITCHES[i][1]}</b><span>${order.indexOf(i) < n ? 'ON' : 'OFF'}</span></button>`).join('')}</div></div>`,
    act(a, el) {
      const i = Number(el.dataset.i);
      if (a !== 'flip' || order.indexOf(i) < n) return;
      if (i !== order[n]) { sfx.huh(); toast(`Look for ${SWITCHES[order[n]][1]}`); return; }
      n++; sfx.pop(); drawModal();
      if (n === 4) { d.fence = true; st.fixed++; sfx.kaching(); closeModal(); toast('⚡ Fence is ON!'); }
    },
  });
}

export const park = {
  emoji: '🦖', name: 'Dino Park', color: '#64748b', view, tick,
  keydown(e) { const p = e.target.closest?.('.pk-pad'); if (p && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); park.actions['pk-tap'](p); } },
  actions: {
    'pk-tap'(el) {
      const d = st.dinos.find((x) => x.id === el.dataset.id);
      if (!d.fence) { fixFence(d); return; }
      if (d.out) { d.out = false; d.hungry = false; d.tx = d.x; d.ty = d.y; st.fixed++; sfx.kaching(); toast(`${d.food} Good ${d.name}! Going home.`); return; }
      if (d.hungry) { d.hungry = false; st.fixed++; sfx.pop(); toast(`${d.food} Yum! Thank you!`); return; }
      roar(d); toast(d.fact); say(d.fact);
    },
    // Free play: each row is a switch. Off lets the dinosaur out, on brings it home.
    'pk-row'(el) {
      if (!free()) { park.actions['pk-tap'](el); return; }
      const d = st.dinos.find((x) => x.id === el.dataset.id);
      d.fence = !d.fence; d.off = 0; d.hungry = false;
      if (d.fence) { d.out = false; d.tx = d.x; d.ty = d.y; sfx.pop(); } else sfx.buzz();
    },
    'pk-go'() { st.car.go = !st.car.go; sfx.pop(); },
    'pk-lights'() { st.car.lights = !st.car.lights; sfx.pop(); },
    'pk-honk'() { tone([420, 420], 0.18, 'square', 0.22); },
    'pk-restart'() { st.car.stuck = false; st.car.go = true; st.fixed++; sfx.kaching(); toast('🚙 Vroom! The car works again.'); },
    'pk-storm'() {
      if (st.storm) return;
      st.storm = 8; tone([90, 60, 45], 0.6, 'sawtooth', 0.25);
      for (const d of st.dinos.filter((x) => x.fence && !x.out).sort(() => Math.random() - 0.5).slice(0, 3)) { d.fence = false; d.off = 0; }
    },
  },
};
