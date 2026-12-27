// 📡 Air traffic control: a radar with four modes. Planes and Weather are the job (land planes, keep them
// apart); Ocean and Space are for exploring. The rules are in radar.js.
import { sfx, tone, toast, setAccent, render } from '../../lib/core.js';
import { simPage, coach, say, setHtml, canvas2d, rand } from './common.js';
import { COLORS, newSky, stepSky, command, takeOff, tooClose, runwayFree } from './radar.js';

const thing = (emoji, name, fact) => ({ emoji, name, fact, x: rand(-0.75, 0.75), y: rand(-0.6, 0.6), hdg: rand(0, 360), found: false });
const MODES = {
  planes: { name: '✈️ Planes', c: '#4ade80' },
  weather: { name: '⛈️ Weather', c: '#facc15', things: [
    thing('⛈️', 'Thunderstorm', 'A thunderstorm! Planes fly around these.'), thing('🌧️', 'Rain cloud', 'A rain cloud. The rain makes it bumpy.'), thing('🌈', 'Rainbow', 'A rainbow! From a plane it can look like a whole circle.'),
  ] },
  ocean: { name: '🐋 Ocean', c: '#22d3ee', things: [
    thing('🐋', 'Blue whale', 'The blue whale is the biggest animal ever. Even bigger than a dinosaur!'), thing('🐙', 'Octopus', 'An octopus has three hearts!'), thing('🦈', 'Shark', 'Sharks were here before the dinosaurs!'),
    thing('🚢', 'Ship', 'A big ship! It uses radar too.'), thing('🐢', 'Sea turtle', 'Sea turtles can hold their breath for hours!'), thing('🐬', 'Dolphins', 'Dolphins find things with sound, just like sonar!'),
  ] },
  space: { name: '🛰️ Space', c: '#c084fc', things: [
    thing('🛰️', 'Satellite', 'A satellite! It helps phones and maps work.'), thing('🧑‍🚀', 'Astronaut', 'Astronauts see sixteen sunrises every day!'), thing('☄️', 'Comet', 'A comet is a giant dirty snowball!'),
    thing('🌕', 'Moon', 'Footprints on the moon last for millions of years!'), thing('🛸', 'Mystery thing', 'What could that be? Nobody knows! Beep boop!'), thing('🪐', 'Saturn', "Saturn's rings are made of ice and rocks!"),
  ] },
};
let mode = 'planes';
let sky = newSky();
let picked = null; // id of the plane he is talking to
let sweep = 0;
const flying = () => mode === 'planes' || mode === 'weather';
const height = (p) => ['', 'low', 'middle', 'high'][p.level];
const bars = (p) => '●'.repeat(p.level) + '○'.repeat(3 - p.level);

function view() {
  setAccent('#166534');
  return simPage('sim-tower', '📡 Air Traffic Control', `<div class="sim-body tw">
    <div class="tw-radar"><canvas id="tw-radar" data-act="tw-tap" aria-label="Radar"></canvas></div>
    <div class="tw-side">
      <div class="tw-modes">${Object.entries(MODES).map(([k, m]) => `<button data-act="tw-mode" data-k="${k}" class="${k === mode ? 'on' : ''}" aria-pressed="${k === mode}" style="--c:${m.c}">${m.name}</button>`).join('')}</div>
      <div id="tw-info"></div>
    </div></div>`);
}

const inStorm = (p) => mode === 'weather' && MODES.weather.things.slice(0, 2).some((t) => Math.hypot(t.x - p.x, t.y - p.y) < 0.18);

