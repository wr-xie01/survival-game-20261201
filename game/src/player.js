// The survivor: movement, health and hunger, gathering, eating, the hatchet.
import {
  PLAYER_SPEED, PLAYER_SPRINT, GATHER_RANGE, CHOP_TIME, TREE_HITS, ROCK_HITS, BUSH_YIELD,
  HUNGER_DRAIN, HUNGER_SPRINT_MULT, BERRY_FOOD, COOKED_FOOD, STARVE_DPS,
  SHELTER_HEAL, FIRE_HEAL, HATCHET_RANGE, HATCHET_ARC, HATCHET_COOLDOWN, HATCHET_DAMAGE,
  clamp, dist,
} from './config.js';
import { isWater, nearestResource, nearestStructure, inFirelight } from './world.js';

export function createPlayer(x, y) {
  return {
    x, y, dir: 1, // facing: 1 right, -1 left
    hp: 100, hunger: 100,
    inv: { wood: 0, stone: 0, berry: 0, cooked: 0, torch: 0 },
    torchLit: false,
    gather: null, // { kind, node, t } while a chop is in progress
    swing: 0, // hatchet swing timer
    swingCd: 0,
    hurtFlash: 0,
    moving: false,
    gathered: 0, // lifetime resources, for the score line
  };
}

export function updatePlayer(game, dt) {
  const p = game.player;
  const input = game.input;
  if (game.over || game.paused) return;

  // --- movement (WASD / arrows, Shift to sprint) ---
  let mx = (input.down('KeyD') || input.down('ArrowRight') ? 1 : 0) - (input.down('KeyA') || input.down('ArrowLeft') ? 1 : 0);
  let my = (input.down('KeyS') || input.down('ArrowDown') ? 1 : 0) - (input.down('KeyW') || input.down('ArrowUp') ? 1 : 0);
  const sprint = input.down('ShiftLeft') || input.down('ShiftRight');
  if (mx !== 0 || my !== 0) {
    const len = Math.hypot(mx, my);
    mx /= len; my /= len;
    if (mx !== 0) p.dir = mx > 0 ? 1 : -1;
    const speed = PLAYER_SPEED * (sprint ? PLAYER_SPRINT : 1);
    moveWithCollision(game, mx * speed * dt, my * speed * dt);
    p.moving = true;
    if (sprint) p.hunger = Math.max(0, p.hunger - HUNGER_DRAIN * (HUNGER_SPRINT_MULT - 1) * dt);
  } else {
    p.moving = false;
  }

  // --- hunger, starving, resting ---
  p.hunger = Math.max(0, p.hunger - HUNGER_DRAIN * dt);
  if (p.hunger <= 0) p.hp -= STARVE_DPS * dt;
  if (nearestStructure(game.world, p.x, p.y, 'shelter', 130)) p.hp = Math.min(100, p.hp + SHELTER_HEAL * dt);
  if (game.isNight && inFirelight(game.world, p.x, p.y)) p.hp = Math.min(100, p.hp + FIRE_HEAL * dt);
  if (p.hurtFlash > 0) p.hurtFlash -= dt;
  if (p.hp <= 0) { p.hp = 0; game.gameOver(); return; }

  // --- eating (4 = berry, 5 = cooked berry) ---
  if (input.pressed('Digit4')) eat(game, 'berry', BERRY_FOOD);
  if (input.pressed('Digit5')) eat(game, 'cooked', COOKED_FOOD);

  // --- torch (6) ---
  if (input.pressed('Digit6') && p.inv.torch > 0) {
    p.torchLit = !p.torchLit;
    game.toast(p.torchLit ? 'Torch lit' : 'Torch put out');
  }

  // --- hatchet swing (Space or left click; clicks are for placing while building) ---
  if (p.swingCd > 0) p.swingCd -= dt;
  if (p.swing > 0) p.swing -= dt;
  if (!game.placing && p.swingCd <= 0 && (input.pressed('Space') || input.consumeClick())) {
    p.swing = 0.28;
    p.swingCd = HATCHET_COOLDOWN;
    game.audio.ensure();
    swingHit(game);
  }

  // --- gathering: hold E near a tree, rock or bush ---
  updateGather(game, dt);

  // --- cooking: F beside a campfire turns a berry into a cooked berry ---
  if (input.pressed('KeyF')) {
    const fire = nearestStructure(game.world, p.x, p.y, 'campfire', 120);
    if (fire && p.inv.berry > 0) {
      p.inv.berry--;
      p.inv.cooked++;
      game.audio.craft();
      game.toast('Cooked a berry over the fire (+38 hunger)');
      game.floatText(p.x, p.y - 30, 'Cooked!', '#ffb347');
    } else if (fire) {
      game.toast('No berries to cook — pick some from a bush');
    }
  }
}

