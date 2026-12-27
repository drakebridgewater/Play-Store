'use strict';
// The simulators' rules: following the helper line finishes a flight, and planes land safely.
const { test } = require('node:test');
const assert = require('node:assert/strict');

const flight = import('../public/apps/sim/flight.js');
const radar = import('../public/apps/sim/radar.js');

test('doing what the helper line says flies the whole trip', async () => {
  const { newFlight, STEPS, advice, fly } = await flight;
  const f = newFlight(); const seen = [];
  const dirs = { up: [0, 1], down: [0, -1], left: [-1, 0], right: [1, 0] };
  let t = 0;
  for (; t < 400 && f.step < STEPS.length; t += 0.05) {
    const [text, ctl] = advice(f);
    const [x, y] = dirs[ctl] || [0, 0];
    if (ctl === 'power') f.power = Number(text.match(/\d/)[0]);
    else if (ctl in f) f[ctl] = !f[ctl];
    const e = fly(f, 0.05, { x, y }); if (e) seen.push(e);
  }
  assert.equal(f.step, STEPS.length, `stuck on step ${f.step}: ${advice(f)[0]}`);
  assert.ok(t < 150, `took ${t.toFixed(0)} seconds`);
  assert.ok(seen.includes('takeoff') && seen.includes('land') && seen.at(-1) === 'done');
  assert.ok(!seen.some((e) => e.startsWith('bounce')));
});

test('landing with the wheels up bounces, and landing early can be recovered', async () => {
  const { newFlight, fly, advice } = await flight;
  const f = { ...newFlight(), engine: true, brakes: false, gear: false, power: 3, speed: 108, alt: 50, step: 6 };
  let e = ''; while (!e) e = fly(f, 0.05, { x: 0, y: -1 });
  assert.equal(e, 'bounce-gear'); assert.ok(f.alt > 0);
  f.gear = true; e = ''; while (e !== 'land') e = fly(f, 0.05, { x: 0, y: -1 });
  assert.equal(advice(f)[1], 'power'); // back to full power for another take-off
});

test('air traffic control: commands, one plane on the runway, and nobody gets lost', async () => {
  const { newSky, stepSky, command, takeOff, tooClose, runwayFree, far } = await radar;
  let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const sky = newSky();
  for (let t = 0; t < 900; t += 0.1) {
    stepSky(sky, 0.1, rnd);
    assert.ok(sky.planes.length <= 5 && sky.planes.every((p) => far(p) < 1.05 && p.color));
    assert.ok(sky.planes.filter((p) => p.mode === 'land').length <= 1);
    if (sky.gate) takeOff(sky, rnd);
    const p = sky.planes.find((x) => !x.leaving && x.mode === 'fly');
    if (p && runwayFree(sky)) assert.match(command(sky, p.id, 'land'), /coming in/);
  }
  assert.ok(sky.landed > 20 && sky.tookOff > 10, `${sky.landed} landed, ${sky.tookOff} took off`);

  const a = { id: 1, name: 'Red 1', color: 'Red', x: 0.5, y: 0, hdg: 0, level: 2, mode: 'fly' };
  const two = { ...newSky(), planes: [a, { ...a, id: 2, x: 0.55 }] };
  assert.ok(tooClose(two));
  assert.match(command(two, 1, 'up'), /going up/);
  assert.equal(tooClose(two), null);
  assert.equal(command(two, 1, 'up'), ''); // already as high as it goes
  command(two, 1, 'land');
  assert.equal(command(two, 2, 'land'), ''); // runway is taken
});
