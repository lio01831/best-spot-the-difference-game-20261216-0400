// Postcard Pairs — a spot-the-difference game.
// Two near-identical postcards sit side by side; the right one hides a
// handful of changes. Click a difference in either picture to ring it on
// both. Seven postcards, hints, streaks, stars, and a clock.
import { LEVELS, buildLevel } from './scenes.js';
import { drawBackground, drawObject, SCENE_W, SCENE_H } from './art.js';
import { sfx, setMuted, isMuted } from './audio.js';

const W = 1280, H = 800;
const PANEL = { y: 108, w: 592, h: 500, lx: 28, rx: 660 };
const FONT = '"Trebuchet MS", Verdana, "DejaVu Sans", sans-serif';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
canvas.width = W; canvas.height = H;

const params = new URLSearchParams(location.search);
const shot = params.get('shot'); // start | play | late | win (screenshot states)
const seedBase = Number(params.get('seed')) > 0 ? 20261216 + Number(params.get('seed')) : 20261216;

// --------------------------------------------------------------------- state
const G = {
  mode: 'title', // title | playing | paused | complete | win
  levelIndex: 0,
  scene: null,
  score: 0,
  levelScoreStart: 0,
  elapsed: 0,
  totalElapsed: 0,
  mistakes: 0,
  streak: 0,
  bestStreak: 0,
  hintsLeft: 3,
  hint: null, // {x, y, until}
  marks: [], // transient wrong-click crosses {panel, x, y, until}
  pops: [], // transient score popups {x, y, text, until, color}
  message: '',
  stars: LEVELS.map(() => 0),
  unlocked: 1,
  cursor: { panel: 0, x: SCENE_W / 2, y: SCENE_H / 2, visible: false },
  hover: null,
  now: 0,
  buttons: [],
};

try {
  const saved = JSON.parse(localStorage.getItem('postcard-pairs') || 'null');
  if (saved && !shot) {
    G.stars = LEVELS.map((_, i) => saved.stars?.[i] || 0);
    G.unlocked = Math.min(LEVELS.length, Math.max(1, saved.unlocked || 1));
  }
} catch { /* storage unavailable: play without saving */ }

