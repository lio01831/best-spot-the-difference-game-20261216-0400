// Seven postcard scenes. Each is built from a seeded layout of procedural
// objects; the right-hand postcard then hides N mutations (removed,
// recoloured, resized, flipped, shifted, or quietly added).
import { mulberry32, shuffle } from './rng.js';
import { SCENE_W, SCENE_H } from './art.js';

export const LEVELS = [
  {
    name: 'Dawn Harbour', type: 'harbour', night: false, diffs: 7, par: 90,
    palette: { sky: ['#8ecae6', '#ffe5c2'], far: '#5e8ca8', ground: '#2a9d8f' },
    colors: ['#e63946', '#f4a261', '#2a9d8f', '#457b9d', '#ffb703', '#ef476f'],
    sky: ['bird', 'kite', 'balloon', 'bird'],
    mid: ['lighthouse', 'boat', 'house', 'lamp', 'sign', 'boat'],
    ground: ['buoy', 'barrel', 'anchor', 'cat', 'bench', 'barrel', 'buoy'],
  },
  {
    name: 'Lantern Night Market', type: 'market', night: true, diffs: 8, par: 105,
    palette: { sky: ['#1d1b4b', '#5b2a6e'], far: '#2c2154', ground: '#3d2c5e' },
    colors: ['#ffd166', '#ef476f', '#06d6a0', '#ff8fa3', '#8ecae6', '#f78c6b'],
    sky: ['lantern', 'lantern', 'balloon', 'lantern'],
    mid: ['stall', 'lamp', 'stall', 'sign', 'stall', 'lantern'],
    ground: ['cat', 'barrel', 'teapot', 'gift', 'bench', 'mushroom', 'cat'],
  },
  {
    name: 'Observatory Hill', type: 'observatory', night: true, diffs: 9, par: 120,
    palette: { sky: ['#101736', '#3a4a8a'], far: '#232c56', ground: '#2e3a5c' },
    colors: ['#ffd166', '#8ecae6', '#ef476f', '#b8f1cc', '#cdb4f6', '#f4a261'],
    sky: ['planet', 'rocket', 'balloon', 'planet'],
    mid: ['dome', 'telescope', 'pine', 'house', 'lamp', 'pine'],
    ground: ['cat', 'bench', 'mushroom', 'sign', 'flower', 'telescope', 'barrel'],
  },
  {
    name: 'Glasshouse Morning', type: 'glasshouse', night: false, diffs: 9, par: 120,
    palette: { sky: ['#b7e4c7', '#fef9c3'], far: '#74a57f', ground: '#40916c' },
    colors: ['#ef476f', '#ffd166', '#f78c6b', '#9d4edd', '#06d6a0', '#e63946'],
    sky: ['bird', 'balloon', 'kite', 'bird'],
    mid: ['tree', 'umbrella', 'tree', 'lamp', 'bench', 'tree'],
    ground: ['flower', 'mushroom', 'cat', 'teapot', 'flower', 'gift', 'flower'],
  },
  {
    name: 'Snowbound Village', type: 'snow', night: false, diffs: 10, par: 135,
    palette: { sky: ['#a8c6e8', '#fde8e0'], far: '#7d94b8', ground: '#eef4fb' },
    colors: ['#e63946', '#457b9d', '#2a9d8f', '#ffb703', '#ef476f', '#6a4c93'],
    sky: ['balloon', 'bird', 'kite', 'balloon'],
    mid: ['house', 'pine', 'house', 'lamp', 'pine', 'house'],
    ground: ['snowman', 'gift', 'cat', 'bench', 'sign', 'snowman', 'barrel'],
  },
  {
    name: 'Oasis at Dusk', type: 'oasis', night: false, diffs: 11, par: 150,
    palette: { sky: ['#f4845f', '#f7d08a'], far: '#c46a4a', ground: '#e9c46a' },
    colors: ['#2a9d8f', '#e63946', '#457b9d', '#ef476f', '#6a4c93', '#f4a261'],
    sky: ['bird', 'balloon', 'kite', 'bird'],
    mid: ['palm', 'house', 'palm', 'umbrella', 'sign', 'palm'],
    ground: ['cactus', 'cat', 'barrel', 'teapot', 'cactus', 'bench', 'flower'],
  },
  {
    name: 'Coral Reef Postcard', type: 'reef', night: false, diffs: 12, par: 165,
    palette: { sky: ['#0b6e99', '#38b6c9'], far: '#0a5a80', ground: '#f2d492' },
    colors: ['#ff8fa3', '#ffd166', '#ef476f', '#06d6a0', '#f78c6b', '#cdb4f6'],
    sky: ['fish', 'fish', 'bird', 'fish'],
    mid: ['fish', 'coral', 'fish', 'shell', 'fish', 'coral'],
    ground: ['crab', 'starfish', 'shell', 'coral', 'crab', 'starfish', 'shell'],
  },
];

const ROWS = [
  { zone: 'sky', y: 78, s: 0.72, xs: [70, 195, 330, 465] },
  { zone: 'mid', y: 196, s: 0.95, xs: [58, 152, 252, 352, 452, 528] },
  { zone: 'mid', y: 292, s: 1.02, xs: [92, 202, 312, 422, 512] },
  { zone: 'ground', y: 402, s: 1.05, xs: [62, 152, 242, 332, 422, 512] },
  { zone: 'ground', y: 462, s: 0.92, xs: [108, 218, 328, 438] },
];

