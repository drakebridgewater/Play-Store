// How the pretend plane flies, and the steps of a flight. No screen code here, so it can be tested.
// Kid physics: let go and the plane levels itself, and a bad landing is a bounce, never a crash.
export const TAKEOFF = 100; // knots
export const TARGET = 90;   // the heading of the airport we land at
export const HIGH = 3000;   // feet
export const newFlight = () => ({ engine: false, flaps: false, brakes: true, gear: true, lights: false, belts: false, power: 0, speed: 0, alt: 0, pitch: 0, roll: 0, heading: 0, vs: 0, dist: 0, step: 0 });

// Degrees to turn to reach the airport: + is right, - is left.
export const offCourse = (f) => ((TARGET - f.heading + 540) % 360) - 180;
const steer = (f) => (offCourse(f) > 0 ? ['Turn RIGHT ➡️', 'right'] : ['Turn LEFT ⬅️', 'left']);

// ctl = the control that glows.
export const STEPS = [
  { icon: '🔑', say: () => ['Turn ON the engine!', 'engine'], done: (f) => f.engine },
  { icon: '🪽', say: () => ['Put the flaps DOWN. They help us float up.', 'flaps'], done: (f) => f.flaps },
  { icon: '🛑', say: () => ['Let go of the brakes!', 'brakes'], done: (f) => !f.brakes },
  { icon: '🔥', say: () => ['Full power! Tap 5.', 'power'], done: (f) => f.power === 5 },
  { icon: '🛫', say: (f) => (f.speed < TAKEOFF ? ['Faster… faster… wait for the green part!', ''] : ['Now! Hold UP ⬆️', 'up']), done: (f) => f.alt > 0 },
  { icon: '🛞', say: () => ['We are flying! Put the wheels UP.', 'gear'], done: (f) => !f.gear },
  { icon: '☁️', say: () => [`Hold UP ⬆️ and climb to ${HIGH} feet.`, 'up'], done: (f) => f.alt >= HIGH },
  { icon: '🧭', say: (f) => [`${steer(f)[0]} until the star is at the top of the compass.`, steer(f)[1]], done: (f) => Math.abs(offCourse(f)) < 8 },
  { icon: '🐢', say: (f) => (f.power !== 3 ? ['I see the airport! Slow down. Tap power 3.', 'power'] : ['Good. Slowing down…', '']), done: (f) => f.power <= 3 && f.speed <= 125 },
  { icon: '🛞', say: () => ['Wheels DOWN for landing!', 'gear'], done: (f) => f.gear },
  { icon: '🛬', say: (f) => (Math.abs(offCourse(f)) > 12 ? [`${steer(f)[0]} to line up with the runway.`, steer(f)[1]] : ['Hold DOWN ⬇️ and land on the runway.', 'down']), done: (f) => f.alt === 0 },
  { icon: '🅿️', say: (f) => (f.power ? ['We landed! Power to 0.', 'power'] : ['Brakes ON!', 'brakes']), done: (f) => !f.power && f.speed < 1 },
];
const LIFTOFF = 4; const LANDED = 11; // step numbers

// What the helper line says and which control glows. Problems come before the next step.
export function advice(f) {
  if (f.step >= STEPS.length) return ['You did it, Captain! 🎉 Tap Fly again.', 'again'];
  if (f.step > 0 && !f.engine) return ['The engine stopped! Turn it back ON.', 'engine'];
  if (f.alt > 0 && f.speed < 70) return ['Too slow! More power! Tap 3.', 'power'];
  if (f.alt === 0 && f.step >= LIFTOFF && f.step < LANDED) {
    if (f.brakes) return ['Let go of the brakes!', 'brakes'];
    if (f.power < 4) return ['Full power! Tap 5.', 'power'];
    if (f.step > LIFTOFF) return STEPS[LIFTOFF].say(f);
  }
  return STEPS[f.step].say(f);
}

// Moves the plane on by dt seconds. hold = {x: -1..1, y: -1..1} (y 1 = up).
// Returns what just happened: '', 'takeoff', 'land', 'bounce-gear', 'bounce-tilt', 'bounce-fast', 'step' or 'done'.
export function fly(f, dt, hold) {
  let event = '';
  const air = f.alt > 0;
  const want = f.engine && (air || !f.brakes) ? f.power * 36 : 0;
  const rate = !air && f.brakes ? 45 : 14;
  f.speed += Math.max(-rate * dt, Math.min(rate * dt, want - f.speed));
  const ease = Math.min(1, dt * 2.5);
  f.pitch += ((air ? hold.y : Math.max(0, hold.y)) * 15 - f.pitch) * ease;
  f.roll += ((air ? hold.x : 0) * 30 - f.roll) * ease;
  f.dist += f.speed * dt;
  f.vs = 0;
  if (air) {
    f.heading = (f.heading + f.roll * 0.6 * dt + 360) % 360;
    f.vs = f.pitch * f.speed * 0.075 - (f.speed < 60 ? 60 : 0);
    f.alt = Math.min(9999, f.alt + f.vs * dt);
    if (f.alt <= 0) {
      event = !f.gear ? 'bounce-gear' : Math.abs(f.roll) > 15 ? 'bounce-tilt' : f.speed > 150 ? 'bounce-fast' : 'land';
      if (event === 'land') { f.alt = 0; f.pitch = 0; } else { f.alt = 200; f.pitch = 12; f.speed = Math.max(f.speed, 90); }
    }
  } else if (f.speed >= TAKEOFF && f.pitch > 4) { f.alt = 1; event = 'takeoff'; }
  if (f.step < STEPS.length && STEPS[f.step].done(f)) {
    f.step++;
    event ||= f.step === STEPS.length ? 'done' : 'step';
  }
  return event;
}