function save() {
  try { localStorage.setItem('postcard-pairs', JSON.stringify({ stars: G.stars, unlocked: G.unlocked })); } catch { /* ignore */ }
}
function announce(text) { if (statusEl) statusEl.textContent = text; }
function remaining() { return G.scene.diffs.filter((d) => !d.found).length; }
function fmtTime(sec) {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function startLevel(index, keepScore = true) {
  G.levelIndex = index;
  G.scene = buildLevel(index, seedBase);
  G.elapsed = 0;
  G.mistakes = 0;
  G.streak = 0;
  G.hintsLeft = 3;
  G.hint = null;
  G.marks = [];
  G.pops = [];
  if (!keepScore) { G.score = 0; G.totalElapsed = 0; }
  G.levelScoreStart = G.score;
  G.unlocked = Math.max(G.unlocked, index + 1);
  G.mode = 'playing';
  G.message = `Find ${G.scene.diffs.length} differences on the ${LEVELS[index].name} postcard.`;
  announce(G.message);
}

function starsFor() {
  const par = LEVELS[G.levelIndex].par;
  if (G.elapsed <= par && G.mistakes <= 2) return 3;
  if (G.elapsed <= par * 1.8 && G.mistakes <= 6) return 2;
  return 1;
}

function finishLevel() {
  const stars = starsFor();
  G.stars[G.levelIndex] = Math.max(G.stars[G.levelIndex], stars);
  G.unlocked = Math.max(G.unlocked, Math.min(LEVELS.length, G.levelIndex + 2));
  const bonus = Math.max(0, Math.round((LEVELS[G.levelIndex].par * 1.6 - G.elapsed) * 2));
  G.score += bonus + stars * 100;
  G.totalElapsed += G.elapsed;
  save();
  if (G.levelIndex === LEVELS.length - 1) {
    G.mode = 'win';
    sfx.win();
    announce(`You finished every postcard. Final score ${G.score}.`);
  } else {
    G.mode = 'complete';
    sfx.complete();
    announce(`Postcard complete with ${stars} stars.`);
  }
}

function mark(panel, sx, sy) {
  if (G.mode !== 'playing') return;
  const d = G.scene.diffs.find((it) => !it.found &&
    (Math.hypot(it.x - sx, it.y - sy) <= it.radius ||
     Math.hypot(it.altX - sx, it.altY - sy) <= it.radius));
  const px = (panel === 0 ? PANEL.lx : PANEL.rx) + (sx / SCENE_W) * PANEL.w;
  const py = PANEL.y + (sy / SCENE_H) * PANEL.h;
  if (d) {
    d.found = true;
    G.streak += 1;
    G.bestStreak = Math.max(G.bestStreak, G.streak);
    const pts = 100 + (G.streak - 1) * 25;
    G.score += pts;
    G.pops.push({ x: px, y: py - 34, text: `+${pts}`, until: G.now + 900, color: '#ffd166' });
    sfx.found(G.streak);
    const left = remaining();
    G.message = left === 0 ? 'That was the last one!' :
      left === 1 ? 'One difference still hiding…' : `${left} differences still hiding.`;
    announce(G.message);
    if (left === 0) finishLevel();
  } else {
    G.mistakes += 1;
    G.streak = 0;
    G.score = Math.max(G.levelScoreStart, G.score - 40);
    G.elapsed += 3; // wrong clicks cost three seconds
    G.marks.push({ panel, x: sx, y: sy, until: G.now + 650 });
    G.pops.push({ x: px, y: py - 30, text: '−40 · +3s', until: G.now + 800, color: '#ff8fa3' });
    sfx.wrong();
    G.message = 'Nothing changed there. Keep looking…';
    announce(G.message);
  }
}

function useHint() {
  if (G.mode !== 'playing' || G.hintsLeft <= 0) return;
  const hidden = G.scene.diffs.filter((d) => !d.found);
  if (!hidden.length) return;
  const d = hidden[Math.floor(Math.random() * hidden.length)];
  G.hintsLeft -= 1;
  G.score = Math.max(G.levelScoreStart, G.score - 60);
  G.hint = { x: d.x, y: d.y, until: G.now + 1600 };
  sfx.hint();
  G.message = `Hint used — a dashed ring marks one hiding spot. ${G.hintsLeft} hints left.`;
  announce(G.message);
}

// ------------------------------------------------------------------- drawing
function rr(x, y, w, h, r) {
  const q = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + q, y);
  ctx.arcTo(x + w, y, x + w, y + h, q);
  ctx.arcTo(x + w, y + h, x, y + h, q);
  ctx.arcTo(x, y + h, x, y, q);
  ctx.arcTo(x, y, x + w, y, q);
  ctx.closePath();
}
function text(str, x, y, size, color, align = 'center', weight = 'bold') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}
function button(id, x, y, w, h, label, opts = {}) {
  const hover = G.hover && G.hover.x >= x && G.hover.x <= x + w && G.hover.y >= y && G.hover.y <= y + h;
  rr(x, y, w, h, 12);
  ctx.fillStyle = opts.disabled ? '#4a4560' : hover ? (opts.hot || '#ffb703') : (opts.fill || '#3a3560');
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.6; ctx.stroke();
  text(label, x + w / 2, y + h / 2 + 1, opts.size || 19, opts.disabled ? '#9a95b5' : hover ? '#2b2340' : '#fdf6ec');
  if (!opts.disabled) G.buttons.push({ id, x, y, w, h });
}

