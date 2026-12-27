// ✈️ Cockpit: fly from one airport to the next. One control glows at a time and the helper line says why.
// Chunky blue and orange switches with green lights, like his favorite board game. The rules are in flight.js.
import { sfx, tone, toast, render } from '../../lib/core.js';
import { simPage, coach, free, say, setHtml, canvas2d } from './common.js';
import { newFlight, STEPS, advice, fly, offCourse, HIGH } from './flight.js';

let f = newFlight();
let hold = { id: null, x: 0, y: 0 }; // which way the stick is held
const DIR = { up: [0, 1], down: [0, -1], left: [-1, 0], right: [1, 0] };
const grab = (dir, id) => { const [x, y] = DIR[dir]; hold = { id, x, y }; };
const letGo = () => { hold = { id: null, x: 0, y: 0 }; };
for (const t of ['pointerup', 'pointercancel']) window.addEventListener(t, (e) => { if (hold.id === e.pointerId) letGo(); });
window.addEventListener('blur', letGo);

const sw = (id, emoji, name, on, off, side) => `<button class="cp-sw ${side}" id="cp-${id}" data-act="cp-switch" data-id="${id}" data-on="${on}" data-off="${off}"><span class="e">${emoji}</span><b>${name}</b><i class="lamp"></i><span class="w"></span></button>`;
const stick = (dir, arrow) => `<button class="cp-dir ${dir}" id="cp-${dir}" data-act="cp-stick" data-tap data-dir="${dir}" aria-label="${dir}">${arrow}</button>`;

const point = (deg, r) => { const a = (deg * Math.PI) / 180; return `${(100 + Math.sin(a) * r).toFixed(1)} ${(100 - Math.cos(a) * r).toFixed(1)}`; };
const speedDeg = (s) => -120 + (s / 200) * 240;

function view() {
  return simPage('sim-cockpit', '✈️ Cockpit', `<div class="sim-body cp">
    <div class="cp-window"><canvas id="cp-view" aria-label="Out of the window"></canvas></div>
    <div class="cp-track" id="cp-track"></div>
    <div class="cp-panel">
      <div class="cp-col">${sw('engine', '🔑', 'Engine', 'ON', 'OFF', 'blue')}${sw('flaps', '🪽', 'Flaps', 'DOWN', 'UP', 'blue')}${sw('gear', '🛞', 'Wheels', 'DOWN', 'UP', 'blue')}</div>
      <div class="cp-dials">
        <figure><svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="96" class="face"/><path d="M${point(speedDeg(0), 78)}A78 78 0 1 1 ${point(speedDeg(200), 78)}" class="arc"/><path d="M${point(speedDeg(100), 78)}A78 78 0 0 1 ${point(speedDeg(180), 78)}" class="arc go"/>
          ${[0, 50, 100, 150, 200].map((n) => { const [x, y] = point(speedDeg(n), 54).split(' '); return `<text x="${x}" y="${+y + 6}">${n}</text>`; }).join('')}
          <path id="cp-needle" d="M100 100V34" class="needle"/><circle cx="100" cy="100" r="8" fill="#fff"/><text x="100" y="170" class="big" id="cp-speed"></text></svg><figcaption>Speed</figcaption></figure>
        <figure><svg viewBox="0 0 200 200"><clipPath id="cp-clip"><circle cx="100" cy="100" r="88"/></clipPath><circle cx="100" cy="100" r="96" class="face"/>
          <g clip-path="url(#cp-clip)"><g id="cp-horizon"><rect x="-100" y="-200" width="400" height="300" fill="#38bdf8"/><rect x="-100" y="100" width="400" height="300" fill="#a16207"/><path d="M-100 100H300M70 70H130M80 85H120M70 130H130M80 115H120" stroke="#fff" stroke-width="3"/></g></g>
          <path d="M40 100H80L100 112L120 100H160" fill="none" stroke="#fde047" stroke-width="7"/></svg><figcaption>Tilt</figcaption></figure>
        <figure><svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="96" class="face"/><g id="cp-compass">${['N', 'E', 'S', 'W'].map((c, i) => `<text x="100" y="42" class="big" transform="rotate(${i * 90} 100 100)">${c}</text>`).join('')}<text x="100" y="72" style="font-size:30px" transform="rotate(90 100 100)">⭐</text></g>
          <text x="100" y="116" style="font-size:44px">✈️</text><path d="M100 2L90 20H110z" fill="#fde047"/></svg><figcaption>Compass</figcaption></figure>
        <figure class="cp-alt"><div class="cp-bar"><i id="cp-altbar"></i><s></s></div><b id="cp-alt"></b><figcaption>Height (feet)</figcaption></figure>
      </div>
      <div class="cp-stick">${stick('up', '⬆️')}${stick('left', '⬅️')}<span>STEER</span>${stick('right', '➡️')}${stick('down', '⬇️')}</div>
      <div class="cp-power" id="cp-power"><b>POWER</b>${[5, 4, 3, 2, 1, 0].map((n) => `<button data-act="cp-power" data-tap data-n="${n}" aria-label="Power ${n}">${n}</button>`).join('')}</div>
      <div class="cp-col">${sw('brakes', '🛑', 'Brakes', 'ON', 'OFF', 'orange')}${sw('lights', '💡', 'Lights', 'ON', 'OFF', 'orange')}${sw('belts', '💺', 'Seat belts', 'ON', 'OFF', 'orange')}</div>
    </div>
    <div class="row cp-extra"><button class="btn" data-act="cp-hello">📢 Talk to the passengers</button><button class="btn primary" id="cp-again" data-act="cp-again">🔄 Fly again</button></div>
  </div>`);
}

