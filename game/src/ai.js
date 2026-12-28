// The opposing skip: it searches real candidate shots through the same physics
// the player faces, scores the resting position, then adds human error by level.
import { SHEET, simulateShot, scoreEnd, distanceToTee, inHouse, drawPowerFor } from './physics.js';

export const DIFFICULTY = {
  club: { label: 'CLUB', angleError: 0.011, powerError: 0.85, candidates: 46 },
  pro: { label: 'PRO', angleError: 0.005, powerError: 0.42, candidates: 90 },
  elite: { label: 'ELITE', angleError: 0.0022, powerError: 0.2, candidates: 140 },
};

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// How good a resting position is for `team`: counting stones are king, shot
// stone next, guards in front of the house earn a little, hogged stones hurt.
export function evaluatePosition(stones, team, lastStone = false) {
  const result = scoreEnd(stones);
  let value = 0;
  if (result.team === team) value += 3.2 * result.points;
  else if (result.team) value -= 3.2 * result.points;
  const mine = stones.filter((s) => s.live && s.team === team);
  const theirs = stones.filter((s) => s.live && s.team !== team);
  const myBest = Math.min(...mine.map(distanceToTee), 99);
  const theirBest = Math.min(...theirs.map(distanceToTee), 99);
  if (myBest < theirBest) value += 1.1;
  value += Math.max(0, (theirBest - myBest)) * 0.08;
  for (const s of mine) {
    if (inHouse(s)) value += Math.max(0, 1.4 - distanceToTee(s) * 0.18);
    else if (s.x > SHEET.farHogX - 2 && s.x < SHEET.teeX - SHEET.houseR && Math.abs(s.y) < 3.4) value += 0.55; // guard
  }
  for (const s of theirs) if (inHouse(s)) value -= Math.max(0, 1.1 - distanceToTee(s) * 0.14);
  if (lastStone && result.team !== team) value -= 1.6; // hammer must convert
  return value;
}

function candidateShots(stones, team, rng, budget) {
  const shots = [];
  const opp = stones.filter((s) => s.live && s.team !== team).sort((a, b) => distanceToTee(a) - distanceToTee(b));
  const aimAt = (x, y) => Math.atan2(y, x - SHEET.hackX);
  // Draws to spots around the button, both turns, a spread of weights.
  for (const turn of [1, -1]) {
    for (const ty of [-2.6, -1.2, 0, 1.2, 2.6]) {
      for (const extra of [-0.7, 0, 0.7]) {
        shots.push({ team, turn, angle: aimAt(SHEET.teeX, ty - turn * 2.1), power: drawPowerFor(SHEET.teeX) + extra, kind: 'draw' });
      }
    }
    // Guards short of the house, centre and corner.
    for (const gy of [-2.4, 0, 2.4]) {
      shots.push({ team, turn, angle: aimAt(72, gy - turn * 1.4), power: drawPowerFor(72), kind: 'guard' });
    }
  }
  // Takeouts and hit-and-rolls on the opposition's best stones.
  for (const target of opp.slice(0, 3)) {
    for (const turn of [1, -1]) {
      for (const power of [22.5, 24.5, 27]) {
        shots.push({ team, turn, angle: aimAt(target.x, target.y - turn * 0.9), power, kind: 'takeout' });
      }
    }
  }
  // Fill the budget with jittered variants so stronger levels search wider.
  while (shots.length < budget && shots.length) {
    const base = shots[Math.floor(rng() * shots.length)];
    shots.push({ ...base, angle: base.angle + (rng() - 0.5) * 0.02, power: base.power + (rng() - 0.5) * 1.6 });
  }
  return shots.slice(0, Math.max(budget, shots.length));
}

export function chooseAiShot(stones, team, level = 'pro', rng = Math.random, lastStone = false) {
  const spec = DIFFICULTY[level] || DIFFICULTY.pro;
  let best = null, bestValue = -Infinity;
  for (const shot of candidateShots(stones, team, rng, spec.candidates)) {
    const sim = simulateShot(stones, shot);
    let value = evaluatePosition(sim.stones, team, lastStone);
    if (sim.fate === 'hogged') value -= 2.5;
    if (shot.kind === 'takeout' && sim.collisions > 0) value += 0.35;
    if (value > bestValue) { bestValue = value; best = shot; }
  }
  // Human hands: the called shot is never quite the thrown shot.
  const thrown = {
    ...best,
    angle: best.angle + (rng() * 2 - 1) * spec.angleError,
    power: best.power + (rng() * 2 - 1) * spec.powerError,
  };
  return { shot: thrown, called: best, value: bestValue, kind: best.kind };
}

export function shotCallName(kind, team) {
  const who = team === 'red' ? 'RED' : 'YELLOW';
  if (kind === 'takeout') return `${who} calls the TAKEOUT`;
  if (kind === 'guard') return `${who} puts up a GUARD`;
  return `${who} draws to the HOUSE`;
}