function drawPanel(panel, objects, label) {
  const x = panel === 0 ? PANEL.lx : PANEL.rx;
  // postcard frame with stamp corner
  rr(x - 8, PANEL.y - 8, PANEL.w + 16, PANEL.h + 16, 18);
  ctx.fillStyle = '#fdf6ec'; ctx.fill();
  ctx.save();
  rr(x, PANEL.y, PANEL.w, PANEL.h, 12); ctx.clip();
  ctx.translate(x, PANEL.y);
  ctx.scale(PANEL.w / SCENE_W, PANEL.h / SCENE_H);
  drawBackground(ctx, G.scene.level);
  for (const o of objects) drawObject(ctx, o);
  ctx.restore();
  // label tab
  rr(x + 14, PANEL.y + 12, 118, 34, 17);
  ctx.fillStyle = 'rgba(27,22,52,0.78)'; ctx.fill();
  text(label, x + 73, PANEL.y + 30, 17, '#fdf6ec');
  // postage stamp
  rr(x + PANEL.w - 62, PANEL.y + 12, 48, 56, 4);
  ctx.fillStyle = 'rgba(253,246,236,0.92)'; ctx.fill();
  ctx.strokeStyle = 'rgba(27,22,52,0.4)'; ctx.setLineDash([3, 3]); ctx.lineWidth = 1.6; ctx.stroke(); ctx.setLineDash([]);
  text('✉', x + PANEL.w - 38, PANEL.y + 34, 24, '#e63946');
  text(`${G.levelIndex + 1}/7`, x + PANEL.w - 38, PANEL.y + 58, 13, '#5a5478');
}

function sceneToScreen(panel, sx, sy) {
  return {
    x: (panel === 0 ? PANEL.lx : PANEL.rx) + (sx / SCENE_W) * PANEL.w,
    y: PANEL.y + (sy / SCENE_H) * PANEL.h,
  };
}

function ring(panel, sx, sy, color, width, dashed = false, r = 40) {
  const p = sceneToScreen(panel, sx, sy);
  const pr = (r / SCENE_W) * PANEL.w;
  ctx.beginPath(); ctx.arc(p.x, p.y, pr, 0, Math.PI * 2);
  ctx.strokeStyle = color; ctx.lineWidth = width;
  if (dashed) ctx.setLineDash([9, 7]);
  ctx.stroke(); ctx.setLineDash([]);
  return p;
}

