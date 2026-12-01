// The island: a seeded ellipse of grass ringed by water, with trees to chop,
// rocks to mine and berry bushes to pick. Structures the player builds live here too.
import { ISLE_RX, ISLE_RY, WORLD_W, WORLD_H, mulberry32, rand, dist } from './config.js';

const CX = WORLD_W / 2;
const CY = WORLD_H / 2;

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const world = {
    seed,
    trees: [],
    rocks: [],
    bushes: [],
    stumps: [],
    structures: [],
    // Pre-rendered terrain, painted once so the frame loop stays cheap.
    ground: null,
  };

  function inside(x, y, margin = 0) {
    const dx = (x - CX) / (ISLE_RX - margin);
    const dy = (y - CY) / (ISLE_RY - margin);
    return dx * dx + dy * dy < 1;
  }

  function scatter(count, minGap, avoidCenter, make) {
    const placed = [];
    let guard = 0;
    while (placed.length < count && guard < count * 40) {
      guard++;
      const x = rand(rng, 80, WORLD_W - 80);
      const y = rand(rng, 80, WORLD_H - 80);
      if (!inside(x, y, 60)) continue;
      if (dist(x, y, CX, CY) < avoidCenter) continue;
      if (placed.some((p) => dist(x, y, p.x, p.y) < minGap)) continue;
      const item = make(x, y);
      placed.push(item);
    }
    return placed;
  }

  world.trees = scatter(95, 95, 190, (x, y) => ({
    x, y, kind: rng() < 0.6 ? 'pine' : 'oak', hp: 3, sway: rng() * Math.PI * 2, r: 24,
  }));
  world.rocks = scatter(42, 110, 170, (x, y) => ({
    x, y, hp: 3, r: 26, shade: 0.85 + rng() * 0.3,
  }));
  world.bushes = scatter(26, 120, 150, (x, y) => ({
    x, y, berries: 2, regrow: 0, r: 22,
  }));
  return world;
}

export function isWater(world, x, y) {
  const dx = (x - WORLD_W / 2) / ISLE_RX;
  const dy = (y - WORLD_H / 2) / ISLE_RY;
  return dx * dx + dy * dy >= 1;
}

// Closest harvestable node inside range, or null.
export function nearestResource(world, x, y, range) {
  let best = null;
  let bestD = range;
  for (const t of world.trees) {
    const d = dist(x, y, t.x, t.y);
    if (d < bestD) { bestD = d; best = { kind: 'tree', node: t, d }; }
  }
  for (const r of world.rocks) {
    const d = dist(x, y, r.x, r.y);
    if (d < bestD) { bestD = d; best = { kind: 'rock', node: r, d }; }
  }
  for (const b of world.bushes) {
    if (b.berries <= 0) continue;
    const d = dist(x, y, b.x, b.y);
    if (d < bestD) { bestD = d; best = { kind: 'bush', node: b, d }; }
  }
  return best;
}

export function nearestStructure(world, x, y, type, range) {
  let best = null;
  let bestD = range;
  for (const s of world.structures) {
    if (type && s.type !== type) continue;
    const d = dist(x, y, s.x, s.y);
    if (d < bestD) { bestD = d; best = s; }
  }
  return best;
}

// True when a campfire's light covers this point.
export function inFirelight(world, x, y) {
  return world.structures.some((s) => s.type === 'campfire' && dist(x, y, s.x, s.y) < 235);
}

export function addStructure(world, type, x, y) {
  const s = { type, x, y, born: 0, flick: Math.random() * 10 };
  if (type === 'spikes') s.hp = 3;
  if (type === 'campfire') s.light = 235;
  world.structures.push(s);
  return s;
}
