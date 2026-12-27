// The sums behind the engine sounds (played by synth.js, checked by test/sim.test.js).
// fire = cylinder bangs per second when idling, body = pitch of each bang, rough = how much diesel clatter.
export const ENGINES = {
  car: { fire: 30, body: 165, rough: 0.15, gears: 4, loud: 0.2 },
  bus: { fire: 23, body: 130, rough: 0.4, gears: 4, loud: 0.24 },
  semi: { fire: 17, body: 110, rough: 0.55, gears: 6, loud: 0.28 },
};

// How fast the engine turns, 1 = idling. It climbs through each gear and drops back at the next one.
export function revs(mph, gears) {
  const g = Math.min(gears - 0.001, (Math.abs(mph) / 75) * gears);
  const low = g < 1 ? 1 : 1.5;
  return low + (2.6 - low) * (g % 1);
}

// Two seconds or so of idling that repeats without a click: each bang's tail wraps round to the start.
export function engineLoop({ fire, body, rough }, rate, random = Math.random) {
  const step = Math.round(rate / fire); const bangs = 8 * Math.round(fire / 4);
  const out = new Float32Array(step * bangs);
  const uneven = Array.from({ length: 8 }, () => 0.75 + random() * 0.25); // no two cylinders are quite alike
  for (let b = 0; b < bangs; b++) {
    const loud = uneven[b % 8] * (0.92 + random() * 0.08);
    for (let i = 0; i < step * 3; i++) {
      const t = i / rate;
      const thump = Math.sin(2 * Math.PI * body * t) * Math.exp(-t * 45) + 0.7 * Math.sin(2 * Math.PI * body * 3.1 * t) * Math.exp(-t * 55);
      const clatter = (random() * 2 - 1) * rough * Math.exp(-t * 160);
      out[(b * step + i) % out.length] += loud * (thump + clatter);
    }
  }
  // The overtone above and squashing the peaks let a tablet's small speaker play a deep engine.
  for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i] * 2.5);
  return out;
}
