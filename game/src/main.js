// Hammer & House match flow: modes, ends, hammer, delivery, sweeping, AI turns,
// practice, staging scenes for screenshots, and keyboard + mouse input.
import { SHEET, makeStone, stepStones, allStopped, settleDelivered, scoreEnd, hammerAfterEnd, deliveryOrder, simulateShot, weightName, distanceToTee } from './physics.js';
import { chooseAiShot, shotCallName, mulberry32 } from './ai.js';
import { RinkAudio } from './audio.js';
import { drawGame, sx, sy } from './render.js';

const canvas = document.getElementById('rink');
const ctx = canvas.getContext('2d');
const audio = new RinkAudio();
const rng = mulberry32(20261229);

const state = {
  phase: 'title', mode: 'ai', modeLabel: 'VS AI • PRO', difficulty: 'pro',
  totalEnds: 4, stonesPerTeam: 6, end: 1, hammer: 'red', turnTeam: 'yellow',
  stones: [], scores: { red: 0, yellow: 0 }, endScores: [], history: [],
  stonesLeft: { red: 6, yellow: 6 }, order: [], shotIndex: 0,
  aim: { angle: 0, power: 19.4, turn: 1, targetY: 0 }, preview: null,
  delivered: null, sweeping: false, trail: [], time: 0, message: '', subMessage: '',
  banner: null, endTitle: '', best: Number(localStorage.getItem('hammer-house-best') || 0),
  practiceAttempts: 0, practiceBest: Number(localStorage.getItem('hammer-house-practice') || 0),
  aiTimer: 0, fast: false, frozen: false, lastShotKind: 'draw',
};
window.__hammerHouse = state; // handy for play-testing and screenshot staging

function isAiTurn() { return state.mode === 'ai' && state.turnTeam === 'yellow' && state.phase === 'aim'; }
function banner(text, ms = 2200) { state.banner = { text, until: state.time + ms }; }
function say(message, sub = '') { state.message = message; state.subMessage = sub; }