function layout(level, rng) {
  const objects = [];
  let id = 0;
  for (const row of ROWS) {
    const kinds = shuffle(rng, level[row.zone]);
    row.xs.forEach((x, i) => {
      const ci = Math.floor(rng() * level.colors.length);
      let cj = Math.floor(rng() * level.colors.length);
      if (cj === ci) cj = (cj + 1) % level.colors.length;
      objects.push({
        id: id++,
        kind: kinds[i % kinds.length],
        x: x + (rng() - 0.5) * 26,
        y: row.y + (rng() - 0.5) * 22,
        s: row.s * (0.88 + rng() * 0.28),
        c: level.colors[ci],
        c2: level.colors[cj],
        flip: rng() < 0.3,
      });
    });
  }
  // draw order: back rows first so foreground overlaps naturally
  objects.sort((a, b) => a.y - b.y);
  return objects;
}

const MUTATIONS = ['remove', 'recolor', 'resize', 'flip', 'shift', 'recolor', 'resize', 'remove'];

export function buildLevel(index, seedBase = 20261216) {
  const level = LEVELS[index];
  const rng = mulberry32(seedBase + index * 7919);
  const left = layout(level, rng);

  // pick difference targets spread across the postcard
  const candidates = shuffle(rng, left.slice());
  const targets = [];
  for (const o of candidates) {
    if (targets.length >= level.diffs - 1) break; // last one is an "added" object
    if (targets.every((t) => Math.hypot(t.x - o.x, t.y - o.y) > 98)) targets.push(o);
  }
  for (const o of candidates) { // top up if spacing was too strict
    if (targets.length >= level.diffs - 1) break;
    if (!targets.includes(o)) targets.push(o);
  }

  const rightById = new Map(left.map((o) => [o.id, { ...o }]));
  const diffs = [];
  const muts = shuffle(rng, MUTATIONS);
  targets.forEach((o, i) => {
    const type = muts[i % muts.length];
    const r = rightById.get(o.id);
    const d = { id: o.id, type, x: o.x, y: o.y, altX: o.x, altY: o.y, radius: 40, found: false };
    if (type === 'remove') {
      rightById.delete(o.id);
    } else if (type === 'recolor') {
      const others = level.colors.filter((c) => c !== o.c && c !== o.c2);
      r.c = others[Math.floor(rng() * others.length)];
      r.c2 = o.c;
    } else if (type === 'resize') {
      r.s = o.s * (rng() < 0.5 ? 1.45 : 0.6);
    } else if (type === 'flip') {
      r.flip = !o.flip;
      if (['tree', 'pine', 'flower', 'mushroom', 'lamp', 'lantern', 'snowman', 'gift', 'barrel', 'umbrella', 'starfish', 'coral', 'shell', 'dome', 'lighthouse', 'buoy', 'anchor'].includes(o.kind)) {
        // symmetric kinds would not visibly flip: recolour instead
        d.type = 'recolor';
        const others = level.colors.filter((c) => c !== o.c);
        r.c = others[Math.floor(rng() * others.length)];
      }
    } else if (type === 'shift') {
      const dx = (rng() < 0.5 ? -1 : 1) * (30 + rng() * 14);
      const dy = (rng() - 0.5) * 30;
      r.x = Math.min(SCENE_W - 34, Math.max(34, o.x + dx));
      r.y = Math.min(SCENE_H - 30, Math.max(36, o.y + dy));
      d.x = r.x; d.y = r.y; // alt stays at the original spot: either click counts
    }
    diffs.push(d);
  });

  // one quietly-added object, only on the right postcard
  let added = null;
  for (let tries = 0; tries < 3000 && !added; tries++) {
    const x = 46 + rng() * (SCENE_W - 92);
    const y = 56 + rng() * (SCENE_H - 120);
    if (left.every((o) => Math.hypot(o.x - x, o.y - y) > 54) &&
        diffs.every((d) => Math.hypot(d.x - x, d.y - y) > 84)) {
      const pool = [...level.mid, ...level.ground];
      const ci = Math.floor(rng() * level.colors.length);
      added = {
        id: 10000 + index, kind: pool[Math.floor(rng() * pool.length)],
        x, y, s: 0.95, c: level.colors[ci],
        c2: level.colors[(ci + 2) % level.colors.length], flip: rng() < 0.5,
      };
    }
  }
  if (!added) {
    // no free spot for an added object: hide one more recolour instead, so
    // the postcard always carries exactly level.diffs differences
    const extra = candidates.find((o) => !targets.includes(o) && rightById.has(o.id));
    if (extra) {
      const r = rightById.get(extra.id);
      const others = level.colors.filter((c) => c !== extra.c && c !== extra.c2);
      r.c = others[0]; r.c2 = extra.c;
      diffs.push({ id: extra.id, type: 'recolor', x: extra.x, y: extra.y, altX: extra.x, altY: extra.y, radius: 40, found: false });
    }
  }
  const right = [...rightById.values()];
  if (added) {
    right.push(added);
    diffs.push({ id: added.id, type: 'added', x: added.x, y: added.y, altX: added.x, altY: added.y, radius: 40, found: false });
  }
  right.sort((a, b) => a.y - b.y);
  return { level, left, right, diffs };
}
