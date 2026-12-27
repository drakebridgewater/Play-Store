// How the tow truck, its boom and the things it picks up move. No screen code here, so it can be tested.
// x goes right, y goes up from the road. truck.x is where the boom is bolted on; the flat bed is behind it.
export const BED = { from: -185, to: -15, high: 52 };
const FRONT = 150;           // the cab reaches this far ahead of truck.x
const PIVOT = 80;            // how high the boom is bolted on
const REACH = 45;            // the hook grabs a ring this close
export const WORLD = [420, 4200];

export const LOADS = [['🚗', 'car'], ['🚜', 'tractor'], ['🦖', 'dinosaur'], ['🛥️', 'boat'], ['🚌', 'bus'], ['🐘', 'elephant'], ['🛸', 'spaceship'], ['🍔', 'giant burger']];
const SIZE = 110;            // every load is this wide
export const TALL = 92;      // and its ring is this high

// boom, long and cable are the three knobs, 0 to 1.
export const newYard = () => ({ x: 900, v: 0, boom: 0.5, long: 0.4, cable: 0.3, hooked: null, open: false, loads: LOADS.map(([emoji, name], i) => ({ emoji, name, x: 560 + i * 460 + (i > 0 ? 160 : 0), y: 0, fall: 0, ride: false })) });

export function rigging(t) {
  const a = ((12 + t.boom * 63) * Math.PI) / 180; const len = 150 + t.long * 170;
  const tip = { x: t.x - Math.cos(a) * len, y: PIVOT + Math.sin(a) * len };
  return { base: { x: t.x, y: PIVOT }, tip, hook: { x: tip.x, y: Math.max(8, tip.y - 20 - t.cable * 330) } };
}
const overBed = (t, x) => x > t.x + BED.from && x < t.x + BED.to;

export function letGo(t) { if (t.hooked == null) return false; t.loads[t.hooked].fall = 0; t.hooked = null; t.open = true; return true; }

// Moves everything on by dt seconds. gas: -1 back up, 0, 1 forward. Returns 'hook', 'thud' or ''.
export function stepTow(t, dt, gas) {
  let event = '';
  const want = gas * (gas < 0 ? 130 : 260); const rate = (gas ? 220 : 400) * dt;
  t.v += Math.max(-rate, Math.min(rate, want - t.v));
  const was = t.x;
  t.x = Math.max(WORLD[0], Math.min(WORLD[1], t.x + t.v * dt));
  if (t.x === WORLD[0] || t.x === WORLD[1]) t.v = 0;
  const { hook } = rigging(t);
  const near = (l) => Math.hypot(l.x - hook.x, l.y + TALL - hook.y);
  if (t.open && !t.loads.some((l) => near(l) < REACH * 1.6)) t.open = false; // after letting go, the hook must move away before it grabs again
  if (t.hooked == null && !t.open) {
    const best = t.loads.map((l, i) => [near(l), i]).sort((a, b) => a[0] - b[0])[0];
    if (best[0] < REACH) { t.hooked = best[1]; event = 'hook'; }
  }
  t.loads.forEach((l, i) => {
    if (i === t.hooked) {
      l.x = hook.x; l.ride = false;
      l.y = Math.max(overBed(t, l.x) ? BED.high : 0, hook.y - TALL);
      return;
    }
    if (l.ride) l.x += t.x - was;
    const floor = overBed(t, l.x) && l.y >= BED.high - 12 ? BED.high : 0;
    if (l.y > floor) { l.fall += 900 * dt; l.y = Math.max(floor, l.y - l.fall * dt); if (l.y === floor) { event ||= 'thud'; l.fall = 0; } } else l.y = floor;
    l.ride = floor > 0 && l.y === floor;
    if (!l.ride && l.y < BED.high) { // the truck pushes things on the road out of its way
      const back = t.x + BED.from; const front = t.x + FRONT;
      if (l.x + SIZE / 2 > back && l.x - SIZE / 2 < front) l.x = l.x < t.x + (BED.from + FRONT) / 2 ? back - SIZE / 2 : front + SIZE / 2;
    }
  });
  return event;
}
