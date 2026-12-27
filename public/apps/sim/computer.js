// 💻 Super Computer: mash any keys (or tap) and it looks like you're typing amazing code.
// Every job is a kind one: launch a rocket, build a robot. No breaking in, no stealing, no scary warnings.
import { sfx, tone, render, esc } from '../../lib/core.js';
import { simPage, coach, setHtml, pick, rand } from './common.js';
import { ABC, EMOJI_KEY } from '../spy/ciphers.js';

const JOBS = [
  { emoji: '🚀', name: 'Launch a rocket', end: 'BLAST OFF!', code: ['open rocket.door', 'load snacks(100)', 'count stars = 9999', 'if (moon == near) {', '  engine.heat("HOT")', '  engine.roar("VROOM")', '}', 'check helmets... OK', 'check buttons... OK', '5... 4... 3... 2... 1...'] },
  { emoji: '🤖', name: 'Build a robot', end: 'HELLO! I AM ROBOT!', code: ['new Robot("Beepo")', 'robot.arms = 2', 'robot.legs = 2', 'robot.wheels = 4', 'robot.eyes.glow("blue")', 'teach robot.dance()', 'teach robot.hug("soft")', 'battery: 20%... 60%... 100%', 'robot.wake()'] },
  { emoji: '🦖', name: 'Wake up a dinosaur', end: 'ROOOAAAR!', code: ['find egg in "jungle"', 'egg.warm(99)', 'egg.wiggle()', 'crack... crack... crack...', 'dino.name = "Chompy"', 'dino.teeth = 60', 'dino.feed("broccoli")', 'dino.feed("NOT broccoli")', 'dino.stretch()', 'dino.roar(LOUD)'] },
  { emoji: '🍕', name: 'Make a giant pizza', end: 'PIZZA IS READY!', code: ['start pizza.machine', 'dough.spin(500)', 'add tomato * 1000', 'add cheese * 1000000', 'for each friend {', '  cut slice("BIG")', '}', 'oven.heat = "toasty"', 'smell... yummy!', 'send pizza to "kitchen"'] },
  { emoji: '🌈', name: 'Paint a rainbow', end: 'SO MANY COLORS!', code: ['open sky.paint', 'red = "strawberry"', 'orange = "orange"', 'yellow = "sun"', 'green = "frog"', 'blue = "ocean"', 'purple = "grape"', 'mix(sun + rain)', 'sky.draw(rainbow)', 'hide gold at end'] },
];
const COLORS = ['#4ade80', '#22d3ee', '#f472b6', '#facc15', '#a78bfa', '#fb923c'];
const MAX_WINDOWS = 5;
const PER_KEY = 5; // letters of code for each key he presses

const fresh = (job) => ({ job, typed: 0, keys: 0, color: 0, last: '', wins: [], done: 0 });
let st = fresh(0);
const total = (j) => JOBS[j].code.join('\n').length;

// The little windows that pop up. n changes with every key, so they all jump around while he types.
const WINDOWS = {
  rain: ['📡 Signal', (n) => `<pre>${Array.from({ length: 6 }, (_, r) => Array.from({ length: 14 }, (_, c) => '★●▲■◆♥♪01✿'[(r * 7 + c * 3 + n * (c % 3 + 1)) % 10]).join(' ')).join('\n')}</pre>`],
  graph: ['📈 Power', (n) => `<div class="pc-bars">${Array.from({ length: 12 }, (_, i) => `<i style="height:${20 + ((i * 37 + n * 23) % 80)}%"></i>`).join('')}</div>`],
  robot: ['🤖 Helper', (n) => `<div class="pc-face">${['🤖', '🦾', '👾', '😺'][n % 4]}</div><p>${['Beep boop!', 'Wow, fast typing!', 'You are super smart!', 'Keep going!'][Math.floor(n / 3) % 4]}</p>`],
  map: ['🗺️ Treasure map', (n) => `<div class="pc-map">${Array.from({ length: 24 }, (_, i) => `<i>${i === n % 24 ? '🐾' : i === 21 ? '💎' : '·'}</i>`).join('')}</div>`],
  planet: ['🪐 Telescope', (n) => `<div class="pc-face">${['🌍', '🌕', '🪐', '☄️', '🌟', '👽'][n % 6]}</div>`],
  lock: ['🎁 Surprise box', (n) => `<div class="pc-face">${n % 8 < 6 ? '🎁' : ['🐸', '🎈', '🍩', '👑'][n % 4]}</div>`],
};