function resetMatch(mode) {
  state.mode = mode;
  state.scores = { red: 0, yellow: 0 }; state.endScores = []; state.history = [];
  state.end = 1; state.hammer = 'red'; state.practiceAttempts = 0;
  state.modeLabel = mode === 'ai' ? `VS AI • ${state.difficulty.toUpperCase()}`
    : mode === 'hotseat' ? '2 PLAYERS' : 'PRACTICE';
  startEnd();
}
function startEnd() {
  state.stones = []; state.trail = []; state.delivered = null; state.sweeping = false;
  state.order = state.mode === 'practice' ? Array(99).fill('red') : deliveryOrder(state.hammer, state.stonesPerTeam);
  state.shotIndex = 0;
  state.stonesLeft = { red: state.stonesPerTeam, yellow: state.stonesPerTeam };
  beginTurn();
  banner(state.mode === 'practice' ? 'PRACTICE: DRAW TO THE BUTTON' : `END ${state.end} — ${state.hammer.toUpperCase()} HAS HAMMER`, 2400);
}
function beginTurn() {
  state.turnTeam = state.order[state.shotIndex] || 'red';
  state.phase = 'aim'; state.delivered = null; state.sweeping = false;
  state.aim = { angle: 0, power: 19.4, turn: state.turnTeam === 'red' ? 1 : -1, targetY: 0 };
  updatePreview();
  if (isAiTurn()) { state.aiTimer = 650; say('Yellow skip is reading the ice…', 'Watch the call — then sweep your own stones hard.'); }
  else say(`${state.turnTeam.toUpperCase()} to throw`, 'Aim, set the weight, pick a turn, deliver.');
}
function updatePreview() {
  if (state.phase !== 'aim') { state.preview = null; return; }
  const sim = simulateShot(state.stones, { team: state.turnTeam, ...state.aim });
  state.preview = sim.path;
}
function deliver(shot, kind = 'draw') {
  const stone = makeStone(shot.team || state.turnTeam, SHEET.hackX, 0,
    Math.cos(shot.angle) * shot.power, Math.sin(shot.angle) * shot.power, shot.turn);
  stone.spin = shot.turn > 0 ? 0.6 : -0.6;
  state.stones.push(stone);
  state.delivered = stone; state.phase = 'slide'; state.preview = null;
  state.lastShotKind = kind; state.trail = [];
  if (state.mode !== 'practice') state.stonesLeft[stone.team] = Math.max(0, state.stonesLeft[stone.team] - 1);
  audio.ensure(); audio.release();
  say(`${stone.team.toUpperCase()} delivers — ${weightName(shot.power)}`, 'Hold SPACE to sweep: farther and straighter.');
}
function finishShot() {
  const stone = state.delivered;
  const fate = settleDelivered(stone);
  const who = stone.team.toUpperCase();
  let note;
  if (fate === 'hogged') { note = `${who} hogged it — removed`; banner('HOGGED! SHORT OF THE LINE'); audio.hog(); }
  else if (fate === 'out') { note = `${who} through the house — out`; banner('THROUGH THE HOUSE!'); }
  else if (fate === 'in-house') { note = `${who} in the house (${distanceToTee(stone).toFixed(1)} from tee)`; }
  else note = `${who} guard / in play`;
  state.history.push(`E${state.end} ${note}`);
  if (state.mode === 'practice') {
    state.practiceAttempts++;
    const dist = distanceToTee(stone);
    const points = fate === 'in-house' ? Math.max(1, Math.round(10 - dist)) : 0;
    if (points > state.practiceBest) { state.practiceBest = points; localStorage.setItem('hammer-house-practice', String(points)); }
    banner(points ? `+${points} — ${dist.toFixed(1)} FROM THE BUTTON` : 'NO SCORE — TRY MORE WEIGHT', 2600);
    if (points) audio.score(points);
    say(`Practice attempt ${state.practiceAttempts} • best draw ${state.practiceBest} pts`, 'SPACE throws again • C clears the house • T title');
    state.phase = 'practiceRest';
    return;
  }
  state.shotIndex++;
  if (state.shotIndex >= state.order.length) finishEnd();
  else beginTurn();
}
function finishEnd() {
  const result = scoreEnd(state.stones);
  if (result.team) state.scores[result.team] += result.points;
  const nextHammer = hammerAfterEnd(state.hammer, result.team);
  state.endScores.push({
    end: state.end,
    red: result.team === 'red' ? result.points : 0,
    yellow: result.team === 'yellow' ? result.points : 0,
    hammerNext: nextHammer,
  });
  state.endTitle = result.team
    ? `END ${state.end}: ${result.team.toUpperCase()} SCORES ${result.points}`
    : `END ${state.end}: BLANK — HAMMER STAYS`;
  state.history.push(state.endTitle);
  if (result.team) audio.score(result.points);
  state.hammer = nextHammer;
  if (state.end >= state.totalEnds) {
    state.phase = 'over';
    const margin = Math.abs(state.scores.red - state.scores.yellow);
    if (state.mode === 'ai' && state.scores.red > state.scores.yellow && margin > state.best) {
      state.best = margin; localStorage.setItem('hammer-house-best', String(margin));
    }
    audio.win();
  } else {
    state.phase = 'endScore';
  }
  say(state.endTitle, 'SPACE continues');
}
function nextEnd() { state.end++; startEnd(); }

function aiThrow() {
  const lastStone = state.shotIndex === state.order.length - 1;
  const { shot, kind } = chooseAiShot(state.stones, 'yellow', state.difficulty, rng, lastStone);
  banner(shotCallName(kind, 'yellow'), 1800);
  deliver({ ...shot, team: 'yellow' }, kind);
}

// ---- simulation tick -------------------------------------------------------
let lastStamp = performance.now(), sweepSoundAt = 0;
function tick(stamp) {
  const rawDt = Math.min(0.05, (stamp - lastStamp) / 1000);
  lastStamp = stamp;
  if (!state.frozen) {
    state.time += rawDt * 1000;
    if (isAiTurn() && state.phase === 'aim') {
      state.aiTimer -= rawDt * 1000;
      if (state.aiTimer <= 0) aiThrow();
    }
    if (state.phase === 'slide') {
      const steps = state.fast ? 4 : 2;
      for (let i = 0; i < steps; i++) {
        const sweepingStone = state.sweeping && state.delivered && state.delivered.live ? state.delivered : null;
        const hits = stepStones(state.stones, rawDt / steps * 1.35, sweepingStone);
        for (const hit of hits) audio.click(Math.min(3, hit.strength / 6));
        if (sweepingStone && state.delivered.moving) {
          state.trail.push({ x: state.delivered.x + 1.1, y: state.delivered.y, strength: 0.65, angle: Math.atan2(state.delivered.vy, state.delivered.vx) });
          if (state.trail.length > 90) state.trail.shift();
        }
      }
      for (const s of state.stones) if (s.moving) s.spin = (s.spin || 0) + s.turn * rawDt * 0.9;
      if (state.sweeping && state.time > sweepSoundAt) { audio.sweepTick(); sweepSoundAt = state.time + 140; }
      if (allStopped(state.stones)) finishShot();
    }
    for (const p of state.trail) p.strength *= 0.998;
  }
  drawGame(ctx, state);
  requestAnimationFrame(tick);
}

