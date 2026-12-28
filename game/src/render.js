// All drawing for Hammer & House: compressed top-down sheet, house rings,
// granite stones, brush trail, score bug, menus and scoreboards.
import { SHEET, weightName, distanceToTee } from './physics.js';

export const VIEW = { w: 1280, h: 720, left: 36, sheetW: 1208, cy: 344, yScale: 27 };
export const sx = (x) => VIEW.left + (x / SHEET.length) * VIEW.sheetW;
export const sy = (y) => VIEW.cy + y * VIEW.yScale;
export const TEAM_COLORS = { red: '#e0342b', yellow: '#f2b705' };
export const TEAM_NAMES = { red: 'RED', yellow: 'YELLOW' };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function panel(ctx, x, y, w, h, fill = 'rgba(8,24,44,0.92)') {
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
  roundRect(ctx, x, y, w, h, 18); ctx.fillStyle = fill; ctx.fill(); ctx.restore();
  roundRect(ctx, x, y, w, h, 18); ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; ctx.stroke();
}
function text(ctx, str, x, y, size, color = '#fff', align = 'center', weight = 800) {
  ctx.fillStyle = color; ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(str, x, y);
}

export function drawIce(ctx, time) {
  const g = ctx.createLinearGradient(0, 84, 0, 604);
  g.addColorStop(0, '#dceefb'); g.addColorStop(0.5, '#f4faff'); g.addColorStop(1, '#cfe6f7');
  ctx.fillStyle = '#0a1c33'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  roundRect(ctx, 18, 84, 1244, 520, 22); ctx.fillStyle = g; ctx.fill();
  ctx.save(); roundRect(ctx, 18, 84, 1244, 520, 22); ctx.clip();
  // Pebbled ice: deterministic speckle so screenshots are stable.
  ctx.fillStyle = 'rgba(120,170,215,0.20)';
  for (let i = 0; i < 520; i++) {
    const px = 24 + ((i * 197.3) % 1232), py = 92 + ((i * 89.7) % 504);
    ctx.beginPath(); ctx.arc(px, py, 1.5 + (i % 3) * 0.5, 0, 7); ctx.fill();
  }
  // Skate-scar sheen bands.
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  for (let i = 0; i < 5; i++) ctx.fillRect(0, 140 + i * 96 + Math.sin(time / 900 + i) * 3, 1280, 20);
  // Lines: centre, hog lines (red), tee line, back line.
  const line = (x, color, w) => { ctx.fillStyle = color; ctx.fillRect(sx(x) - w / 2, sy(-SHEET.halfWidth), w, SHEET.halfWidth * 2 * VIEW.yScale); };
  ctx.fillStyle = 'rgba(30,90,160,0.55)'; ctx.fillRect(30, VIEW.cy - 2, 1220, 4);
  line(SHEET.nearHogX, '#d63a30', 7); line(SHEET.farHogX, '#d63a30', 7);
  line(SHEET.teeX, 'rgba(30,90,160,0.75)', 4); line(SHEET.backX, 'rgba(30,90,160,0.75)', 4);
  text(ctx, 'HOG', sx(SHEET.nearHogX), sy(-SHEET.halfWidth) + 16, 17, '#b02a22');
  text(ctx, 'HOG', sx(SHEET.farHogX), sy(-SHEET.halfWidth) + 16, 17, '#b02a22');
  text(ctx, 'BACK', sx(SHEET.backX), sy(SHEET.halfWidth) - 14, 15, '#24507e');
  drawHouse(ctx);
  // The hack: two footholds the delivery slides from.
  ctx.fillStyle = '#243447';
  roundRect(ctx, sx(SHEET.hackX) - 26, VIEW.cy - 30, 34, 16, 5); ctx.fill();
  roundRect(ctx, sx(SHEET.hackX) - 26, VIEW.cy + 14, 34, 16, 5); ctx.fill();
  text(ctx, 'HACK', sx(SHEET.hackX) - 8, VIEW.cy + 58, 15, '#24507e');
  ctx.restore();
  // Rink boards with the club name, original to this game.
  ctx.fillStyle = '#123a63'; roundRect(ctx, 18, 84, 1244, 30, 14); ctx.fill();
  ctx.fillStyle = '#123a63'; roundRect(ctx, 18, 574, 1244, 30, 14); ctx.fill();
  text(ctx, 'HAMMER & HOUSE  •  PEBBLE ICE CLUB  •  SHEET 1', 640, 100, 19, '#bfe0ff');
  text(ctx, 'DRAW IT  •  GUARD IT  •  TAKE IT OUT  •  SWEEP HARD', 640, 590, 17, '#8fc3f2');
}

