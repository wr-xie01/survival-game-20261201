// Crafting: recipes, the backpack panel, and placing structures on the ground.
import { RECIPES, dist } from './config.js';
import { isWater, addStructure } from './world.js';

export function canCraft(inv, recipe) {
  return Object.entries(recipe.cost).every(([k, v]) => (inv[k] ?? 0) >= v);
}

export function payCost(inv, recipe) {
  for (const [k, v] of Object.entries(recipe.cost)) inv[k] -= v;
}

export function recipeById(id) {
  return RECIPES.find((r) => r.id === id);
}

// Is this ground a legal place for a structure?
export function placementOk(game, type, x, y) {
  if (isWater(game.world, x, y)) return 'Too close to the water';
  if (dist(x, y, game.player.x, game.player.y) > 280) return 'Too far — build closer to yourself';
  if (dist(x, y, game.player.x, game.player.y) < 55) return 'Too close to yourself';
  for (const t of game.world.trees) if (dist(x, y, t.x, t.y) < 55) return 'Blocked by a tree';
  for (const r of game.world.rocks) if (dist(x, y, r.x, r.y) < 55) return 'Blocked by a rock';
  for (const s of game.world.structures) if (dist(x, y, s.x, s.y) < 70) return 'Too close to another build';
  return null;
}

export function placeStructure(game, type, x, y) {
  const recipe = recipeById(type);
  if (!recipe) return;
  const problem = placementOk(game, type, x, y);
  if (problem) { game.toast(problem); return; }
  if (!canCraft(game.player.inv, recipe)) { game.toast('Not enough materials'); return; }
  payCost(game.player.inv, recipe);
  addStructure(game.world, type, x, y);
  game.audio.craft();
  game.floatText(x, y - 30, `${recipe.name} built!`, '#9be15d');
  game.toast(`${recipe.name} built — ${recipe.blurb}`);
}

// The torch is carried, not placed: craft it straight into the backpack.
export function craftTorch(game) {
  const recipe = recipeById('torch');
  if (!canCraft(game.player.inv, recipe)) { game.toast('Need 2 Wood for a torch'); return; }
  payCost(game.player.inv, recipe);
  game.player.inv.torch += 1;
  game.player.torchLit = true;
  game.audio.craft();
  game.toast('Torch crafted — press 6 to hold it or put it out');
}