const CLOUDS = Array.from({ length: 16 }, (_, i) => ({ a: i * 22.5 + (i * 7) % 11, up: 6 + (i * 13) % 26, s: 26 + (i * 17) % 34 }));
const turn = (a) => ((a - f.heading + 540) % 360) - 180;

function drawWindow() {
  const c = canvas2d('cp-view');
  if (!c) return;
  const { g, w, h } = c; const deg = w / 70; // pixels for one degree
  const big = Math.hypot(w, h);
  const horizon = h * 0.55 + f.pitch * h * 0.018;
  g.save();
  g.translate(w / 2, h / 2); g.rotate((-f.roll * Math.PI) / 180); g.translate(-w / 2, -h / 2);
  const sky = g.createLinearGradient(0, horizon - h, 0, horizon);
  sky.addColorStop(0, '#0284c7'); sky.addColorStop(1, '#bae6fd');
  g.fillStyle = sky; g.fillRect(-big, horizon - big * 1.5, big * 3, big * 1.5);
  g.fillStyle = '#4d9a4a'; g.fillRect(-big, horizon, big * 3, big * 1.5);
  g.font = `${h * 0.1}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const deep = big * 0.75; // from the horizon down to under our feet
  // Field stripes rush by faster the lower we fly.
  const flow = (f.dist / (14 + f.alt / 25)) % 1;
  g.fillStyle = 'rgba(20,83,45,.25)';
  for (let i = 0; i < 9; i++) { const z = i + 1 - flow; const y = deep / z / 1.4; g.fillRect(-big, horizon + y, big * 3, Math.max(1, y * 0.14)); }
  // The runway: straight ahead on the ground, or at the airport when it's time to land.
  if (f.alt === 0 || f.step >= 8 || free()) {
    const x = f.alt === 0 ? w / 2 : w / 2 + offCourse(f) * deg;
    const near = f.alt === 0 ? 1 : Math.min(1, 260 / (f.alt + 260));
    const bottom = horizon + 14 + deep * near; const wide = 14 + w * 0.42 * near; const tip = 5 + 5 * near;
    g.fillStyle = '#374151';
    g.beginPath(); g.moveTo(x - tip, horizon + 3); g.lineTo(x + tip, horizon + 3); g.lineTo(w / 2 + (x - w / 2) * (1 - near * 0.5) + wide, bottom); g.lineTo(w / 2 + (x - w / 2) * (1 - near * 0.5) - wide, bottom); g.fill();
    const foot = w / 2 + (x - w / 2) * (1 - near * 0.5);
    g.fillStyle = '#fff';
    for (let i = 0; i < 7; i++) {
      const t0 = 1 / (i + 1 - ((f.dist / 40) % 1)) / 1.6; if (t0 > 1) continue; const t1 = Math.min(1, t0 * 1.25);
      const p = (t) => [x + (foot - x) * t, horizon + 3 + (bottom - horizon - 3) * t, (tip + (wide - tip) * t) * 0.06];
      const [ax, ay, aw] = p(t0); const [bx, by, bw] = p(t1);
      g.beginPath(); g.moveTo(ax - aw, ay); g.lineTo(ax + aw, ay); g.lineTo(bx + bw, by); g.lineTo(bx - bw, by); g.fill();
    }
    if (f.alt > 0) g.fillText('⭐', x, horizon - h * 0.08);
  }
  for (const k of CLOUDS) { const a = turn(k.a); if (Math.abs(a) < 50) { g.font = `${k.s * (h / 260)}px sans-serif`; g.fillText('☁️', w / 2 + a * deg, horizon - k.up * h * 0.014 + (f.alt / 9999) * h * 0.5); } }
  g.restore();
  // The plane's nose stays still.
  g.fillStyle = '#1e293b';
  g.beginPath(); g.moveTo(w * 0.2, h); g.quadraticCurveTo(w / 2, h * 0.8, w * 0.8, h); g.fill();
}

function draw() {
  drawWindow();
  const set = (id, a, v) => document.getElementById(id)?.setAttribute(a, v);
  set('cp-needle', 'transform', `rotate(${speedDeg(f.speed).toFixed(1)} 100 100)`);
  set('cp-horizon', 'transform', `rotate(${(-f.roll).toFixed(1)} 100 100) translate(0 ${(f.pitch * 2.4).toFixed(1)})`);
  set('cp-compass', 'transform', `rotate(${(-f.heading).toFixed(1)} 100 100)`);
  setHtml('cp-speed', String(Math.round(f.speed)));
  setHtml('cp-alt', String(Math.round(f.alt / 10) * 10));
  const bar = document.getElementById('cp-altbar'); if (bar) bar.style.height = `${Math.min(100, (f.alt / (HIGH * 1.25)) * 100)}%`;
  const [text, ctl] = advice(f);
  for (const id of ['engine', 'flaps', 'gear', 'brakes', 'lights', 'belts', 'up', 'down', 'left', 'right', 'power', 'again']) {
    const el = document.getElementById(`cp-${id}`); if (!el) continue;
    el.classList.toggle('glow', id === ctl && !free());
    if (el.dataset.on) { el.classList.toggle('on', f[id]); el.setAttribute('aria-pressed', f[id]); el.lastElementChild.textContent = f[id] ? el.dataset.on : el.dataset.off; }
    else if (DIR[id]) el.classList.toggle('held', !!(hold.x || hold.y) && DIR[id][0] === hold.x && DIR[id][1] === hold.y);
  }
  for (const b of document.querySelectorAll('#cp-power button')) b.classList.toggle('on', Number(b.dataset.n) <= f.power);
  setHtml('cp-track', STEPS.map((s, i) => `<span class="${i < f.step ? 'done' : i === f.step ? 'now' : ''}">${i < f.step ? '✅' : s.icon}</span>`).join('') + `<span class="${f.step >= STEPS.length ? 'now' : ''}">🏆</span>`);
  coach(text);
}

const BOUNCE = { 'bounce-gear': 'Boing! 🛞 Put the wheels DOWN first, then land.', 'bounce-tilt': 'Boing! Let go so the plane is flat, then land.', 'bounce-fast': 'Boing! Too fast. Tap power 3, then land.' };
function tick(dt) {
  const what = fly(f, dt, hold);
  if (BOUNCE[what]) { tone([180, 320, 240], 0.15, 'triangle'); toast(BOUNCE[what]); say(BOUNCE[what]); }
  else if (what === 'takeoff') { sfx.newOrder(); toast('🛫 Take-off!'); }
  else if (what === 'land') { tone([300, 200], 0.2, 'sawtooth'); toast('🛬 Touchdown! What a landing!'); }
  else if (free()) { /* no steps to cheer for */ }
  else if (what === 'done') { sfx.kaching(); toast('🏆 Great flight, Captain!'); }
  else if (what === 'step') sfx.bell();
  draw();
}

const arrow = (e) => (e.key.startsWith('Arrow') ? e.key.slice(5).toLowerCase() : null);
export const cockpit = {
  emoji: '✈️', name: 'Cockpit', color: '#0f766e', view, tick,
  keydown(e) { const d = arrow(e); if (d) { e.preventDefault(); grab(d, 'keys'); } },
  keyup(e) { if (arrow(e) && hold.id === 'keys') letGo(); },
  actions: {
    'cp-switch'(el) {
      const id = el.dataset.id;
      if (id === 'gear' && f.alt === 0) { sfx.huh(); toast('🛞 The wheels stay down on the ground!'); return; }
      f[id] = !f[id];
      if (id === 'engine') tone(f.engine ? [80, 120, 180, 260] : [260, 180, 120, 80], 0.3, 'sawtooth', 0.15);
      else if (id === 'belts') sfx.bell(); else sfx.pop();
    },
    'cp-stick'(el, e) {
      grab(el.dataset.dir, e.type === 'click' ? 'nudge' : e.pointerId);
      if (e.type === 'click') setTimeout(() => { if (hold.id === 'nudge') letGo(); }, 600); // keyboard or switch access: one press is a nudge
    },
    'cp-power'(el) { f.power = Number(el.dataset.n); tone([90 + f.power * 40], 0.25, 'sawtooth'); },
    'cp-hello'() { sfx.bell(); say(f.alt > 0 ? `Hello passengers! This is your captain. We are ${Math.round(f.alt / 100) * 100} feet up in the sky.` : 'Hello passengers! This is your captain. Please put on your seat belts.'); },
    'cp-again'() { f = newFlight(); letGo(); sfx.pop(); render(); },
  },
};
