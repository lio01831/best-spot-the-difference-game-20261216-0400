// Procedural picture-postcard art. Every object and backdrop is drawn with
// plain canvas paths — no images, no fonts, no network. Scene space is
// 560 x 500; the caller clips and scales it into a panel.

export const SCENE_W = 560;
export const SCENE_H = 500;

function rr(ctx, x, y, w, h, r) {
  const q = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + q, y);
  ctx.arcTo(x + w, y, x + w, y + h, q);
  ctx.arcTo(x + w, y + h, x, y + h, q);
  ctx.arcTo(x, y + h, x, y, q);
  ctx.arcTo(x, y, x + w, y, q);
  ctx.closePath();
}
function circ(ctx, x, y, r, fill) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
}
function ell(ctx, x, y, rx, ry, fill, rot = 0) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
}
function poly(ctx, pts, fill) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
}
function line(ctx, x1, y1, x2, y2, stroke, w) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
  ctx.strokeStyle = stroke; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.stroke();
}
function shadow(ctx, w = 26) { ell(ctx, 0, 24, w, 6, 'rgba(30,25,50,0.18)'); }
const INK = 'rgba(38,32,58,0.85)';

// ---------------------------------------------------------------- backdrops
export function drawBackground(ctx, level) {
  const p = level.palette;
  const g = ctx.createLinearGradient(0, 0, 0, SCENE_H);
  g.addColorStop(0, p.sky[0]); g.addColorStop(0.62, p.sky[1]); g.addColorStop(1, p.ground);
  ctx.fillStyle = g; ctx.fillRect(0, 0, SCENE_W, SCENE_H);

  if (level.night) {
    // deterministic starfield
    for (let i = 0; i < 90; i++) {
      const x = (i * 173 + 41) % SCENE_W, y = (i * 97 + 13) % 300;
      circ(ctx, x, y, i % 7 === 0 ? 2.2 : 1.2, `rgba(255,248,220,${0.35 + (i % 5) * 0.13})`);
    }
    circ(ctx, 486, 66, 30, '#f7ecd2'); circ(ctx, 474, 58, 26, p.sky[0]);
  } else if (level.type !== 'reef') {
    circ(ctx, 482, 70, 34, 'rgba(255,214,120,0.45)');
    circ(ctx, 482, 70, 24, '#ffd873');
    for (const [x, y, s] of [[90, 62, 1], [240, 44, 0.7], [370, 88, 0.85]]) {
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      ell(ctx, x, y, 34 * s, 13 * s); ell(ctx, x + 24 * s, y + 3 * s, 26 * s, 11 * s);
      ell(ctx, x - 26 * s, y + 4 * s, 24 * s, 10 * s);
    }
  }

  // distant silhouette band, shaped per scene type
  ctx.fillStyle = p.far;
  if (level.type === 'harbour' || level.type === 'oasis') {
    ctx.beginPath(); ctx.moveTo(0, 300);
    for (let x = 0; x <= SCENE_W; x += 40) ctx.lineTo(x, 268 + Math.sin(x * 0.021 + 2) * 26);
    ctx.lineTo(SCENE_W, 330); ctx.lineTo(0, 330); ctx.closePath(); ctx.fill();
  } else if (level.type === 'market' || level.type === 'snow') {
    for (let i = 0; i < 8; i++) {
      const x = i * 74 - 10, h = 74 + ((i * 53) % 58);
      ctx.fillRect(x, 330 - h, 66, h);
      poly(ctx, [[x - 4, 330 - h], [x + 33, 330 - h - 26], [x + 70, 330 - h]], p.far);
      ctx.fillStyle = level.night ? 'rgba(255,205,110,0.85)' : 'rgba(255,255,255,0.5)';
      for (let wy = 0; wy < 3; wy++) for (let wx = 0; wx < 3; wx++)
        if ((i + wx + wy) % 2 === 0) ctx.fillRect(x + 10 + wx * 18, 330 - h + 14 + wy * 22, 9, 12);
      ctx.fillStyle = p.far;
    }
  } else if (level.type === 'observatory' || level.type === 'glasshouse') {
    ctx.beginPath(); ctx.moveTo(0, 340);
    for (let x = 0; x <= SCENE_W; x += 35) ctx.lineTo(x, 292 + Math.cos(x * 0.017) * 34);
    ctx.lineTo(SCENE_W, 360); ctx.lineTo(0, 360); ctx.closePath(); ctx.fill();
  } else if (level.type === 'reef') {
    for (let i = 0; i < 46; i++) {
      const x = (i * 131 + 23) % SCENE_W, y = (i * 71 + 30) % 430;
      circ(ctx, x, y, 2 + (i % 4), 'rgba(210,245,255,0.35)');
      circ(ctx, x - 1, y - 1, 1, 'rgba(255,255,255,0.7)');
    }
    ctx.fillStyle = 'rgba(190,240,255,0.16)';
    for (let i = 0; i < 5; i++) poly(ctx, [[60 + i * 110, 0], [96 + i * 110, 0], [150 + i * 110, 500], [70 + i * 110, 500]]);
  }

  // ground / water / sand band with a soft horizon
  ctx.fillStyle = p.ground;
  ctx.beginPath(); ctx.moveTo(0, 356);
  for (let x = 0; x <= SCENE_W; x += 35) ctx.lineTo(x, 348 + Math.sin(x * 0.013 + 1) * 9);
  ctx.lineTo(SCENE_W, SCENE_H); ctx.lineTo(0, SCENE_H); ctx.closePath(); ctx.fill();

  if (level.type === 'harbour' || level.type === 'reef') {
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      const x = (i * 97 + 30) % 520, y = 378 + ((i * 37) % 104);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 13, y - 5, x + 26, y); ctx.stroke();
    }
  } else {
    for (let i = 0; i < 60; i++) {
      const x = (i * 89 + 17) % SCENE_W, y = 372 + ((i * 43) % 118);
      ell(ctx, x, y, 7, 2.4, 'rgba(255,255,255,0.16)');
    }
  }
  if (level.type === 'glasshouse') {
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(280, 360, 268, Math.PI, 0); ctx.stroke();
    for (const a of [0.25, 0.5, 0.75]) {
      ctx.beginPath();
      ctx.moveTo(280 + Math.cos(Math.PI * a) * -268, 360 - Math.sin(Math.PI * a) * 268);
      ctx.lineTo(280, 92); ctx.stroke();
    }
  }
  if (level.type === 'market') {
    // strings of festoon lights across the top
    for (const [y0, sag] of [[26, 34], [74, 28]]) {
      ctx.strokeStyle = 'rgba(20,16,40,0.55)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-6, y0); ctx.quadraticCurveTo(280, y0 + sag * 2, 566, y0); ctx.stroke();
      for (let i = 1; i < 15; i++) {
        const t = i / 15, x = -6 + 572 * t;
        const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * (y0 + sag * 2) + t * t * y0;
        circ(ctx, x, y + 6, 4.6, ['#ffd166', '#ff8fa3', '#8ecae6', '#b8f1cc'][i % 4]);
      }
    }
  }
}