function press(key) {
  if (st.done) { if (Date.now() - st.done > 1500) { st = fresh((st.job + 1) % JOBS.length); render(); } return; }
  const letter = key.length === 1 ? key.toUpperCase() : '';
  st.keys++; st.typed = Math.min(total(st.job), st.typed + PER_KEY);
  st.last = ABC.includes(letter) && letter ? `${letter} ${EMOJI_KEY[ABC.indexOf(letter)]}` : /\d/.test(letter) ? `${letter} ${'⭐'.repeat(Number(letter))}` : pick(['✨', '💥', '🎉', '⚡', '🌟']);
  if (/\d/.test(letter) || key === ' ') st.color = (st.color + 1) % COLORS.length;
  tone([300 + (key.charCodeAt(0) % 24) * 40], 0.05, 'square');
  if (st.keys % 5 === 0) {
    const kind = pick(Object.keys(WINDOWS).filter((k) => !st.wins.some((w) => w.kind === k)));
    if (kind) st.wins.push({ kind, x: rand(2, 62), y: rand(2, 48) });
    if (st.wins.length > MAX_WINDOWS) st.wins.shift();
  }
  if (st.typed >= total(st.job)) { st.done = Date.now(); sfx.newOrder(); setTimeout(sfx.kaching, 500); }
  draw();
}

function draw() {
  const j = JOBS[st.job];
  const box = document.getElementById('pc-screen');
  if (!box) return;
  box.style.setProperty('--c', COLORS[st.color]);
  setHtml('pc-code', `${esc(j.code.join('\n').slice(0, st.typed))}<i class="pc-cursor">█</i>`);
  setHtml('pc-wins', st.wins.map((w) => `<div class="pc-win" style="left:${w.x}%;top:${w.y}%"><header>${WINDOWS[w.kind][0]}<button data-act="pc-close" data-tap data-k="${w.kind}" aria-label="Close">✕</button></header>${WINDOWS[w.kind][1](st.keys)}</div>`).join(''));
  setHtml('pc-last', st.last);
  setHtml('pc-end', st.done ? `<div class="pc-boom"><span>${j.emoji}</span><b>${j.end}</b><small>Press any key for the next job</small></div>` : '');
  const pct = Math.round((st.typed / total(st.job)) * 100);
  setHtml('pc-pct', `${pct}%`);
  document.getElementById('pc-fill').style.width = `${pct}%`;
  coach(st.done ? `${j.end} You did it!` : st.keys ? `Keep typing! ${j.name}!` : `${j.name}! Press lots of keys, or tap the screen.`);
}

const KEYS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
function view() {
  // data-all-keys: the scanner leaves fast typing alone on this screen (see lib/scan.js).
  return simPage('sim-pc', '💻 Super Computer', `<div class="sim-body pc" data-all-keys>
    <div class="pc-jobs">${JOBS.map((j, i) => `<button data-act="pc-job" data-i="${i}" class="${i === st.job ? 'on' : ''}" aria-pressed="${i === st.job}">${j.emoji} <span>${j.name}</span></button>`).join('')}</div>
    <div class="pc-screen" id="pc-screen" data-act="pc-tap" data-tap><pre id="pc-code"></pre><div id="pc-wins"></div><div id="pc-last"></div><div id="pc-end"></div></div>
    <div class="pc-bar"><i id="pc-fill"></i><b id="pc-pct"></b></div>
    <div class="pc-keys">${KEYS.map((r) => `<div>${[...r].map((k) => `<button data-act="pc-key" data-tap data-k="${k}">${k}</button>`).join('')}</div>`).join('')}<div><button class="wide" data-act="pc-key" data-tap data-k=" ">🌈 SPACE</button></div></div>
  </div>`);
}

export const computer = {
  emoji: '💻', name: 'Super Computer', color: '#111827', view,
  tick() { if (!document.getElementById('pc-code')?.dataset.was) draw(); }, // only after a redraw; keys draw the rest
  keydown(e) {
    if (e.repeat || ['Tab', 'Escape', 'Shift', 'CapsLock'].includes(e.key)) return;
    if ((e.key === 'Enter' || e.key === ' ') && e.target.closest?.('a, button')) return; // pressing a button with the keyboard
    e.preventDefault();
    press(e.key);
  },
  actions: {
    'pc-key'(el) { press(el.dataset.k); },
    'pc-tap'() { press(pick([...ABC])); },
    'pc-close'(el) { st.wins = st.wins.filter((w) => w.kind !== el.dataset.k); sfx.pop(); draw(); },
    'pc-job'(el) { st = fresh(Number(el.dataset.i)); sfx.pop(); render(); },
  },
};