function drawMarks() {
  const pulse = 1 + Math.sin(G.now / 240) * 0.05;
  for (const d of G.scene.diffs) {
    if (!d.found) continue;
    for (const panel of [0, 1]) {
      ring(panel, d.x, d.y, 'rgba(255,183,3,0.95)', 4.4, false, d.radius * 0.92 * pulse);
      ring(panel, d.x, d.y, 'rgba(255,255,255,0.85)', 1.8, false, d.radius * 0.92 * pulse + 4);
    }
    const p = sceneToScreen(1, d.x, d.y);
    ctx.beginPath(); ctx.arc(p.x + 34, p.y - 34, 13, 0, Math.PI * 2);
    ctx.fillStyle = '#06d6a0'; ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.4; ctx.stroke();
    text('✓', p.x + 34, p.y - 33, 16, '#073b2e');
  }
  if (G.hint && G.now < G.hint.until) {
    for (const panel of [0, 1]) ring(panel, G.hint.x, G.hint.y, '#ff8fa3', 3.6, true, 48);
  }
  for (const m of G.marks) {
    if (G.now >= m.until) continue;
    const p = sceneToScreen(m.panel, m.x, m.y);
    ctx.strokeStyle = '#ef476f'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x - 13, p.y - 13); ctx.lineTo(p.x + 13, p.y + 13);
    ctx.moveTo(p.x + 13, p.y - 13); ctx.lineTo(p.x - 13, p.y + 13);
    ctx.stroke();
  }
  if (G.cursor.visible && G.mode === 'playing') {
    const p = sceneToScreen(G.cursor.panel, G.cursor.x, G.cursor.y);
    ctx.beginPath(); ctx.arc(p.x, p.y, 26, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.beginPath(); ctx.arc(p.x, p.y, 26, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(27,22,52,0.8)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(p.x, p.y, 3.4, 0, Math.PI * 2); ctx.fill();
  }
}

function drawHud() {
  const level = LEVELS[G.levelIndex];
  text('POSTCARD PAIRS', 30, 34, 25, '#ffd166', 'left');
  text(`Postcard ${G.levelIndex + 1} of 7 · ${level.name}`, 30, 66, 18, '#cfc9ec', 'left', 'normal');

  // remaining counter, dead centre and impossible to miss
  const left = remaining();
  const total = G.scene.diffs.length;
  rr(500, 14, 280, 72, 18);
  ctx.fillStyle = '#ffd166'; ctx.fill();
  text(`${left} LEFT TO FIND`, 640, 40, 30, '#2b2340');
  // found pips
  for (let i = 0; i < total; i++) {
    ctx.beginPath(); ctx.arc(640 - (total - 1) * (total > 10 ? 10.5 : 13) + i * (total > 10 ? 21 : 26), 68, 8, 0, Math.PI * 2);
    ctx.fillStyle = i < total - left ? '#06d6a0' : 'rgba(43,35,64,0.25)';
    ctx.fill();
    if (i < total - left) text('✓', 640 - (total - 1) * (total > 10 ? 10.5 : 13) + i * (total > 10 ? 21 : 26), 69, 11, '#073b2e');
  }

  text(`⏱ ${fmtTime(G.elapsed)}`, 1250, 32, 26, '#fdf6ec', 'right');
  text(`Score ${G.score}   ·   Streak ×${G.streak}   ·   Hints ${G.hintsLeft}`, 1250, 66, 18, '#cfc9ec', 'right', 'normal');
}

function drawBottom() {
  text(G.message, 640, 646, 20, '#fdf6ec');
  // postcard progress
  for (let i = 0; i < LEVELS.length; i++) {
    const x = 640 - (LEVELS.length - 1) * 34 + i * 68;
    rr(x - 27, 668, 54, 40, 9);
    ctx.fillStyle = i === G.levelIndex ? '#ffd166' : i < G.unlocked ? '#3a3560' : '#2a2745';
    ctx.fill();
    text(String(i + 1), x, 684, 18, i === G.levelIndex ? '#2b2340' : '#cfc9ec');
    text(G.stars[i] ? '★'.repeat(G.stars[i]) : (i < G.unlocked ? '·' : '—'), x, 700, 11, i === G.levelIndex ? '#2b2340' : '#ffd166');
  }
  button('hint', 36, 724, 168, 52, `◎ Hint (${G.hintsLeft})`, { disabled: G.hintsLeft <= 0 || G.mode !== 'playing' });
  button('pause', 216, 724, 150, 52, G.mode === 'paused' ? '▶ Resume' : '⏸ Pause');
  button('restart', 378, 724, 168, 52, '↺ Restart');
  button('sound', 734, 724, 168, 52, isMuted() ? '♪ Sound off' : '♪ Sound on');
  button('title', 914, 724, 150, 52, '✉ Postcards');
  text('Click a change · H hint · P pause', 1076, 750, 13, '#8f89b5', 'left', 'normal');
}

function drawTitle() {
  drawPanel(0, G.scene.left, 'ORIGINAL');
  drawPanel(1, G.scene.right, 'SPOT IT →');
  // a couple of demo rings so the cover shows the idea instantly
  for (const d of G.scene.diffs.slice(0, 2)) {
    for (const panel of [0, 1]) ring(panel, d.x, d.y, 'rgba(255,183,3,0.95)', 4.4, false, d.radius * 0.92);
  }
  ctx.fillStyle = 'rgba(16,13,38,0.55)';
  ctx.fillRect(0, 0, W, H);
  rr(290, 96, 700, 600, 26);
  ctx.fillStyle = 'rgba(253,246,236,0.97)'; ctx.fill();
  ctx.strokeStyle = '#e63946'; ctx.lineWidth = 3; ctx.setLineDash([10, 7]); ctx.stroke(); ctx.setLineDash([]);
  text('✉  POSTCARD PAIRS  ✉', 640, 158, 52, '#2b2340');
  text('Two postcards. One is lying.', 640, 204, 24, '#e63946');
  text('The right-hand postcard hides a handful of changes — something', 640, 248, 19, '#4a4560', 'center', 'normal');
  text('missing, recoloured, resized, flipped, shifted, or quietly added.', 640, 276, 19, '#4a4560', 'center', 'normal');
  text('Click a difference in either picture and a gold ring marks it on both.', 640, 304, 19, '#4a4560', 'center', 'normal');
  text('Wrong clicks cost 40 points and 3 seconds. Hints cost 60. Beat par for ★★★.', 640, 332, 17, '#8a84ad', 'center', 'normal');

  button('play', 490, 362, 300, 64, '▶  Start spotting', { fill: '#e63946', hot: '#ffb703', size: 25 });
  text('or pick a postcard:', 640, 456, 17, '#8a84ad', 'center', 'normal');
  LEVELS.forEach((lv, i) => {
    const x = 348 + i * 86;
    const locked = i >= G.unlocked && !shot;
    rr(x, 480, 76, 92, 12);
    ctx.fillStyle = locked ? '#d8d2e8' : '#3a3560'; ctx.fill();
    text(String(i + 1), x + 38, 506, 26, locked ? '#8a84ad' : '#ffd166');
    text(locked ? 'locked' : `${lv.diffs} diffs`, x + 38, 534, 14, locked ? '#8a84ad' : '#fdf6ec');
    text(G.stars[i] ? '★'.repeat(G.stars[i]) : ['Harbour','Market','Observ.','Glassh.','Snow','Oasis','Reef'][i], x + 38, 554, 12, '#ffb703');
    if (!locked) G.buttons.push({ id: `level-${i}`, x, y: 480, w: 76, h: 92 });
  });
  text('Mouse / touch: click the change · Keyboard: arrows move, Tab switches picture, Enter marks', 640, 612, 15, '#8a84ad', 'center', 'normal');
  text('H hint · P pause · R restart · M mute · 1–7 pick a postcard', 640, 638, 15, '#8a84ad', 'center', 'normal');
}

function drawOverlayCard(title, lines, btnId, btnLabel) {
  ctx.fillStyle = 'rgba(16,13,38,0.55)';
  ctx.fillRect(0, 0, W, H);
  rr(390, 210, 500, 380, 26);
  ctx.fillStyle = 'rgba(253,246,236,0.97)'; ctx.fill();
  ctx.strokeStyle = '#e63946'; ctx.lineWidth = 3; ctx.setLineDash([10, 7]); ctx.stroke(); ctx.setLineDash([]);
  text(title, 640, 272, 40, '#2b2340');
  lines.forEach((ln, i) => text(ln.text, 640, 330 + i * 40, ln.size || 21, ln.color || '#4a4560', 'center', ln.weight || 'normal'));
  button(btnId, 490, 496, 300, 60, btnLabel, { fill: '#e63946', hot: '#ffb703', size: 23 });
}

function render() {
  G.buttons = [];
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#241f4d'); bg.addColorStop(1, '#171331');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  // faint postmark circles in the backdrop
  ctx.strokeStyle = 'rgba(255,255,255,0.06)'; ctx.lineWidth = 3;
  for (const [x, y, r] of [[90, 740, 70], [1210, 60, 84], [640, 790, 56]]) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, r - 14, 0, Math.PI * 2); ctx.stroke();
  }

  if (G.mode === 'title') { drawTitle(); return; }

  drawHud();
  drawPanel(0, G.scene.left, 'ORIGINAL');
  drawPanel(1, G.scene.right, 'SPOT IT →');
  drawMarks();
  drawBottom();

  for (const p of G.pops) {
    if (G.now >= p.until) continue;
    const rise = (p.until - G.now) / 900;
    text(p.text, p.x, p.y - (1 - rise) * 26, 22, p.color);
  }

  if (G.mode === 'paused') {
    drawOverlayCard('⏸ Paused', [
      { text: `${LEVELS[G.levelIndex].name} is waiting for you.`, size: 20 },
      { text: `${remaining()} differences still hiding · ${fmtTime(G.elapsed)} so far`, size: 19, color: '#8a84ad' },
    ], 'resume', '▶  Keep spotting');
  } else if (G.mode === 'complete') {
    const stars = starsFor();
    drawOverlayCard('✉ Postcard complete!', [
      { text: '★'.repeat(stars) + '☆'.repeat(3 - stars), size: 44, color: '#ffb703', weight: 'bold' },
      { text: `${LEVELS[G.levelIndex].name} · ${fmtTime(G.elapsed)} · ${G.mistakes} wrong clicks`, size: 20 },
      { text: `Score ${G.score} · best streak ×${G.bestStreak}`, size: 20 },
      { text: `Next: ${LEVELS[G.levelIndex + 1].name} (${LEVELS[G.levelIndex + 1].diffs} differences)`, size: 18, color: '#8a84ad' },
    ], 'next', 'Next postcard →');
  } else if (G.mode === 'win') {
    const totalStars = G.stars.reduce((a, b) => a + b, 0);
    drawOverlayCard('🏆 Every postcard solved!', [
      { text: `${totalStars} of 21 stars`, size: 34, color: '#ffb703', weight: 'bold' },
      { text: `Final score ${G.score}`, size: 24, weight: 'bold' },
      { text: `Total time ${fmtTime(G.totalElapsed)} · best streak ×${G.bestStreak}`, size: 20 },
      { text: 'The lying postcards have been caught. Nice eyes.', size: 18, color: '#8a84ad' },
    ], 'again', '↺  Play again');
  }
}