export function drawHouse(ctx) {
  const cx = sx(SHEET.teeX), cy = VIEW.cy, rx = SHEET.houseR * (VIEW.sheetW / 100) * 1.38, ry = SHEET.houseR * VIEW.yScale;
  const rings = [[1, '#2b6cb0'], [0.66, '#ffffff'], [0.4, '#d63a30'], [0.16, '#ffffff']];
  for (const [f, color] of rings) {
    ctx.beginPath(); ctx.ellipse(cx, cy, rx * f, ry * f, 0, 0, 7);
    ctx.fillStyle = color; ctx.fill();
    ctx.strokeStyle = 'rgba(20,50,90,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  }
  ctx.fillStyle = '#123a63'; ctx.beginPath(); ctx.arc(cx, cy, 5, 0, 7); ctx.fill();
  text(ctx, 'HOUSE', cx, cy - ry - 16, 18, '#24507e');
  text(ctx, 'BUTTON', cx + 52, cy + 4, 13, '#5b7d9e', 'left', 700);
}

export function drawStone(ctx, s, highlight = false) {
  if (!s.live && !s.fading) return;
  const x = sx(s.x), y = sy(s.y), r = 18;
  ctx.save();
  if (s.fading) ctx.globalAlpha = Math.max(0, s.fading);
  ctx.fillStyle = 'rgba(20,50,90,0.30)';
  ctx.beginPath(); ctx.ellipse(x + 4, y + 7, r, r * 0.55, 0, 0, 7); ctx.fill();
  const g = ctx.createRadialGradient(x - 6, y - 7, 3, x, y, r);
  g.addColorStop(0, '#fdfdfd'); g.addColorStop(0.65, '#c9d2da'); g.addColorStop(1, '#7e8b96');
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = '#55636e'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r * 0.72, 0, 7);
  ctx.strokeStyle = 'rgba(85,99,110,0.55)'; ctx.lineWidth = 3; ctx.stroke();
  // Coloured handle, rotated by the stone's own spin.
  const spin = s.spin || 0;
  ctx.save(); ctx.translate(x, y); ctx.rotate(spin);
  ctx.fillStyle = TEAM_COLORS[s.team];
  roundRect(ctx, -13, -5, 26, 10, 5); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, 7); ctx.fillStyle = '#fff8e6'; ctx.fill(); ctx.stroke();
  ctx.restore();
  if (highlight) {
    ctx.beginPath(); ctx.arc(x, y, r + 6, 0, 7);
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 4; ctx.setLineDash([8, 6]); ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.restore();
}

export function drawBrushTrail(ctx, state) {
  // The swept path stays on the ice as a bright polished streak.
  for (const p of state.trail) {
    ctx.save(); ctx.globalAlpha = Math.min(0.55, p.strength);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(sx(p.x), sy(p.y), 17, 7, p.angle || 0, 0, 7); ctx.fill();
    ctx.restore();
  }
  const d = state.delivered;
  if (state.phase === 'slide' && d && d.live) {
    const bx = sx(d.x) + 34, wob = Math.sin(state.time / 45) * (state.sweeping ? 26 : 8);
    const by = sy(d.y) + wob;
    ctx.save(); ctx.translate(bx, by); ctx.rotate(0.5 + Math.sin(state.time / 45) * 0.35);
    ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(58, -34); ctx.stroke();
    ctx.fillStyle = state.sweeping ? '#ffcf3f' : '#d9a441';
    roundRect(ctx, -24, -9, 48, 18, 6); ctx.fill();
    ctx.strokeStyle = '#8a5a13'; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
    if (state.sweeping) text(ctx, 'SWEEP!', bx - 64, by - 56, 26, '#b02a22');
  }
}

