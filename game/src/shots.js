// Deterministic screenshot scenes: ?shot=day|night|craft|camp&seed=N.
// Each scene stages the world, the player and the threat, then freezes the
// simulation so the frame the screenshot takes is the same every run.
import { addStructure } from './world.js';
import { spawnNightWolves } from './wolves.js';
import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, clamp } from './config.js';

export const SHOTS = [
  { name: '1-cover.jpg', query: '?shot=day&seed=7' },
  { name: '2-night.jpg', query: '?shot=night&seed=7' },
  { name: '3-craft.jpg', query: '?shot=craft&seed=7' },
  { name: '4-camp.jpg', query: '?shot=camp&seed=11' },
];

export function applyShot(game, query) {
  const params = new URLSearchParams(query);
  const shot = params.get('shot');
  if (!shot) return false;
  const seed = Number(params.get('seed') || 7);
  game.seed = seed;
  game.frozen = true;
  game.started = true; // skip the start screen
  document.getElementById('start-screen').classList.add('hidden');
  const p = game.player;
  const cx = 1200;
  const cy = 900;

  // A camp is already built in every scene: gathering and building are the point.
  function baseCamp() {
    addStructure(game.world, 'campfire', cx, cy);
    addStructure(game.world, 'shelter', cx - 120, cy + 60);
    addStructure(game.world, 'spikes', cx + 130, cy - 40);
    addStructure(game.world, 'spikes', cx + 130, cy + 70);
  }

  if (shot === 'day') {
    game.dayFrac = 0.28; // late morning
    game.day = 1;
    p.x = cx - 60; p.y = cy + 90; p.dir = 1;
    p.inv = { wood: 6, stone: 4, berry: 3, cooked: 1, torch: 0 };
    p.hp = 92; p.hunger = 78;
    baseCamp();
    // A tree right beside the player, mid-chop, so the scene reads "gathering".
    const tree = game.world.trees.find((t) => t.x > cx - 260 && t.x < cx && t.y > cy - 60 && t.y < cy + 200);
    if (tree) { p.x = tree.x - 60; p.y = tree.y + 10; tree.hp = 2; p.gather = { kind: 'tree', node: tree, t: 0.3 }; game.gatherTarget = { kind: 'tree', node: tree, d: 60 }; }
    game.toast('Day 1 — gather wood and stone before dark');
  } else if (shot === 'night') {
    game.dayFrac = 0.78; // deep night
    game.day = 1;
    p.x = cx + 40; p.y = cy + 30; p.dir = -1;
    p.inv = { wood: 4, stone: 2, berry: 1, cooked: 2, torch: 1 };
    p.torchLit = true;
    p.hp = 64; p.hunger = 41;
    baseCamp();
    spawnNightWolves(game, 3);
    // Park the wolves at the firelight's edge, eyes glowing, facing the camp.
    game.wolves.forEach((w, i) => {
      const a = -0.6 + i * 0.7;
      w.x = cx + Math.cos(a) * 250;
      w.y = cy + Math.sin(a) * 250;
      w.face = cx > w.x ? 1 : -1;
    });
    game.toast('Night 1 — the ember wolves are circling the fire');
  } else if (shot === 'craft') {
    game.dayFrac = 0.58; // dusk
    game.day = 2;
    p.x = cx - 40; p.y = cy + 110; p.dir = 1;
    p.inv = { wood: 11, stone: 7, berry: 5, cooked: 2, torch: 1 };
    p.hp = 88; p.hunger = 66;
    baseCamp();
    addStructure(game.world, 'campfire', cx + 220, cy + 120);
    game.craftOpen = true;
    game.toast('Dusk — craft before the wolves come');
  } else if (shot === 'camp') {
    game.dayFrac = 0.12; // early morning
    game.day = 3;
    p.x = cx - 90; p.y = cy + 130; p.dir = 1;
    p.inv = { wood: 9, stone: 5, berry: 4, cooked: 3, torch: 1 };
    p.hp = 100; p.hunger = 84;
    baseCamp();
    addStructure(game.world, 'campfire', cx + 200, cy - 90);
    addStructure(game.world, 'spikes', cx - 150, cy - 90);
    addStructure(game.world, 'spikes', cx + 40, cy + 170);
    // One wolf fleeing at the treeline as the sun comes up.
    spawnNightWolves(game, 1);
    const w = game.wolves[0];
    if (w) { w.x = cx + 420; w.y = cy - 260; w.alpha = 0.5; w.state = 'flee'; w.face = 1; }
    game.toast('Day 3 — the camp held through the night');
  } else {
    return false;
  }
  game.updateDayNight();
  game.updateHud();
  // Frozen scenes never run update(), so centre the camera here.
  game.cam.x = clamp(p.x - VIEW_W / 2, 0, WORLD_W - VIEW_W);
  game.cam.y = clamp(p.y - VIEW_H / 2, 0, WORLD_H - VIEW_H);
  return true;
}