// --------------------------------------------------------------------- input
function toLogical(ev) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((ev.clientX - rect.left) / rect.width) * W,
    y: ((ev.clientY - rect.top) / rect.height) * H,
  };
}
function panelAt(p) {
  for (const panel of [0, 1]) {
    const x = panel === 0 ? PANEL.lx : PANEL.rx;
    if (p.x >= x && p.x <= x + PANEL.w && p.y >= PANEL.y && p.y <= PANEL.y + PANEL.h) {
      return { panel, sx: ((p.x - x) / PANEL.w) * SCENE_W, sy: ((p.y - PANEL.y) / PANEL.h) * SCENE_H };
    }
  }
  return null;
}
function pressButton(id) {
  sfx.click();
  if (id === 'play') startLevel(0, false);
  else if (id.startsWith('level-')) startLevel(Number(id.slice(6)), false);
  else if (id === 'hint') useHint();
  else if (id === 'pause') { if (G.mode === 'playing') G.mode = 'paused'; else if (G.mode === 'paused') G.mode = 'playing'; }
  else if (id === 'resume') G.mode = 'playing';
  else if (id === 'restart') { G.score = G.levelScoreStart; startLevel(G.levelIndex); }
  else if (id === 'sound') setMuted(!isMuted());
  else if (id === 'title') { G.mode = 'title'; G.scene = buildLevel(0, seedBase); G.levelIndex = 0; }
  else if (id === 'next') startLevel(G.levelIndex + 1);
  else if (id === 'again') { G.stars = LEVELS.map(() => 0); startLevel(0, false); }
}