function panel() {
  if (!flying()) {
    const t = MODES[mode].things;
    return `<h3>Found ${t.filter((x) => x.found).length} of ${t.length}</h3><div class="tw-found">${t.map((x, i) => `<button data-act="tw-thing" data-i="${i}" class="${x.found ? '' : 'no'}" ${x.found ? '' : 'disabled'}><span>${x.found ? x.emoji : '❓'}</span>${x.found ? x.name : '???'}</button>`).join('')}</div>`;
  }
  const p = sky.planes.find((x) => x.id === picked);
  const free = runwayFree(sky); const landing = p?.mode === 'land';
  const cmd = (k, label, off, cls = '') => `<button data-act="tw-cmd" data-k="${k}" class="${cls}" ${off ? 'disabled' : ''}>${label}</button>`;
  return `<div class="tw-lights"><span class="${free ? 'ok' : 'bad'}">${free ? '🟢 Runway is free' : '🔴 Runway is busy'}</span><span>🛬 ${sky.landed} &nbsp; 🛫 ${sky.tookOff}</span></div>
    ${sky.gate ? `<button class="tw-go" data-act="tw-go" ${free ? '' : 'disabled'}>🛫 ${sky.gate.name} is waiting: <b>Take off!</b></button>` : ''}
    <div class="tw-strips">${sky.planes.map((x) => `<button data-act="tw-pick" data-id="${x.id}" class="${x.id === picked ? 'on' : ''}" style="--c:${COLORS[x.color]}"><b>${x.name}</b><span>${x.mode === 'land' ? '🛬 landing' : x.leaving ? '👋 leaving' : x.mode === 'circle' ? '🔄 circling' : '🙋 wants to land'}</span><span title="${height(x)}">${bars(x)}</span></button>`).join('') || '<p>Looking for planes…</p>'}</div>
    ${p ? `<h3>Tell ${p.name}:</h3><div class="tw-cmds">${cmd('land', '🛬 Land', landing || p.leaving || !free, 'land')}${cmd('left', '↩️ Left', landing)}${cmd('right', '↪️ Right', landing)}${cmd('up', '⬆️ Higher', landing || p.level === 3)}${cmd('down', '⬇️ Lower', landing || p.level === 1)}${cmd('circle', '🔄 Circle', landing)}</div>` : ''}`;
}

function advise() {
  if (!flying()) { const t = MODES[mode].things; return t.every((x) => x.found) ? 'You found everything! 🎉' : 'Tap the blips on the radar to see what they are!'; }
  const close = tooClose(sky);
  if (close) return `${close[0].name} and ${close[1].name} are too close! Tell one to go higher or lower.`;
  const wet = sky.planes.find((p) => p.mode !== 'land' && inStorm(p));
  if (wet) return `${wet.name} is in the storm! Tell it to turn.`;
  if (!runwayFree(sky)) return 'The runway is busy. Wait for the green light.';
  const p = sky.planes.find((x) => x.id === picked);
  if (p && !p.leaving) return `Tell ${p.name} to land!`;
  if (sky.gate) return `${sky.gate.name} wants to go. Tap Take off!`;
  if (sky.planes.some((x) => !x.leaving)) return 'Tap a plane to talk to the pilot.';
  return 'Watch the radar. A plane is coming!';
}

