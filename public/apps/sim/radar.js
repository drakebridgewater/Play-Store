// The pretend sky for Air Traffic Control. No screen code here, so it can be tested.
// The airport is at 0,0 and the edge of the radar is 1 away. Headings: 0 = up, 90 = right.
export const COLORS = { Red: '#f87171', Blue: '#60a5fa', Green: '#4ade80', Yellow: '#fde047', Purple: '#c084fc', Orange: '#fb923c' };
const MAX = 5;          // planes in the sky
const SPEED = 0.035;    // radar widths a second
const NEAR = 0.17;      // closer than this at the same height is too close
const RUNWAY = 4;       // seconds a plane needs the runway
const rad = (d) => (d * Math.PI) / 180;

export const newSky = () => ({ planes: [], gate: null, busy: 0, landed: 0, tookOff: 0, nextPlane: 0, nextGate: 14, id: 0 });

function newName(sky, rnd) {
  const used = [...sky.planes, sky.gate].filter(Boolean).map((p) => p.color);
  const free = Object.keys(COLORS).filter((c) => !used.includes(c)); // always one left: 6 colors, 5 planes max
  const color = free[Math.floor(rnd() * free.length)];
  return { id: ++sky.id, color, name: `${color} ${1 + Math.floor(rnd() * 9)}` };
}
export const runwayFree = (sky) => sky.busy <= 0 && !sky.planes.some((p) => p.mode === 'land');
export const far = (p) => Math.hypot(p.x, p.y);
const toAirport = (p) => (Math.atan2(-p.x, p.y) * 180) / Math.PI;

// Two planes at the same height, too close together (or null). Landing planes are low and get to go first.
export function tooClose(sky) {
  const up = sky.planes.filter((p) => p.mode !== 'land');
  for (let i = 0; i < up.length; i++) for (let j = i + 1; j < up.length; j++) {
    if (up[i].level === up[j].level && Math.hypot(up[i].x - up[j].x, up[i].y - up[j].y) < NEAR) return [up[i], up[j]];
  }
  return null;
}

// The controller tells a plane what to do. Returns what the pilot answers, or '' if it can't be done.
export function command(sky, id, what) {
  const p = sky.planes.find((x) => x.id === id);
  if (!p || (p.mode === 'land' && what !== 'land')) return '';
  if (what === 'land') {
    if (p.leaving || !runwayFree(sky)) return '';
    p.mode = 'land';
    return `${p.name}, coming in to land!`;
  }
  if (what === 'up' || what === 'down') {
    const level = p.level + (what === 'up' ? 1 : -1);
    if (level < 1 || level > 3) return '';
    p.level = level;
    return `${p.name}, going ${what}!`;
  }
  if (what === 'circle') { p.mode = p.mode === 'circle' ? 'fly' : 'circle'; return p.mode === 'circle' ? `${p.name}, flying in circles!` : `${p.name}, flying straight!`; }
  p.mode = 'fly';
  p.hdg += what === 'left' ? -45 : 45;
  return `${p.name}, turning ${what}!`;
}
export function takeOff(sky, rnd = Math.random) {
  if (!sky.gate || !runwayFree(sky)) return '';
  const p = { ...sky.gate, x: 0, y: 0, hdg: rnd() * 360, level: 1, mode: 'fly', leaving: true };
  sky.gate = null; sky.busy = RUNWAY; sky.tookOff++;
  sky.nextGate = 18 + rnd() * 10;
  sky.planes.push(p);
  return `${p.name}, up we go!`;
}

// Moves the sky on by dt seconds. Returns what happened: [kind, plane] pairs ('new', 'gate', 'landed', 'bye').
export function stepSky(sky, dt, rnd = Math.random) {
  const events = [];
  sky.busy = Math.max(0, sky.busy - dt);
  sky.nextPlane -= dt; sky.nextGate -= dt;
  if (sky.nextPlane <= 0) {
    sky.nextPlane = 11 + rnd() * 6;
    if (sky.planes.length + (sky.gate ? 1 : 0) < MAX) {
      const a = rnd() * 360;
      const p = { ...newName(sky, rnd), x: Math.sin(rad(a)) * 0.95, y: -Math.cos(rad(a)) * 0.95, level: 1 + Math.floor(rnd() * 3), mode: 'fly' };
      p.hdg = toAirport(p) + (rnd() - 0.5) * 70;
      sky.planes.push(p); events.push(['new', p]);
    }
  }
  if (sky.nextGate <= 0 && !sky.gate && sky.planes.length < MAX) { sky.gate = newName(sky, rnd); events.push(['gate', sky.gate]); }
  for (const p of [...sky.planes]) {
    if (p.mode === 'land') p.hdg = toAirport(p);
    if (p.mode === 'circle') p.hdg += 40 * dt;
    const v = SPEED * (p.mode === 'land' ? 2 : 1) * dt;
    p.x += Math.sin(rad(p.hdg)) * v; p.y -= Math.cos(rad(p.hdg)) * v;
    if (p.mode === 'land' && far(p) < 0.03) {
      sky.planes = sky.planes.filter((x) => x !== p);
      sky.busy = RUNWAY; sky.landed++; events.push(['landed', p]);
    } else if (far(p) > 1) {
      if (p.leaving) { sky.planes = sky.planes.filter((x) => x !== p); events.push(['bye', p]); }
      else { p.x *= 0.98; p.y *= 0.98; p.hdg = toAirport(p) + (rnd() - 0.5) * 60; } // visitors turn back, so nobody gets lost
    }
  }
  return events;
}