// ------------------------------------------------------------------- objects
// Each kind is drawn around (0,0) in a roughly 56x56 box.
const DRAW = {
  boat(ctx, c, c2) {
    shadow(ctx, 30);
    poly(ctx, [[-30, 8], [30, 8], [20, 24], [-20, 24]], c);
    ctx.fillStyle = c2; ctx.fillRect(-30, 2, 60, 7);
    line(ctx, 0, 4, 0, -34, INK, 3.4);
    poly(ctx, [[3, -34], [3, 0], [26, 0]], '#fff7e6');
    poly(ctx, [[-3, -28], [-3, 0], [-20, 0]], c2);
    poly(ctx, [[0, -34], [14, -30], [0, -26]], c);
  },
  lighthouse(ctx, c, c2) {
    shadow(ctx, 20);
    poly(ctx, [[-13, 26], [-9, -22], [9, -22], [13, 26]], '#fdf6ec');
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.moveTo(-11.4, 8); ctx.lineTo(11.4, 8); ctx.lineTo(12.4, 20); ctx.lineTo(-12.4, 20); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-9.8, -12); ctx.lineTo(9.8, -12); ctx.lineTo(10.6, -1); ctx.lineTo(-10.6, -1); ctx.closePath(); ctx.fill();
    rr(ctx, -10, -34, 20, 13, 3); ctx.fillStyle = c2; ctx.fill();
    circ(ctx, 0, -27, 5, '#ffe9a3');
    poly(ctx, [[-13, -34], [0, -44], [13, -34]], INK);
    rr(ctx, -4, 14, 8, 12, 3); ctx.fillStyle = INK; ctx.fill();
  },
  lantern(ctx, c, c2) {
    line(ctx, 0, -30, 0, -18, INK, 2.6);
    ell(ctx, 0, 0, 17, 20, c);
    ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 1.8;
    for (const dx of [-10, -5, 0, 5, 10]) { ctx.beginPath(); ctx.ellipse(0, 0, Math.max(2, 17 - Math.abs(dx)), 20, 0, 0, Math.PI * 2); ctx.stroke(); }
    ctx.fillStyle = c2; ctx.fillRect(-8, -22, 16, 5); ctx.fillRect(-8, 17, 16, 5);
    line(ctx, 0, 22, 0, 30, c2, 3);
    circ(ctx, 0, 0, 6, 'rgba(255,240,190,0.85)');
  },
  stall(ctx, c, c2) {
    shadow(ctx, 32);
    ctx.fillStyle = '#8a5a3b'; ctx.fillRect(-26, 2, 52, 24);
    ctx.fillStyle = c2; ctx.fillRect(-26, 2, 52, 6);
    for (let i = 0; i < 5; i++) circ(ctx, -18 + i * 9, -2, 4.6, [c, c2, '#ffd166'][i % 3]);
    line(ctx, -26, 2, -26, -20, INK, 3); line(ctx, 26, 2, 26, -20, INK, 3);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#fff7e6' : c;
      ctx.beginPath(); ctx.moveTo(-32 + i * 10.7, -20); ctx.lineTo(-21.3 + i * 10.7, -20);
      ctx.lineTo(-24 + i * 10.7, -32); ctx.lineTo(-29 + i * 10.7, -32); ctx.closePath(); ctx.fill();
    }
  },
  umbrella(ctx, c, c2) {
    shadow(ctx, 26);
    line(ctx, 0, -6, 0, 26, INK, 3.4);
    ctx.beginPath(); ctx.arc(0, -4, 30, Math.PI, 0); ctx.closePath(); ctx.fillStyle = c; ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, -34); ctx.quadraticCurveTo(14, -16, 15, -4); ctx.lineTo(-15, -4);
    ctx.quadraticCurveTo(-14, -16, 0, -34); ctx.fillStyle = c2; ctx.fill();
    circ(ctx, 0, -36, 3.4, c2);
  },
  tree(ctx, c, c2) {
    shadow(ctx, 24);
    ctx.fillStyle = '#7a4a2d'; ctx.fillRect(-4, 4, 8, 22);
    circ(ctx, 0, -16, 21, c); circ(ctx, -16, -4, 15, c); circ(ctx, 16, -4, 15, c);
    circ(ctx, -8, -22, 3.4, c2); circ(ctx, 10, -12, 3.4, c2); circ(ctx, 2, -2, 3.4, c2);
  },
  pine(ctx, c, c2) {
    shadow(ctx, 22);
    ctx.fillStyle = '#6b4226'; ctx.fillRect(-3.5, 14, 7, 12);
    poly(ctx, [[0, -38], [17, -8], [-17, -8]], c);
    poly(ctx, [[0, -24], [21, 6], [-21, 6]], c);
    poly(ctx, [[0, -10], [25, 20], [-25, 20]], c);
    circ(ctx, -9, 8, 3, c2); circ(ctx, 8, -2, 3, c2); circ(ctx, 0, -38, 3.6, c2);
  },
  house(ctx, c, c2) {
    shadow(ctx, 30);
    rr(ctx, -24, -4, 48, 30, 3); ctx.fillStyle = '#fdf3e0'; ctx.fill();
    poly(ctx, [[-29, -4], [0, -28], [29, -4]], c);
    rr(ctx, -6, 8, 12, 18, 5); ctx.fillStyle = c2; ctx.fill();
    ctx.fillStyle = '#ffe9a3'; ctx.fillRect(-19, 4, 9, 9); ctx.fillRect(11, 4, 9, 9);
    ctx.fillStyle = '#9a6a4a'; ctx.fillRect(13, -26, 8, 14);
  },
  dome(ctx, c, c2) {
    shadow(ctx, 30);
    ctx.fillStyle = '#e9e4f5'; ctx.fillRect(-26, 2, 52, 24);
    ctx.beginPath(); ctx.arc(0, 2, 26, Math.PI, 0); ctx.closePath(); ctx.fillStyle = c; ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(0, 2, 26, Math.PI, 0); ctx.clip();
    ctx.fillStyle = c2; ctx.fillRect(4, -26, 9, 28); ctx.restore();
    rr(ctx, -5, 12, 10, 14, 4); ctx.fillStyle = INK; ctx.fill();
    circ(ctx, 0, -28, 3.4, c2);
  },
  telescope(ctx, c, c2) {
    shadow(ctx, 24);
    line(ctx, -4, 6, -16, 26, INK, 3.4); line(ctx, 4, 6, 16, 26, INK, 3.4); line(ctx, 0, 8, 0, 26, INK, 3.4);
    ctx.save(); ctx.translate(0, -6); ctx.rotate(-0.62);
    rr(ctx, -30, -7, 52, 14, 6); ctx.fillStyle = c; ctx.fill();
    rr(ctx, 14, -9, 10, 18, 4); ctx.fillStyle = c2; ctx.fill();
    rr(ctx, -34, -4, 8, 8, 3); ctx.fillStyle = INK; ctx.fill();
    ctx.restore();
    circ(ctx, 24, -26, 3, '#ffe9a3');
  },
  cactus(ctx, c, c2) {
    shadow(ctx, 20);
    rr(ctx, -8, -30, 16, 56, 8); ctx.fillStyle = c; ctx.fill();
    rr(ctx, -22, -14, 9, 24, 4.5); ctx.fillStyle = c; ctx.fill();
    rr(ctx, 13, -20, 9, 28, 4.5); ctx.fillStyle = c; ctx.fill();
    ctx.fillRect(-16, 2, 10, 8); ctx.fillRect(6, 0, 10, 8);
    circ(ctx, 0, -32, 5.5, c2); circ(ctx, -3, -14, 2, 'rgba(255,255,255,0.7)'); circ(ctx, 3, 4, 2, 'rgba(255,255,255,0.7)');
  },
  palm(ctx, c, c2) {
    shadow(ctx, 24);
    ctx.strokeStyle = '#8a5a3b'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 26); ctx.quadraticCurveTo(4, 0, 10, -18); ctx.stroke();
    ctx.strokeStyle = c; ctx.lineWidth = 5;
    for (const a of [-2.7, -2.1, -1.5, -0.9, -0.35]) {
      ctx.beginPath(); ctx.moveTo(10, -18);
      ctx.quadraticCurveTo(10 + Math.cos(a) * 20, -18 + Math.sin(a) * 20 - 6, 10 + Math.cos(a) * 32, -18 + Math.sin(a) * 32 + 8);
      ctx.stroke();
    }
    circ(ctx, 6, -14, 4.4, c2); circ(ctx, 14, -13, 4.4, c2);
  },
  fish(ctx, c, c2) {
    poly(ctx, [[14, 0], [30, -13], [30, 13]], c2);
    ell(ctx, -2, 0, 22, 13, c);
    ctx.beginPath(); ctx.arc(-6, 0, 11, -1.1, 1.1); ctx.strokeStyle = c2; ctx.lineWidth = 4; ctx.stroke();
    circ(ctx, -13, -3, 3.2, '#fff'); circ(ctx, -13, -3, 1.7, INK);
    poly(ctx, [[-2, -11], [6, -20], [10, -10]], c2);
  },
  coral(ctx, c, c2) {
    shadow(ctx, 24);
    ctx.strokeStyle = c; ctx.lineWidth = 7; ctx.lineCap = 'round';
    for (const [x, y] of [[0, -30], [-16, -18], [16, -22], [-8, -34], [10, -36]]) {
      ctx.beginPath(); ctx.moveTo(0, 24); ctx.quadraticCurveTo(x * 0.4, 0, x, y); ctx.stroke();
      circ(ctx, x, y, 4.6, c2);
    }
    ell(ctx, 0, 24, 20, 6, c2);
  },
  shell(ctx, c, c2) {
    shadow(ctx, 20);
    ctx.beginPath(); ctx.moveTo(0, 20);
    ctx.bezierCurveTo(-26, 8, -24, -20, 0, -22);
    ctx.bezierCurveTo(24, -20, 26, 8, 0, 20); ctx.fillStyle = c; ctx.fill();
    ctx.strokeStyle = c2; ctx.lineWidth = 2.6;
    for (const dx of [-16, -8, 0, 8, 16]) { ctx.beginPath(); ctx.moveTo(0, 18); ctx.quadraticCurveTo(dx, 0, dx * 1.15, -16); ctx.stroke(); }
    ell(ctx, 0, 20, 10, 4.6, c2);
  },
  balloon(ctx, c, c2) {
    ell(ctx, 0, -12, 18, 22, c);
    ell(ctx, -6, -20, 6, 10, 'rgba(255,255,255,0.4)', -0.3);
    poly(ctx, [[-4, 9], [4, 9], [0, 15]], c2);
    ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(0, 15); ctx.quadraticCurveTo(7, 24, 0, 34); ctx.stroke();
  },
  kite(ctx, c, c2) {
    poly(ctx, [[0, -30], [20, -6], [0, 22], [-20, -6]], c);
    poly(ctx, [[0, -30], [20, -6], [0, -6]], c2);
    poly(ctx, [[0, -6], [-20, -6], [0, 22]], 'rgba(255,255,255,0.55)');
    ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(0, 22); ctx.quadraticCurveTo(12, 32, 4, 42); ctx.stroke();
    poly(ctx, [[4, 34], [13, 37], [5, 41]], c2);
  },
  lamp(ctx, c, c2) {
    shadow(ctx, 16);
    line(ctx, 0, 26, 0, -16, INK, 4);
    circ(ctx, 0, -22, 11, 'rgba(255,220,140,0.4)');
    circ(ctx, 0, -22, 7.5, c);
    poly(ctx, [[-10, -28], [0, -36], [10, -28]], c2);
    ctx.fillStyle = INK; ctx.fillRect(-8, 24, 16, 4);
  },
  cat(ctx, c, c2) {
    shadow(ctx, 22);
    ell(ctx, 0, 12, 17, 13, c);
    circ(ctx, -13, -4, 11, c);
    poly(ctx, [[-22, -10], [-20, -20], [-13, -13]], c);
    poly(ctx, [[-11, -13], [-5, -21], [-3, -10]], c);
    circ(ctx, -16, -5, 1.8, INK); circ(ctx, -9, -5, 1.8, INK);
    ctx.strokeStyle = c; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(15, 16); ctx.quadraticCurveTo(28, 8, 24, -8); ctx.stroke();
    ell(ctx, -2, 14, 8, 8, c2);
  },
  bird(ctx, c, c2) {
    ell(ctx, 0, 2, 17, 11, c, -0.25);
    circ(ctx, 14, -7, 8, c);
    poly(ctx, [[21, -8], [30, -5], [21, -2]], '#ffb703');
    circ(ctx, 16, -9, 1.8, INK);
    ell(ctx, -3, 0, 10, 6, c2, -0.5);
    poly(ctx, [[-15, 0], [-28, -6], [-26, 6]], c2);
  },
  flower(ctx, c, c2) {
    line(ctx, 0, 26, 0, 2, '#3d8b5f', 3.6);
    ell(ctx, -8, 16, 8, 4, '#3d8b5f', -0.6); ell(ctx, 8, 20, 8, 4, '#3d8b5f', 0.6);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ell(ctx, Math.cos(a) * 11, -10 + Math.sin(a) * 11, 8, 8, c);
    }
    circ(ctx, 0, -10, 7, c2);
  },
  mushroom(ctx, c, c2) {
    shadow(ctx, 20);
    rr(ctx, -8, 0, 16, 24, 6); ctx.fillStyle = '#fdf3e0'; ctx.fill();
    ctx.beginPath(); ctx.arc(0, 2, 24, Math.PI, 0); ctx.closePath(); ctx.fillStyle = c; ctx.fill();
    circ(ctx, -11, -9, 4.4, c2); circ(ctx, 7, -15, 5.4, c2); circ(ctx, 14, -5, 3.4, c2);
  },
  snowman(ctx, c, c2) {
    shadow(ctx, 22);
    circ(ctx, 0, 14, 16, '#ffffff'); circ(ctx, 0, -10, 11.5, '#ffffff');
    circ(ctx, -4, -13, 1.7, INK); circ(ctx, 4, -13, 1.7, INK);
    poly(ctx, [[0, -10], [13, -7], [0, -5]], '#fb8500');
    ctx.fillStyle = c; ctx.fillRect(-12, -24, 24, 4.6); ctx.fillRect(-8, -36, 16, 13);
    rr(ctx, -10, -2, 20, 6, 3); ctx.fillStyle = c2; ctx.fill();
    circ(ctx, 0, 10, 2, INK); circ(ctx, 0, 18, 2, INK);
  },
  sign(ctx, c, c2) {
    shadow(ctx, 16);
    ctx.fillStyle = '#8a5a3b'; ctx.fillRect(-3, -6, 6, 32);
    rr(ctx, -24, -28, 48, 24, 5); ctx.fillStyle = c; ctx.fill();
    ctx.strokeStyle = c2; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(-15, -16); ctx.lineTo(9, -16); ctx.stroke();
    poly(ctx, [[8, -21], [17, -16], [8, -11]], c2);
    circ(ctx, -17, -16, 3.4, c2);
  },
  barrel(ctx, c, c2) {
    shadow(ctx, 20);
    rr(ctx, -17, -22, 34, 46, 9); ctx.fillStyle = c; ctx.fill();
    ctx.fillStyle = c2; ctx.fillRect(-17, -12, 34, 5); ctx.fillRect(-17, 8, 34, 5);
    ell(ctx, 0, -22, 17, 5, c2);
  },
  rocket(ctx, c, c2) {
    ctx.save(); ctx.rotate(0.5);
    ell(ctx, 0, -4, 13, 26, '#f4f1fa');
    poly(ctx, [[-13, 8], [-24, 26], [-10, 24]], c);
    poly(ctx, [[13, 8], [24, 26], [10, 24]], c);
    poly(ctx, [[-9, -24], [0, -38], [9, -24]], c);
    circ(ctx, 0, -8, 6.5, c2); circ(ctx, 0, -8, 4, '#bde0fe');
    poly(ctx, [[-6, 24], [0, 40], [6, 24]], '#ffb703');
    ctx.restore();
  },
  planet(ctx, c, c2) {
    circ(ctx, 0, 0, 17, c);
    circ(ctx, -6, -5, 4.4, 'rgba(255,255,255,0.4)'); circ(ctx, 7, 7, 3.4, 'rgba(0,0,0,0.15)');
    ctx.save(); ctx.rotate(-0.32);
    ctx.beginPath(); ctx.ellipse(0, 0, 30, 8.5, 0, 0, Math.PI * 2);
    ctx.strokeStyle = c2; ctx.lineWidth = 5; ctx.stroke();
    ctx.restore();
  },
  buoy(ctx, c, c2) {
    shadow(ctx, 20);
    poly(ctx, [[-16, 18], [16, 18], [9, -14], [-9, -14]], c);
    ctx.fillStyle = '#fff7e6'; ctx.fillRect(-12.6, -2, 25.2, 8);
    circ(ctx, 0, -20, 5.5, c2);
    line(ctx, 0, -14, 0, -15, INK, 3);
  },
  crab(ctx, c, c2) {
    shadow(ctx, 24);
    ell(ctx, 0, 6, 19, 12, c);
    circ(ctx, -24, -8, 9, c); circ(ctx, 24, -8, 9, c);
    poly(ctx, [[-30, -14], [-20, -10], [-29, -4]], c2);
    poly(ctx, [[30, -14], [20, -10], [29, -4]], c2);
    line(ctx, -6, -4, -8, -14, INK, 2.6); line(ctx, 6, -4, 8, -14, INK, 2.6);
    circ(ctx, -8, -15, 3.4, '#fff'); circ(ctx, 8, -15, 3.4, '#fff');
    circ(ctx, -8, -15, 1.7, INK); circ(ctx, 8, -15, 1.7, INK);
    ctx.strokeStyle = c; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(s * 16, 10 + i * 4); ctx.lineTo(s * 28, 16 + i * 5); ctx.stroke();
    }
  },
  starfish(ctx, c, c2) {
    shadow(ctx, 20);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 11 : 25;
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.fillStyle = c; ctx.fill();
    circ(ctx, 0, 0, 3.4, c2); circ(ctx, 0, -13, 2.4, c2); circ(ctx, -11, 6, 2.4, c2); circ(ctx, 11, 6, 2.4, c2);
  },
  gift(ctx, c, c2) {
    shadow(ctx, 22);
    rr(ctx, -19, -6, 38, 30, 3); ctx.fillStyle = c; ctx.fill();
    ctx.fillStyle = c2; ctx.fillRect(-4, -6, 8, 30);
    rr(ctx, -22, -16, 44, 11, 3); ctx.fillStyle = c2; ctx.fill();
    ell(ctx, -8, -21, 8, 5, c, -0.6); ell(ctx, 8, -21, 8, 5, c, 0.6);
  },
  bench(ctx, c, c2) {
    shadow(ctx, 28);
    ctx.fillStyle = c;
    ctx.fillRect(-28, -16, 56, 6); ctx.fillRect(-28, -6, 56, 6); ctx.fillRect(-28, 6, 56, 7);
    ctx.fillStyle = c2; ctx.fillRect(-24, 13, 6, 13); ctx.fillRect(18, 13, 6, 13);
    circ(ctx, -14, -19, 4, c2); circ(ctx, 16, -19, 4, c2);
  },
  teapot(ctx, c, c2) {
    shadow(ctx, 24);
    ell(ctx, 0, 6, 22, 17, c);
    poly(ctx, [[18, -2], [32, -12], [24, 6]], c);
    ctx.strokeStyle = c; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(-22, 4, 9, Math.PI * 0.5, Math.PI * 1.6); ctx.stroke();
    ell(ctx, 0, -11, 12, 5, c2); circ(ctx, 0, -16, 4, c2);
    circ(ctx, -7, 4, 3.4, 'rgba(255,255,255,0.75)'); circ(ctx, 6, 10, 3.4, 'rgba(255,255,255,0.75)');
  },
  anchor(ctx, c, c2) {
    circ(ctx, 0, -24, 6, 'rgba(0,0,0,0)');
    ctx.strokeStyle = c; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, -24, 6, 0, Math.PI * 2); ctx.stroke();
    line(ctx, 0, -18, 0, 22, c, 5.4);
    line(ctx, -14, -10, 14, -10, c, 5);
    ctx.beginPath(); ctx.arc(0, 2, 21, Math.PI * 0.12, Math.PI * 0.88); ctx.stroke();
    poly(ctx, [[-21, 8], [-26, -4], [-13, 0]], c2);
    poly(ctx, [[21, 8], [26, -4], [13, 0]], c2);
  },
};

export const KINDS = Object.keys(DRAW);

export function drawObject(ctx, o) {
  const fn = DRAW[o.kind];
  if (!fn) return;
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.scale(o.s * (o.flip ? -1 : 1), o.s);
  fn(ctx, o.c, o.c2);
  ctx.restore();
}