canvas.addEventListener('pointermove', (ev) => { G.hover = toLogical(ev); });
canvas.addEventListener('pointerdown', (ev) => {
  const p = toLogical(ev);
  const btn = G.buttons.find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (btn) { pressButton(btn.id); return; }
  const hit = panelAt(p);
  if (hit && G.mode === 'playing') {
    G.cursor = { panel: hit.panel, x: hit.sx, y: hit.sy, visible: false };
    mark(hit.panel, hit.sx, hit.sy);
  }
});

window.addEventListener('keydown', (ev) => {
  const k = ev.key;
  if (G.mode === 'title') {
    if (k === 'Enter' || k === ' ') { pressButton('play'); ev.preventDefault(); }
    else if (/^[1-7]$/.test(k)) {
      const i = Number(k) - 1;
      if (i < G.unlocked) pressButton(`level-${i}`);
    }
    return;
  }
  if (k === 'h' || k === 'H') useHint();
  else if (k === 'p' || k === 'P' || k === 'Escape') {
    if (G.mode === 'playing') G.mode = 'paused';
    else if (G.mode === 'paused') G.mode = 'playing';
  } else if (k === 'm' || k === 'M') setMuted(!isMuted());
  else if (k === 'r' || k === 'R') pressButton('restart');
  else if (k === 'Enter' || k === ' ') {
    if (G.mode === 'complete') pressButton('next');
    else if (G.mode === 'win') pressButton('again');
    else if (G.mode === 'paused') G.mode = 'playing';
    else if (G.cursor.visible) mark(G.cursor.panel, G.cursor.x, G.cursor.y);
    ev.preventDefault();
  } else if (k === 'Tab') {
    G.cursor.panel = 1 - G.cursor.panel;
    G.cursor.visible = true;
    ev.preventDefault();
  } else if (k.startsWith('Arrow') || 'wasdWASD'.includes(k)) {
    const step = ev.shiftKey ? 42 : 16;
    G.cursor.visible = true;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') G.cursor.x -= step;
    if (k === 'ArrowRight' || k === 'd' || k === 'D') G.cursor.x += step;
    if (k === 'ArrowUp' || k === 'w' || k === 'W') G.cursor.y -= step;
    if (k === 'ArrowDown' || k === 's' || k === 'S') G.cursor.y += step;
    G.cursor.x = Math.min(SCENE_W - 8, Math.max(8, G.cursor.x));
    G.cursor.y = Math.min(SCENE_H - 8, Math.max(8, G.cursor.y));
    ev.preventDefault();
  }
});

