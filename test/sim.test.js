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

test('tow truck: pick up a load, set it on the bed, drive off and drop it on the road', async () => {
  const { newYard, stepTow, letGo, rigging, BED, TALL } = await import('../public/apps/sim/towrules.js');
  const t = newYard(); const car = t.loads[0];
  const run = (secs, gas = 0, until = () => false) => { const seen = []; for (let s = 0; s < secs && !until(); s += 0.02) { const e = stepTow(t, 0.02, gas); if (e) seen.push(e); } return seen; };
  t.boom = 0.2; t.long = 1; t.cable = 0; // out over the back, hook up
  run(20, -1, () => rigging(t).hook.x <= car.x + 3); run(1);
  assert.equal(t.hooked, null);
  for (; t.cable < 1 && t.hooked == null; t.cable += 0.01) run(0.02);
  assert.equal(t.hooked, 0);
  t.cable = 0; t.boom = 1; t.long = 0.3; run(0.1); // lift it over the bed
  assert.ok(car.y > BED.high && car.x > t.x + BED.from && car.x < t.x + BED.to);
  letGo(t); assert.deepEqual(run(2), ['thud']);
  assert.ok(car.ride && car.y === BED.high);
  const gap = car.x - t.x; run(3, 1); run(1);
  assert.ok(Math.abs(car.x - t.x - gap) < 0.01, 'it rides along');
  // Nothing ends up inside the truck, below the road or lost.
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 600; i++) { t[['boom', 'long', 'cable'][i % 3]] = rnd(); if (rnd() < 0.1) letGo(t); run(0.3, Math.floor(rnd() * 3) - 1); assert.ok(t.loads.every((l) => l.y >= 0 && l.y < 400 && Number.isFinite(l.x))); }
  assert.ok(TALL > 0);
});

test('engine sounds: revs climb and drop at a gear change, and the loop has no click or silence', async () => {
  const { ENGINES, engineLoop, revs } = await import('../public/apps/sim/engine.js');
  for (const e of Object.values(ENGINES)) {
    assert.equal(revs(0, e.gears), 1);
    assert.equal(revs(-20, e.gears), revs(20, e.gears));
    const shift = 75 / e.gears;
    assert.ok(revs(shift - 0.1, e.gears) > 2.5 && revs(shift + 0.1, e.gears) < 1.6);
    for (let mph = 0; mph <= 100; mph++) assert.ok(revs(mph, e.gears) >= 1 && revs(mph, e.gears) <= 2.6);
    const loop = engineLoop({ ...e, rough: 0 }, 44100);
    let jump = 0; for (let i = 1; i < loop.length; i++) jump = Math.max(jump, Math.abs(loop[i] - loop[i - 1]));
    assert.ok(Math.abs(loop[0] - loop.at(-1)) <= jump);
    const peak = loop.reduce((m, s) => Math.max(m, Math.abs(s)), 0);
    assert.ok(peak > 0.5 && peak <= 1, `peak ${peak}`);
  }
});
