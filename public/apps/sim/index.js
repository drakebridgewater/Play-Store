// 🎛️ Simulators: the lobby, and one clock that runs whichever simulator is on screen.
// Each simulator keeps its own state in its module, so a redraw (live sync does those) never loses it.
import { ui, bar, setAccent } from '../../lib/core.js';
import { commonActions, hush, resetCoach } from './common.js';
import { toyActions } from './toy.js';
import { park } from './park.js';
import { cockpit } from './cockpit.js';
import { tower } from './tower.js';
import { computer } from './computer.js';
import { plane } from './plane.js';
import { drive } from './drive.js';
import { tow } from './tow.js';

const SIMS = { park, cockpit, tower, computer, plane, drive, tow };

function viewLobby() {
  setAccent('#0e7490');
  return `<div class="sim-lobby">${bar('🎛️ Simulators')}
    <nav class="app-grid">${Object.entries(SIMS).map(([id, s]) => `<a class="app-tile" href="#/sim/${id}" style="--c:${s.color}"><span class="app-icon">${s.emoji}</span><span class="app-name">${s.name}</span></a>`).join('')}</nav></div>`;
}

let live = null; let last = 0; let raf = 0;
function frame(t) {
  raf = 0;
  if (!live) return;
  const dt = Math.max(0, Math.min(0.1, (t - last) / 1000)); // the first frame can be stamped before `last`; a sleeping tablet doesn't jump ahead
  last = t;
  if (!ui.modal) live.tick?.(dt);
  raf = requestAnimationFrame(frame);
}
for (const type of ['keydown', 'keyup']) {
  window.addEventListener(type, (e) => { if (live && !ui.modal && !e.ctrlKey && !e.altKey && !e.metaKey) live[type]?.(e); });
}

export const simApp = {
  views: { sim: (r) => { const s = SIMS[r.a]; if (!s) return viewLobby(); setAccent(s.color); if (s !== live) resetCoach(); return s.view(); } },
  actions: { ...commonActions, ...park.actions, ...cockpit.actions, ...tower.actions, ...computer.actions, ...toyActions, ...plane.actions, ...drive.actions, ...tow.actions },
  afterRender(r) {
    const s = (r.view === 'sim' && SIMS[r.a]) || null;
    if (live && s !== live) hush();
    live = s;
    if (live && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  },
};