export function drawAimPreview(ctx, state) {
  if (state.phase !== 'aim' || !state.preview) return;
  ctx.save();
  state.preview.forEach((p, i) => {
    if (i % 2) return;
    ctx.beginPath(); ctx.arc(sx(p.x), sy(p.y), 5, 0, 7);
    ctx.fillStyle = i < 4 ? 'rgba(20,80,150,0.9)' : 'rgba(20,80,150,0.45)'; ctx.fill();
  });
  const last = state.preview[state.preview.length - 1];
  if (last) {
    ctx.beginPath(); ctx.arc(sx(last.x), sy(last.y), 20, 0, 7);
    ctx.strokeStyle = TEAM_COLORS[state.turnTeam]; ctx.lineWidth = 4; ctx.setLineDash([7, 6]); ctx.stroke(); ctx.setLineDash([]);
    text(ctx, 'RESTS HERE?', sx(last.x), sy(last.y) - 36, 16, '#123a63');
  }
  // Skip's broom target on the far side.
  const tx = sx(88), ty = sy(state.aim.targetY);
  ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx + 44, ty - 40); ctx.stroke();
  ctx.fillStyle = '#ffcf3f'; roundRect(ctx, tx - 22, ty - 8, 44, 16, 6); ctx.fill();
  ctx.restore();
}

export function drawScoreBug(ctx, state) {
  panel(ctx, 18, 10, 1244, 64, 'rgba(7,22,42,0.96)');
  const hammerTeam = state.hammer;
  text(ctx, `END ${state.end} / ${state.totalEnds}`, 128, 42, 30, '#ffffff');
  ctx.fillStyle = TEAM_COLORS.red; roundRect(ctx, 252, 22, 34, 40, 8); ctx.fill();
  text(ctx, `RED ${state.scores.red}`, 390, 42, 34, '#ff8a80');
  text(ctx, '—', 492, 42, 30, '#9fb8d4');
  ctx.fillStyle = TEAM_COLORS.yellow; roundRect(ctx, 524, 22, 34, 40, 8); ctx.fill();
  text(ctx, `YELLOW ${state.scores.yellow}`, 680, 42, 34, '#ffd23f');
  // Hammer badge: last-stone advantage, impossible to miss.
  ctx.fillStyle = TEAM_COLORS[hammerTeam]; roundRect(ctx, 812, 18, 252, 48, 12); ctx.fill();
  text(ctx, `HAMMER: ${TEAM_NAMES[hammerTeam]}`, 938, 43, 26, hammerTeam === 'yellow' ? '#3a2a00' : '#ffffff');
  text(ctx, state.modeLabel, 1172, 42, 20, '#bfe0ff');
}

export function drawBottomBar(ctx, state) {
  panel(ctx, 18, 612, 1244, 96, 'rgba(7,22,42,0.96)');
  if (state.phase === 'aim') {
    const a = state.aim;
    text(ctx, `${TEAM_NAMES[state.turnTeam]} TO THROW`, 150, 638, 24, TEAM_COLORS[state.turnTeam] === '#f2b705' ? '#ffd23f' : '#ff8a80');
    text(ctx, a.turn > 0 ? '↻ IN-TURN (curls down)' : '↺ OUT-TURN (curls up)', 150, 676, 19, '#dbeafe');
    // Weight meter with named bands.
    const mx = 330, mw = 470;
    text(ctx, `WEIGHT  ${a.power.toFixed(1)}  •  ${weightName(a.power)}`, mx + mw / 2, 632, 22, '#ffffff');
    const grad = ctx.createLinearGradient(mx, 0, mx + mw, 0);
    grad.addColorStop(0, '#38b2ac'); grad.addColorStop(0.55, '#f2b705'); grad.addColorStop(1, '#e0342b');
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; roundRect(ctx, mx, 652, mw, 22, 11); ctx.fill();
    ctx.fillStyle = grad; roundRect(ctx, mx, 652, mw * Math.min(1, Math.max(0, (a.power - 10) / 20)), 22, 11); ctx.fill();
    text(ctx, 'GUARD', mx + 52, 690, 14, '#9fb8d4'); text(ctx, 'DRAW', mx + 205, 690, 14, '#9fb8d4');
    text(ctx, 'TAKEOUT', mx + 360, 690, 14, '#9fb8d4'); text(ctx, 'PEEL', mx + mw - 30, 690, 14, '#9fb8d4');
    text(ctx, 'Mouse aim • ↑↓ weight • SPACE deliver', 1032, 640, 19, '#dbeafe');
    text(ctx, 'Then HOLD SPACE to sweep!', 1032, 674, 20, '#ffd23f');
  } else if (state.phase === 'slide') {
    const d = state.delivered;
    const speed = d ? Math.hypot(d.vx, d.vy).toFixed(1) : '0';
    text(ctx, state.sweeping ? 'SWEEPING — ice polished, line straightens!' : 'Stone running… HOLD SPACE / mouse to sweep', 470, 644, 26, state.sweeping ? '#ffd23f' : '#ffffff');
    text(ctx, `speed ${speed}  •  ${d && distanceToTee(d) < 12 ? 'closing on the house…' : 'watch the curl bend it late'}  •  F = fast-forward`, 470, 682, 19, '#bfe0ff');
    drawStonesLeft(ctx, state, 1030, 660);
  } else {
    text(ctx, state.message || 'Hammer & House', 470, 644, 25, '#ffffff');
    text(ctx, state.subMessage || 'H help • P pause • M sound • R restart', 470, 682, 19, '#bfe0ff');
    drawStonesLeft(ctx, state, 1030, 660);
  }
}