// ---- input -----------------------------------------------------------------
function aimFromMouse(ev) {
  if (state.phase !== 'aim' || isAiTurn()) return;
  const rect = canvas.getBoundingClientRect();
  const mx = (ev.clientX - rect.left) * (1280 / rect.width);
  const my = (ev.clientY - rect.top) * (720 / rect.height);
  // Convert the pointer back to sheet units, then aim the broom there.
  const sheetY = (my - 344) / 27;
  state.aim.targetY = Math.max(-6, Math.min(6, sheetY));
  state.aim.angle = Math.atan2(state.aim.targetY - state.aim.turn * 2.0, 74);
  if (mx > sx(30)) updatePreview();
}
canvas.addEventListener('mousemove', aimFromMouse);
canvas.addEventListener('mousedown', (ev) => {
  audio.ensure();
  if (state.phase === 'slide') { state.sweeping = true; return; }
  if (state.phase === 'aim' && !isAiTurn()) { aimFromMouse(ev); deliver({ team: state.turnTeam, ...state.aim }); }
  else if (state.phase === 'over') resetMatch(state.mode);
  else if (state.phase === 'endScore') nextEnd();
  else if (state.phase === 'practiceRest') beginTurn();
});
window.addEventListener('mouseup', () => { state.sweeping = false; });
canvas.addEventListener('wheel', (ev) => {
  if (state.phase !== 'aim') return;
  ev.preventDefault();
  state.aim.power = clampPower(state.aim.power - Math.sign(ev.deltaY) * 0.35);
  updatePreview();
}, { passive: false });
function clampPower(p) { return Math.max(10, Math.min(30, p)); }

window.addEventListener('keydown', (ev) => {
  const key = ev.key.toLowerCase();
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) ev.preventDefault();
  if (ev.repeat && key !== ' ') return;
  audio.ensure();
  if (key === 'm') { say(audio.toggle() ? 'Sound on' : 'Sound off'); return; }
  if (key === 'h') { state.phase = state.phase === 'help' ? (state.returnPhase || 'title') : (state.returnPhase = state.phase, 'help'); return; }
  if (key === 'p' || key === 'escape') {
    if (state.phase === 'pause') state.phase = state.returnPhase || 'aim';
    else if (['aim', 'slide'].includes(state.phase)) { state.returnPhase = state.phase; state.phase = 'pause'; }
    else if (state.phase === 'help') state.phase = state.returnPhase || 'title';
    return;
  }
  if (state.phase === 'title') {
    if (key === '1') resetMatch('ai');
    else if (key === '2') resetMatch('hotseat');
    else if (key === '3') resetMatch('practice');
    else if (key === 'e') { state.totalEnds = state.totalEnds === 4 ? 8 : 4; audio.ui(); }
    else if (key === 'd') {
      const levels = ['club', 'pro', 'elite'];
      state.difficulty = levels[(levels.indexOf(state.difficulty) + 1) % 3];
      state.modeLabel = `VS AI • ${state.difficulty.toUpperCase()}`; audio.ui();
    }
    return;
  }
  if (key === 't') { state.phase = 'title'; return; }
  if (key === 'r') { resetMatch(state.mode); return; }
  if (key === 'f') { state.fast = !state.fast; say(state.fast ? 'Fast-forward on' : 'Fast-forward off'); return; }
  if (state.phase === 'over' && (key === ' ' || key === 'enter')) { resetMatch(state.mode); return; }
  if (state.phase === 'endScore' && (key === ' ' || key === 'enter')) { nextEnd(); return; }
  if (state.phase === 'practiceRest') {
    if (key === 'c') { state.stones = []; state.trail = []; }
    if (key === ' ' || key === 'c' || key === 'enter') beginTurn();
    return;
  }
  if (state.phase === 'slide' && key === ' ') { state.sweeping = true; return; }
  if (state.phase !== 'aim' || isAiTurn()) return;
  if (key === 'arrowup' || key === 'w') state.aim.power = clampPower(state.aim.power + 0.3);
  else if (key === 'arrowdown' || key === 's') state.aim.power = clampPower(state.aim.power - 0.3);
  else if (key === 'arrowleft') { state.aim.angle -= 0.0022; state.aim.targetY -= 0.18; }
  else if (key === 'arrowright') { state.aim.angle += 0.0022; state.aim.targetY += 0.18; }
  else if (key === 'a') state.aim.turn = -1;
  else if (key === 'd') state.aim.turn = 1;
  else if (key === ' ' || key === 'enter') { deliver({ team: state.turnTeam, ...state.aim }); return; }
  else return;
  updatePreview();
});
window.addEventListener('keyup', (ev) => { if (ev.key === ' ') state.sweeping = false; });

