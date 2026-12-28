// Hammer & House physics: a compressed top-down sheet, x down the ice, y across it.
// Units are sheet units. The hack sits at x=8, the tee (house centre) at x=82.
export const SHEET = {
  length: 100, halfWidth: 7.6, hackX: 8, nearHogX: 26, farHogX: 64,
  teeX: 82, teeY: 0, houseR: 6, backX: 90.5, stoneR: 0.72,
};
export const ICE = { friction: 2.55, curl: 0.62, restitution: 0.93, stopSpeed: 0.12 };
export const TEAMS = ['red', 'yellow'];

export function makeStone(team, x, y, vx = 0, vy = 0, turn = 1) {
  return { team, x, y, vx, vy, turn, live: true, moving: vx !== 0 || vy !== 0, touched: false, id: Math.random() };
}
export function stoneSpeed(s) { return Math.hypot(s.vx, s.vy); }
export function distanceToTee(s) { return Math.hypot(s.x - SHEET.teeX, s.y - SHEET.teeY); }
export function inHouse(s) { return s.live && distanceToTee(s) <= SHEET.houseR + SHEET.stoneR; }
export function cloneStones(stones) { return stones.map((s) => ({ ...s })); }

// One physics step for every live stone. `sweeping` names the delivered stone
// being brushed: sweeping warms the ice, so friction and curl both fall away.
export function stepStones(stones, dt, sweeping = null) {
  let collisions = [];
  for (const s of stones) {
    if (!s.live || !s.moving) continue;
    const speed = stoneSpeed(s);
    if (speed <= ICE.stopSpeed) { s.vx = 0; s.vy = 0; s.moving = false; continue; }
    const swept = sweeping === s;
    const friction = ICE.friction * (swept ? 0.58 : 1);
    // Curl grows as the stone slows: the classic late bend toward the button.
    const curlAccel = ICE.curl * s.turn * (swept ? 0.35 : 1) * Math.max(0, 1.15 - speed / 26);
    const ux = s.vx / speed, uy = s.vy / speed;
    // Perpendicular to travel; turn +1 bends one way, -1 the other.
    s.vx += (-uy * curlAccel - ux * friction) * dt;
    s.vy += (ux * curlAccel - uy * friction) * dt;
    const ns = stoneSpeed(s);
    if (ns <= ICE.stopSpeed || (s.vx * ux + s.vy * uy) <= 0) { s.vx = 0; s.vy = 0; s.moving = false; continue; }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
  }
  // Equal-mass elastic collisions with a little energy loss: take-outs transfer
  // most of the shooter's line to the struck stone, as granite on granite does.
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      if (!a.live || !b.live) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy), min = SHEET.stoneR * 2;
      if (dist === 0 || dist >= min) continue;
      const nx = dx / dist, ny = dy / dist, overlap = (min - dist) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const impulse = rel * (1 + ICE.restitution) / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      a.moving = stoneSpeed(a) > ICE.stopSpeed;
      b.moving = stoneSpeed(b) > ICE.stopSpeed;
      a.touched = true; b.touched = true;
      collisions.push({ a, b, strength: rel });
    }
  }
  // Out of play: side lines, through the back, or back behind the hack.
  for (const s of stones) {
    if (!s.live) continue;
    if (Math.abs(s.y) > SHEET.halfWidth || s.x > SHEET.backX + 2.5 || s.x < 1) {
      s.live = false; s.moving = false; s.out = true;
    }
  }
  return collisions;
}

export function allStopped(stones) { return stones.every((s) => !s.live || !s.moving); }

// After a delivery settles: a stone that never crossed the far hog line and
// touched nothing is hogged and removed (simplified hog rule, stated in help).
export function settleDelivered(stone) {
  if (stone.live && !stone.touched && stone.x < SHEET.farHogX) {
    stone.live = false; stone.hogged = true; return 'hogged';
  }
  if (!stone.live) return 'out';
  return inHouse(stone) ? 'in-house' : 'in-play';
}

// Closest stone in the house scores one for every friendly stone nearer the
// tee than the opposition's best. A blank end scores nothing.
export function scoreEnd(stones) {
  const inPlay = stones.filter(inHouse).sort((a, b) => distanceToTee(a) - distanceToTee(b));
  if (!inPlay.length) return { team: null, points: 0, counting: [] };
  const winner = inPlay[0].team;
  const bestOther = inPlay.find((s) => s.team !== winner);
  const limit = bestOther ? distanceToTee(bestOther) : Infinity;
  const counting = inPlay.filter((s) => s.team === winner && distanceToTee(s) < limit);
  return { team: winner, points: counting.length, counting };
}

// The team that did not score throws last next end; a blank keeps the hammer.
export function hammerAfterEnd(currentHammer, scoringTeam) {
  if (!scoringTeam) return currentHammer;
  return scoringTeam === 'red' ? 'yellow' : 'red';
}

// Delivery order for an end: the non-hammer team leads, then alternate, so the
// hammer team always throws the very last stone.
export function deliveryOrder(hammer, stonesPerTeam) {
  const first = hammer === 'red' ? 'yellow' : 'red';
  const order = [];
  for (let i = 0; i < stonesPerTeam; i++) order.push(first, hammer);
  return order;
}

// Run a whole shot headlessly (AI search, aim preview, tests). Deterministic:
// no randomness lives in here, so the same inputs give the same resting place.
export function simulateShot(stones, shot, sweepPlan = null) {
  const sim = cloneStones(stones);
  const delivered = makeStone(shot.team, SHEET.hackX, 0,
    Math.cos(shot.angle) * shot.power, Math.sin(shot.angle) * shot.power, shot.turn);
  sim.push(delivered);
  const path = [{ x: delivered.x, y: delivered.y }];
  let collisions = 0, t = 0;
  while (!allStopped(sim) && t < 30) {
    const sweeping = sweepPlan && sweepPlan(t, delivered) ? delivered : null;
    collisions += stepStones(sim, 1 / 120, sweeping).length;
    t += 1 / 120;
    if (path.length < 400 && Math.abs(delivered.x - path[path.length - 1].x) > 1.4) {
      path.push({ x: delivered.x, y: delivered.y });
    }
  }
  path.push({ x: delivered.x, y: delivered.y });
  const fate = settleDelivered(delivered);
  return { stones: sim, delivered, path, collisions, fate, seconds: t };
}

// Weight names a skip would call, from the raw release speed.
export function weightName(power) {
  if (power < 15) return 'GUARD weight';
  if (power < 20.5) return 'DRAW weight';
  if (power < 22.5) return 'HIT & ROLL weight';
  if (power < 26) return 'TAKEOUT weight';
  return 'PEEL weight';
}
export function drawPowerFor(targetX) {
  // v^2 = 2 a d, the weight that just reaches targetX on clean ice.
  return Math.sqrt(2 * ICE.friction * Math.max(1, targetX - SHEET.hackX));
}