function moveWithCollision(game, dx, dy) {
  const p = game.player;
  const nx = p.x + dx;
  const ny = p.y + dy;
  if (!isWater(game.world, nx, p.y) && !hitsNode(game, nx, p.y)) p.x = nx;
  if (!isWater(game.world, p.x, ny) && !hitsNode(game, p.x, ny)) p.y = ny;
  p.x = clamp(p.x, 50, 2350);
  p.y = clamp(p.y, 50, 1750);
}

function hitsNode(game, x, y) {
  for (const t of game.world.trees) if (dist(x, y, t.x, t.y) < t.r + 12) return true;
  for (const r of game.world.rocks) if (dist(x, y, r.x, r.y) < r.r + 12) return true;
  return false;
}

function eat(game, kind, amount) {
  const p = game.player;
  if (p.inv[kind] <= 0) { game.toast(kind === 'berry' ? 'No berries — pick some from a bush' : 'No cooked berries — cook some at a campfire'); return; }
  if (p.hunger >= 99) { game.toast('Already full'); return; }
  p.inv[kind]--;
  p.hunger = Math.min(100, p.hunger + amount);
  game.audio.eat();
  game.floatText(p.x, p.y - 30, `+${amount} hunger`, '#9be15d');
}

function updateGather(game, dt) {
  const p = game.player;
  const target = nearestResource(game.world, p.x, p.y, GATHER_RANGE);
  game.gatherTarget = target;
  if (!target || !game.input.down('KeyE')) {
    if (p.gather) p.gather = null;
    return;
  }
  if (!p.gather || p.gather.node !== target.node) p.gather = { kind: target.kind, node: target.node, t: 0 };
  p.gather.t += dt;
  if (p.gather.t >= CHOP_TIME) {
    p.gather.t = 0;
    finishHit(game, target);
  }
}

function finishHit(game, target) {
  const p = game.player;
  const { kind, node } = target;
  if (kind === 'tree') {
    node.hp--;
    game.audio.chop();
    game.floatText(node.x, node.y - 34, 'Chop!', '#fff');
    if (node.hp <= 0) {
      game.world.trees.splice(game.world.trees.indexOf(node), 1);
      game.world.stumps.push({ x: node.x, y: node.y });
      p.inv.wood += 2;
      p.gathered += 2;
      game.audio.pickup();
      game.floatText(node.x, node.y - 34, '+2 Wood', '#ffd27d');
      game.toast('Tree felled — +2 Wood');
    }
  } else if (kind === 'rock') {
    node.hp--;
    game.audio.rockHit();
    if (node.hp <= 0) {
      game.world.rocks.splice(game.world.rocks.indexOf(node), 1);
      p.inv.stone += 2;
      p.gathered += 2;
      game.audio.pickup();
      game.floatText(node.x, node.y - 34, '+2 Stone', '#cfd6e4');
      game.toast('Rock broken — +2 Stone');
    }
  } else if (kind === 'bush') {
    node.berries = 0;
    node.regrow = 45;
    p.inv.berry += BUSH_YIELD;
    p.gathered += BUSH_YIELD;
    game.audio.pickup();
    game.floatText(node.x, node.y - 34, `+${BUSH_YIELD} Berries`, '#ff7b9c');
    game.toast(`Picked ${BUSH_YIELD} berries — press 4 to eat`);
  }
  p.gather = null;
}

// Hatchet arc: hurts wolves in front of the player.
function swingHit(game) {
  const p = game.player;
  for (const w of game.wolves) {
    if (w.dead) continue;
    const d = dist(p.x, p.y, w.x, w.y);
    if (d > HATCHET_RANGE) continue;
    const ang = Math.atan2(w.y - p.y, w.x - p.x);
    const facing = p.dir > 0 ? 0 : Math.PI;
    let diff = Math.abs(ang - facing);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > HATCHET_ARC) continue;
    w.hp -= HATCHET_DAMAGE;
    const kb = 160;
    w.x += Math.cos(ang) * kb * 0.12;
    w.y += Math.sin(ang) * kb * 0.12;
    game.audio.chop();
    game.floatText(w.x, w.y - 26, `-${HATCHET_DAMAGE}`, '#ff6b6b');
    if (w.hp <= 0) {
      w.dead = true;
      game.audio.wolfDown();
      game.floatText(w.x, w.y - 26, 'Wolf down!', '#ffb347');
      game.toast('Wolf driven off — dawn is your friend');
    }
  }
}