function drawRadar(dt) {
  const c = canvas2d('tw-radar');
  if (!c) return;
  const { g, w, h } = c; const cx = w / 2; const cy = h / 2; const R = Math.min(w, h) / 2 - 10; const col = MODES[mode].c;
  sweep = (sweep + dt * 75) % 360;
  g.strokeStyle = col; g.lineWidth = 1.5;
  for (const [r, a] of [[1, 0.9], [0.66, 0.4], [0.33, 0.4]]) { g.globalAlpha = a; g.beginPath(); g.arc(cx, cy, R * r, 0, 7); g.stroke(); }
  g.globalAlpha = 0.3; g.beginPath(); g.moveTo(cx - R, cy); g.lineTo(cx + R, cy); g.moveTo(cx, cy - R); g.lineTo(cx, cy + R); g.stroke();
  const at = ((sweep - 90) * Math.PI) / 180;
  g.fillStyle = col;
  for (let i = 0; i < 24; i++) { g.globalAlpha = 0.16 * (1 - i / 24); g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R, at - (i + 1) * 0.035, at - i * 0.035); g.fill(); }
  g.globalAlpha = 1; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(at) * R, cy + Math.sin(at) * R); g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // Things glow as the sweep passes, then fade a little.
  const glow = (o) => { const a = ((Math.atan2(o.x, -o.y) * 180) / Math.PI + 360) % 360; return 1 - (((sweep - a + 360) % 360) / 360) * 0.5; };
  for (const t of MODES[mode].things || []) {
    const x = cx + t.x * R; const y = cy + t.y * R;
    g.globalAlpha = glow(t);
    if (t.found || mode === 'weather') { g.font = `${mode === 'weather' ? R * 0.26 : 38}px sans-serif`; g.fillText(t.emoji, x, y); } else { g.fillStyle = col; g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill(); g.font = 'bold 18px sans-serif'; g.fillStyle = '#04130a'; g.fillText('?', x, y + 1); }
  }
  if (!flying()) { g.globalAlpha = 1; return; }
  g.globalAlpha = 1;
  g.fillStyle = runwayFree(sky) ? '#22c55e' : '#ef4444'; g.fillRect(cx - 7, cy - 26, 14, 52);
  g.fillStyle = '#fff'; for (const y of [-18, -4, 10]) g.fillRect(cx - 1.5, cy + y, 3, 8);
  const close = tooClose(sky) || [];
  for (const p of sky.planes) {
    const x = cx + p.x * R; const y = cy + p.y * R;
    g.globalAlpha = Math.max(0.75, glow(p));
    if (p.id === picked || close.includes(p)) { g.strokeStyle = close.includes(p) ? '#fde047' : '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, close.includes(p) ? 30 : 25, 0, 7); g.stroke(); }
    g.save(); g.translate(x, y); g.rotate((p.hdg * Math.PI) / 180); // a small plane, nose up
    g.fillStyle = COLORS[p.color]; g.beginPath();
    for (const [i, [px, py]] of [[0, -17], [4, -6], [18, 4], [18, 8], [4, 5], [3, 13], [8, 17], [0, 15], [-8, 17], [-3, 13], [-4, 5], [-18, 8], [-18, 4], [-4, -6]].entries()) i ? g.lineTo(px, py) : g.moveTo(px, py);
    g.fill(); g.restore();
    const tx = Math.max(46, Math.min(w - 46, x));
    g.font = 'bold 16px sans-serif'; g.fillText(p.name, tx, y + (y > h - 56 ? -44 : 32)); g.fillText(bars(p), tx, y + (y > h - 56 ? -28 : 48));
  }
  g.globalAlpha = 1;
}

function tick(dt) {
  for (const t of MODES[mode].things || []) {
    t.x += Math.sin(t.hdg) * 0.012 * dt; t.y += Math.cos(t.hdg) * 0.012 * dt;
    if (Math.hypot(t.x, t.y) > 0.85) { t.x *= 0.99; t.y *= 0.99; t.hdg += Math.PI; }
  }
  if (flying()) {
    for (const [kind, p] of stepSky(sky, dt)) {
      if (kind === 'landed') { sfx.kaching(); toast(`🛬 ${p.name} landed! Great job!`); }
      if (kind === 'new' || kind === 'gate') tone([880, 660], 0.1, 'square');
    }
    if (picked && !sky.planes.some((p) => p.id === picked && p.mode !== 'land')) picked = null;
  }
  drawRadar(dt);
  setHtml('tw-info', panel());
  coach(advise());
}

const show = (t) => { t.found = true; sfx.bell(); toast(`${t.emoji} ${t.fact}`); say(t.fact); };
export const tower = {
  emoji: '📡', name: 'Air Traffic Control', color: '#166534', view, tick,
  actions: {
    'tw-mode'(el) { mode = el.dataset.k; sfx.pop(); render(); },
    'tw-pick'(el) { picked = Number(el.dataset.id); sfx.pop(); },
    'tw-thing'(el) { show(MODES[mode].things[el.dataset.i]); },
    'tw-tap'(el, e) {
      const b = el.getBoundingClientRect(); const R = Math.min(b.width, b.height) / 2 - 10;
      const x = (e.clientX - b.left - b.width / 2) / R; const y = (e.clientY - b.top - b.height / 2) / R;
      const near = (list) => list.map((o) => [Math.hypot(o.x - x, o.y - y) * R, o]).filter(([d]) => d < 48).sort((a, z) => a[0] - z[0])[0]?.[1];
      const p = flying() && near(sky.planes);
      if (p) { picked = p.id; sfx.pop(); return; }
      const t = near(MODES[mode].things || []); if (t) show(t);
    },
    'tw-cmd'(el) {
      const said = command(sky, picked, el.dataset.k);
      if (!said) { sfx.huh(); return; }
      tone([700, 500], 0.07, 'square'); toast(`👩‍✈️ ${said}`); say(said);
    },
    'tw-go'() { const said = takeOff(sky); if (said) { sfx.newOrder(); toast(`👩‍✈️ ${said}`); say(said); } },
  },
};