// ------------------------------------------------------- screenshot states
function setupShot() {
  if (shot === 'start') {
    G.mode = 'title';
    G.scene = buildLevel(0, seedBase);
    G.unlocked = LEVELS.length;
    G.stars = [3, 2, 0, 0, 0, 0, 0];
  } else if (shot === 'play') {
    startLevel(1, false);
    G.scene.diffs.slice(0, 3).forEach((d) => { d.found = true; });
    G.score = 375; G.streak = 3; G.bestStreak = 3; G.elapsed = 47; G.hintsLeft = 2;
    G.message = `${remaining()} differences still hiding.`;
  } else if (shot === 'late') {
    startLevel(5, false);
    G.scene.diffs.slice(0, 6).forEach((d) => { d.found = true; });
    G.score = 2140; G.streak = 4; G.bestStreak = 6; G.elapsed = 96; G.hintsLeft = 1;
    const hidden = G.scene.diffs.find((d) => !d.found);
    G.hint = { x: hidden.x, y: hidden.y, until: Number.MAX_SAFE_INTEGER };
    G.message = `Hint used — a dashed ring marks one hiding spot. ${remaining()} still hiding.`;
    G.stars = [3, 3, 2, 3, 2, 0, 0];
    G.unlocked = 7;
  } else if (shot === 'win') {
    startLevel(6, false);
    G.scene.diffs.forEach((d) => { d.found = true; });
    G.stars = [3, 3, 2, 3, 2, 3, 3];
    G.unlocked = 7;
    G.score = 4310; G.bestStreak = 9; G.totalElapsed = 754; G.elapsed = 118;
    G.mode = 'win';
    G.message = 'Every difference found on every postcard!';
  }
}

G.scene = buildLevel(0, seedBase);
if (shot) setupShot();

let last = 0;
function frame(t) {
  const dt = Math.min(0.1, (t - last) / 1000 || 0);
  last = t;
  G.now = t;
  if (!shot && G.mode === 'playing') G.elapsed += dt;
  if (shot) G.now = 1200; // frozen clock: identical screenshot every run
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