export function drawStonesLeft(ctx, state, cx, cy) {
  text(ctx, 'STONES LEFT', cx, cy - 26, 15, '#9fb8d4');
  for (const [team, dy] of [['red', 0], ['yellow', 26]]) {
    for (let i = 0; i < state.stonesPerTeam; i++) {
      ctx.beginPath(); ctx.arc(cx - 70 + i * 24, cy + dy, 9, 0, 7);
      ctx.fillStyle = i < state.stonesLeft[team] ? TEAM_COLORS[team] : 'rgba(255,255,255,0.16)';
      ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
    }
  }
}

export function drawHistory(ctx, state) {
  if (!state.history.length) return;
  panel(ctx, 26, 118, 308, 30 + Math.min(5, state.history.length) * 24, 'rgba(7,22,42,0.78)');
  text(ctx, 'SHOT HISTORY', 180, 138, 16, '#ffd23f');
  state.history.slice(-5).forEach((h, i) => text(ctx, h, 40, 164 + i * 24, 15, '#e6f2ff', 'left', 600));
}

export function drawBanner(ctx, state) {
  if (!state.banner || state.time > state.banner.until) return;
  ctx.save(); ctx.globalAlpha = Math.min(1, (state.banner.until - state.time) / 500);
  panel(ctx, 390, 118, 500, 66, 'rgba(176,42,34,0.94)');
  text(ctx, state.banner.text, 640, 152, 34, '#ffffff');
  ctx.restore();
}

export function drawScoreboardTable(ctx, state, cx, cy, title) {
  const rows = state.endScores;
  const w = 620, h = 158 + Math.max(1, rows.length) * 34;
  panel(ctx, cx - w / 2, cy - h / 2, w, h);
  text(ctx, title, cx, cy - h / 2 + 36, 32, '#ffd23f');
  const cols = [cx - 240, cx - 90, cx + 60, cx + 220];
  ['END', 'RED', 'YELLOW', 'HAMMER NEXT'].forEach((h2, i) => text(ctx, h2, cols[i], cy - h / 2 + 78, 18, '#9fb8d4'));
  rows.forEach((r, i) => {
    const y = cy - h / 2 + 112 + i * 34;
    text(ctx, String(r.end), cols[0], y, 22, '#fff');
    text(ctx, String(r.red), cols[1], y, 22, r.red ? '#ff8a80' : '#cbd5e1');
    text(ctx, String(r.yellow), cols[2], y, 22, r.yellow ? '#ffd23f' : '#cbd5e1');
    text(ctx, TEAM_NAMES[r.hammerNext], cols[3], y, 20, '#dbeafe');
  });
  const ty = cy + h / 2 - 30;
  text(ctx, `TOTAL   RED ${state.scores.red}  —  ${state.scores.yellow} YELLOW`, cx, ty, 27, '#ffffff');
  return h;
}

