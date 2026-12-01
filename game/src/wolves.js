// Ember wolves: the night threat. They slip in from the treeline at dusk,
// hunt the player, keep out of campfire light, and flee at dawn.
import { WOLF_HP, WOLF_SPEED, WOLF_BITE, clamp, dist, rand } from './config.js';
import { inFirelight } from './world.js';

export function spawnNightWolves(game, count) {
  const rng = game.rng;
  for (let i = 0; i < count; i++) {
    const ang = rng() * Math.PI * 2;
    const x = game.player.x + Math.cos(ang) * rand(rng, 500, 700);
    const y = game.player.y + Math.sin(ang) * rand(rng, 500, 700);
    game.wolves.push({
      x: clamp(x, 90, 2310), y: clamp(y, 90, 1710),
      hp: WOLF_HP, state: 'hunt', biteCd: rand(rng, 0, 0.8),
      phase: rng() * Math.PI * 2, dead: false, alpha: 1,
    });
  }
  if (count > 0) game.audio.growl();
}

export function updateWolves(game, dt) {
  const p = game.player;
  for (const w of game.wolves) {
    if (w.dead) continue;
    if (w.biteCd > 0) w.biteCd -= dt;
    const d = dist(w.x, w.y, p.x, p.y);
    const nearFire = inFirelight(game.world, w.x, w.y);

    if (!game.isNight) {
      // Dawn: burn out in embers and run for the trees.
      w.state = 'flee';
      w.alpha = Math.max(0, w.alpha - dt * 0.7);
      const ang = Math.atan2(w.y - p.y, w.x - p.x);
      w.x += Math.cos(ang) * WOLF_SPEED * 1.2 * dt;
      w.y += Math.sin(ang) * WOLF_SPEED * 1.2 * dt;
      if (w.alpha <= 0) w.dead = true;
      continue;
    }

    if (w.state === 'flee') w.state = 'hunt';
    if (nearFire && d > 60) {
      // Circle the firelight instead of walking into it.
      w.state = 'circle';
      const ang = Math.atan2(w.y - p.y, w.x - p.x) + dt * 0.7;
      const r = 250;
      w.x = p.x + Math.cos(ang) * r;
      w.y = p.y + Math.sin(ang) * r;
    } else if (d > 46) {
      w.state = 'hunt';
      const ang = Math.atan2(p.y - w.y, p.x - w.x);
      w.face = Math.cos(ang) >= 0 ? 1 : -1;
      w.x += Math.cos(ang) * WOLF_SPEED * dt;
      w.y += Math.sin(ang) * WOLF_SPEED * dt;
    } else if (w.biteCd <= 0 && !game.over) {
      // Bite: damage, a shove, and a flash.
      w.biteCd = 1.2;
      p.hp = Math.max(0, p.hp - WOLF_BITE);
      p.hurtFlash = 0.35;
      const ang = Math.atan2(p.y - w.y, p.x - w.x);
      p.x += Math.cos(ang) * 26;
      p.y += Math.sin(ang) * 26;
      game.audio.hurt();
      game.floatText(p.x, p.y - 30, `-${WOLF_BITE} HP`, '#ff6b6b');
      if (p.hp <= 0) game.gameOver();
    }
  }
  game.wolves = game.wolves.filter((w) => !w.dead);
}

// A wolf standing on a spike trap takes damage every half second.
export function updateSpikeTraps(game, dt) {
  for (const s of game.world.structures) {
    if (s.type !== 'spikes') continue;
    if (s.hp <= 0) continue;
    s.tick = (s.tick ?? 0) - dt;
    if (s.tick > 0) continue;
    for (const w of game.wolves) {
      if (w.dead) continue;
      if (dist(w.x, w.y, s.x, s.y) < 42) {
        w.hp -= 12;
        s.tick = 0.5;
        s.hp -= 1;
        game.floatText(w.x, w.y - 26, '-12', '#ff6b6b');
        if (w.hp <= 0) {
          w.dead = true;
          game.audio.wolfDown();
          game.toast('A spike trap got one!');
        }
        if (s.hp <= 0) {
          game.world.structures.splice(game.world.structures.indexOf(s), 1);
          game.toast('A spike trap broke');
        }
        break;
      }
    }
  }
}