// ---- deterministic staging scenes (screenshots, demos) ---------------------
function stagedStone(team, x, y, spin = 0.4) {
  const s = makeStone(team, x, y); s.spin = spin; state.stones.push(s); return s;
}
function stageBase() {
  state.mode = 'ai'; state.modeLabel = 'VS AI • PRO'; state.difficulty = 'pro';
  state.totalEnds = 4; state.end = 3; state.hammer = 'yellow';
  state.scores = { red: 4, yellow: 3 }; state.stones = []; state.trail = [];
  state.endScores = [
    { end: 1, red: 0, yellow: 3, hammerNext: 'red' },
    { end: 2, red: 4, yellow: 0, hammerNext: 'yellow' },
  ];
  state.history = ['E3 RED in the house (1.2 to tee)', 'E3 YELLOW guard / in play', 'E3 RED takeout — rolls wide'];
  state.stonesLeft = { red: 2, yellow: 3 };
  state.frozen = true;
}
function stageScene(name) {
  stageBase();
  if (name === 'cover' || name === 'sweep') {
    stagedStone('yellow', 82.6, 0.7, -0.5); stagedStone('red', 80.9, -1.6, 0.8);
    stagedStone('yellow', 84.8, 2.7, 0.2); stagedStone('red', 78.4, 2.2, -0.9);
    stagedStone('yellow', 72.5, -0.4, 0.5); stagedStone('red', 75.8, -3.4, 1.1);
    const runner = stagedStone('red', name === 'cover' ? 68 : 76.2, name === 'cover' ? -2.0 : -2.2, 0.7);
    runner.vx = 13; runner.vy = 1.1; runner.moving = true; runner.turn = 1;
    state.delivered = runner; state.turnTeam = 'red'; state.phase = 'slide'; state.sweeping = true;
    for (let i = 0; i < 26; i++) {
      const t = i / 25;
      state.trail.push({ x: runner.x - 22 + t * 21, y: runner.y - 2.6 * (1 - t) * (1 - t) + Math.sin(t * 9) * 0.22, strength: 0.25 + t * 0.55, angle: 0.08 });
    }
    if (name === 'sweep') {
      banner('TAKEOUT! SWEEP HARD!', 999999);
      say('SWEEPING — ice polished, line straightens!', 'speed 13.0 • closing on the house • F = fast-forward');
    } else {
      say('RED delivers — DRAW weight, curling to the button', 'Hold SPACE to sweep: farther and straighter.');
    }
  } else if (name === 'aim') {
    stagedStone('yellow', 82.4, 0.5, -0.4); stagedStone('red', 84.4, 3.6, 0.9);
    stagedStone('yellow', 72.8, 2.9, 0.3); stagedStone('red', 85.6, -2.8, -1.0);
    state.turnTeam = 'red'; state.phase = 'aim'; state.stonesLeft = { red: 2, yellow: 2 };
    state.aim = { angle: Math.atan2(0.4 - 2.0, 74), power: 20.2, turn: 1, targetY: 0.4 };
    updatePreview();
    say('RED to throw — draw weight called', 'Aim, set the weight, pick a turn, deliver.');
  } else if (name === 'score') {
    stagedStone('red', 82.3, 0.4, 0.6); stagedStone('red', 80.8, -1.8, -0.7);
    stagedStone('yellow', 84.9, 2.9, 0.1); stagedStone('yellow', 77.9, 3.4, 1.0);
    state.end = 4; state.scores = { red: 7, yellow: 5 }; state.hammer = 'yellow';
    state.endScores.push(
      { end: 3, red: 0, yellow: 2, hammerNext: 'red' },
      { end: 4, red: 3, yellow: 0, hammerNext: 'yellow' },
    );
    state.phase = 'over'; state.stonesLeft = { red: 0, yellow: 0 };
    say('RED WINS 7–5', 'SPACE for a rematch');
  } else {
    state.frozen = false; state.phase = 'title';
    stagedStone('yellow', 82.6, 0.7, -0.5); stagedStone('red', 80.9, -1.6, 0.8);
    stagedStone('yellow', 72.5, -0.4, 0.5); stagedStone('red', 66, -2.3, 0.7);
  }
}
const scene = new URLSearchParams(location.search).get('scene') || location.hash.replace('#', '');
stageScene(['cover', 'aim', 'sweep', 'score'].includes(scene) ? scene : 'title');
requestAnimationFrame(tick);