export function drawOverlay(ctx, state) {
  if (state.phase === 'title') {
    ctx.fillStyle = 'rgba(4,14,28,0.55)'; ctx.fillRect(0, 84, 1280, 520);
    panel(ctx, 300, 128, 680, 440);
    text(ctx, 'HAMMER & HOUSE', 640, 190, 56, '#ffd23f');
    text(ctx, 'A complete curling match on one sheet of pebble ice', 640, 238, 22, '#dbeafe');
    const items = [
      ['1', 'VS AI — club, pro or elite skip'],
      ['2', '2 PLAYERS — hotseat on one keyboard'],
      ['3', 'PRACTICE — draw to the button, chase your best'],
      ['E', `Ends: ${state.totalEnds}   (E toggles 4 / 8)`],
      ['D', `AI level: ${state.difficulty.toUpperCase()}   (D cycles)`],
    ];
    items.forEach(([key, label], i) => {
      ctx.fillStyle = '#f2b705'; roundRect(ctx, 400, 272 + i * 48, 44, 36, 9); ctx.fill();
      text(ctx, key, 422, 291 + i * 48, 22, '#3a2a00');
      text(ctx, label, 466, 291 + i * 48, 23, '#ffffff', 'left');
    });
    text(ctx, state.best ? `Best match margin saved: ${state.best}` : 'Mouse aim • Space deliver & sweep • H for the full rules', 640, 534, 19, '#9fb8d4');
  } else if (state.phase === 'help') {
    panel(ctx, 190, 104, 900, 500);
    text(ctx, 'HOW TO PLAY', 640, 146, 38, '#ffd23f');
    const lines = [
      'AIM with the mouse (or ← →). The dotted line previews the curl.',
      'WEIGHT with ↑ ↓ or the wheel: guard, draw, takeout, peel.',
      'TURN with A / D: in-turn curls down the sheet, out-turn curls up.',
      'DELIVER with SPACE or click. Then HOLD SPACE to sweep:',
      'sweeping polishes the ice — the stone runs farther and straighter.',
      'Closest stone in the house scores; every stone nearer than the',
      "opposition's best counts. Blank end: hammer stays put.",
      'The team that did not score throws last next end — the hammer.',
      'A stone stopping short of the far hog line untouched is hogged out.',
      'Guards, draws, freezes and takeouts all work. Plan the end!',
      'P pause • M sound • F fast-forward • R restart • Esc back',
    ];
    lines.forEach((l, i) => text(ctx, l, 640, 196 + i * 36, 22, '#e6f2ff', 'center', 600));
  } else if (state.phase === 'pause') {
    panel(ctx, 440, 250, 400, 190);
    text(ctx, 'PAUSED', 640, 310, 44, '#ffd23f');
    text(ctx, 'P or Esc to resume • R restart', 640, 372, 21, '#dbeafe');
  } else if (state.phase === 'endScore') {
    ctx.fillStyle = 'rgba(4,14,28,0.45)'; ctx.fillRect(0, 84, 1280, 520);
    drawScoreboardTable(ctx, state, 640, 330, state.endTitle || 'END COMPLETE');
    text(ctx, 'SPACE for the next end', 640, 560, 24, '#ffd23f');
  } else if (state.phase === 'over') {
    ctx.fillStyle = 'rgba(4,14,28,0.55)'; ctx.fillRect(0, 84, 1280, 520);
    const winner = state.scores.red === state.scores.yellow ? null : (state.scores.red > state.scores.yellow ? 'red' : 'yellow');
    panel(ctx, 300, 112, 680, 120, winner ? 'rgba(122,74,0,0.95)' : undefined);
    text(ctx, winner ? `🏆 ${TEAM_NAMES[winner]} WINS ${Math.max(state.scores.red, state.scores.yellow)}–${Math.min(state.scores.red, state.scores.yellow)}` : 'A PEELED DRAW — honours even', 640, 158, 40, '#ffd23f');
    text(ctx, winner === 'red' && state.mode === 'ai' ? 'You out-skipped the AI. The hammer was yours.' : 'What a match on Sheet 1.', 640, 204, 21, '#fff3c4');
    drawScoreboardTable(ctx, state, 640, 408, 'FINAL SCOREBOARD');
    text(ctx, 'SPACE / click for a rematch • T title screen', 640, 584, 22, '#ffd23f');
  }
}

export function drawGame(ctx, state) {
  drawIce(ctx, state.time);
  drawBrushTrail(ctx, state);
  drawAimPreview(ctx, state);
  const shot = state.stones.filter((s) => s.live).sort((a, b) => distanceToTee(a) - distanceToTee(b))[0];
  for (const s of state.stones) drawStone(ctx, s, shot === s && state.phase !== 'title');
  if (shot && state.phase !== 'title') {
    text(ctx, `SHOT: ${TEAM_NAMES[shot.team]}`, sx(shot.x), sy(shot.y) - 34, 16, '#123a63');
  }
  drawHistory(ctx, state);
  drawBanner(ctx, state);
  drawScoreBug(ctx, state);
  drawBottomBar(ctx, state);
  drawOverlay(ctx, state);
}
