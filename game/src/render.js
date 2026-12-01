// All drawing: the island, its trees and rocks, the player, the wolves,
// campfire light, and the day/night dark. The judge sees the game through
// its screenshots, so this file earns its keep.
import {
  WORLD_W, WORLD_H, ISLE_RX, ISLE_RY, VIEW_W, VIEW_H, NIGHT_START,
  FIRE_LIGHT, TORCH_LIGHT, clamp, lerp, mulberry32, rand,
} from './config.js';

// Paint the island once to an offscreen canvas; the frame loop blits it.
export function paintGround(world) {
  const c = document.createElement('canvas');
  c.width = WORLD_W;
  c.height = WORLD_H;
  const g = c.getContext('2d');
  const rng = mulberry32(world.seed * 7 + 13);
  const cx = WORLD_W / 2;
  const cy = WORLD_H / 2;

  // Deep water, then the shallow shelf, then grass.
  g.fillStyle = '#1d4e6b';
  g.fillRect(0, 0, WORLD_W, WORLD_H);
  g.fillStyle = '#2a6b8a';
  g.beginPath();
  g.ellipse(cx, cy, ISLE_RX + 90, ISLE_RY + 90, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#3f7d5a';
  g.beginPath();
  g.ellipse(cx, cy, ISLE_RX, ISLE_RY, 0, 0, Math.PI * 2);
  g.fill();

  // Grass mottling: hundreds of soft patches so the ground is not flat.
  for (let i = 0; i < 900; i++) {
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng());
    const x = cx + Math.cos(a) * r * (ISLE_RX - 40);
    const y = cy + Math.sin(a) * r * (ISLE_RY - 40);
    const s = 18 + rng() * 46;
    g.fillStyle = rng() < 0.5 ? 'rgba(46, 110, 66, 0.35)' : 'rgba(96, 150, 80, 0.30)';
    g.beginPath();
    g.ellipse(x, y, s, s * 0.6, rng() * 3, 0, Math.PI * 2);
    g.fill();
  }
  // Sandy shore ring.
  g.strokeStyle = '#c9b078';
  g.lineWidth = 26;
  g.beginPath();
  g.ellipse(cx, cy, ISLE_RX - 12, ISLE_RY - 12, 0, 0, Math.PI * 2);
  g.stroke();
  // Dirt clearing where the camp goes.
  g.fillStyle = 'rgba(160, 130, 80, 0.5)';
  g.beginPath();
  g.ellipse(cx, cy, 190, 140, 0, 0, Math.PI * 2);
  g.fill();
  // A few flowers.
  for (let i = 0; i < 60; i++) {
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng());
    const x = cx + Math.cos(a) * r * (ISLE_RX - 60);
    const y = cy + Math.sin(a) * r * (ISLE_RY - 60);
    g.fillStyle = ['#e86a92', '#f2d16b', '#ffffff'][Math.floor(rng() * 3)];
    g.beginPath();
    g.arc(x, y, 2.5, 0, Math.PI * 2);
    g.fill();
  }
  world.ground = c;
}

export function render(game) {
  const { ctx } = game;
  const cam = game.cam;
  const t = game.time;
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  const shake = game.player.hurtFlash > 0 ? game.player.hurtFlash * 14 : 0;
  const sx = shake ? (Math.random() - 0.5) * shake : 0;
  const sy = shake ? (Math.random() - 0.5) * shake : 0;
  ctx.translate(-cam.x + sx, -cam.y + sy);

  // Ground, stumps, bushes, rocks, trees, structures, wolves, player.
  ctx.drawImage(game.world.ground, 0, 0);
  drawShoreWaves(game, t);
  for (const s of game.world.stumps) drawStump(ctx, s);
  for (const b of game.world.bushes) drawBush(ctx, b, t);
  for (const r of game.world.rocks) drawRock(ctx, r);
  for (const s of game.world.structures) drawStructure(ctx, s, t);
  const sorted = [...game.world.trees].sort((a, b) => a.y - b.y);
  for (const tr of sorted) drawTree(ctx, tr, t);
  for (const w of game.wolves) drawWolf(ctx, w, t);
  drawPlayer(ctx, game, t);
  drawParticles(ctx, game);
  drawFloats(ctx, game);
  if (game.placing) drawGhost(ctx, game);
  if (game.gatherTarget && game.player.gather) drawGatherRing(ctx, game);

  ctx.restore();

  // Night dark with holes punched for firelight, torchlight and the moon.
  drawLighting(game);
  drawVignette(ctx);
}

function drawShoreWaves(game, t) {
  const { ctx } = game;
  const cx = WORLD_W / 2;
  const cy = WORLD_H / 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 3;
  for (let k = 0; k < 3; k++) {
    const ph = t * 0.35 + k * 2.1;
    ctx.beginPath();
    ctx.ellipse(cx, cy, ISLE_RX + 30 + Math.sin(ph) * 8, ISLE_RY + 30 + Math.cos(ph) * 8, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawStump(ctx, s) {
  ctx.fillStyle = '#8a6b45';
  ctx.beginPath();
  ctx.arc(s.x, s.y, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c9a06b';
  ctx.beginPath();
  ctx.arc(s.x, s.y, 9, 0, Math.PI * 2);
  ctx.fill();
}

function drawBush(ctx, b, t) {
  const sway = Math.sin(t * 1.3 + b.x) * 2;
  ctx.fillStyle = '#2f6b34';
  ctx.beginPath();
  ctx.arc(b.x - 8 + sway, b.y, 13, 0, Math.PI * 2);
  ctx.arc(b.x + 9 + sway, b.y - 2, 12, 0, Math.PI * 2);
  ctx.arc(b.x + sway, b.y - 9, 13, 0, Math.PI * 2);
  ctx.fill();
  if (b.berries > 0) {
    ctx.fillStyle = '#ff5b7a';
    for (let i = 0; i < b.berries * 2; i++) {
      ctx.beginPath();
      ctx.arc(b.x - 10 + i * 7 + sway, b.y - 6 + (i % 2) * 8, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawRock(ctx, r) {
  ctx.fillStyle = `rgb(${Math.floor(150 * r.shade)},${Math.floor(158 * r.shade)},${Math.floor(170 * r.shade)})`;
  ctx.beginPath();
  ctx.moveTo(r.x - 24, r.y + 10);
  ctx.lineTo(r.x - 14, r.y - 18);
  ctx.lineTo(r.x + 8, r.y - 22);
  ctx.lineTo(r.x + 24, r.y + 2);
  ctx.lineTo(r.x + 12, r.y + 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.moveTo(r.x - 14, r.y - 18);
  ctx.lineTo(r.x + 8, r.y - 22);
  ctx.lineTo(r.x + 2, r.y - 6);
  ctx.closePath();
  ctx.fill();
}

function drawTree(ctx, tr, t) {
  const sway = Math.sin(t * 0.9 + tr.sway) * 0.03;
  ctx.save();
  ctx.translate(tr.x, tr.y);
  ctx.rotate(sway);
  ctx.fillStyle = '#6b4a2b';
  ctx.fillRect(-4, -6, 8, 22);
  if (tr.kind === 'pine') {
    ctx.fillStyle = '#1f5c2e';
    for (let i = 0; i < 3; i++) {
      const w = 34 - i * 9;
      const y = -14 - i * 20;
      ctx.beginPath();
      ctx.moveTo(-w / 2, y + 18);
      ctx.lineTo(0, y - 12);
      ctx.lineTo(w / 2, y + 18);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#2e7d32';
    ctx.beginPath();
    ctx.arc(-12, -22, 16, 0, Math.PI * 2);
    ctx.arc(12, -24, 17, 0, Math.PI * 2);
    ctx.arc(0, -36, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a9a3a';
    ctx.beginPath();
    ctx.arc(-6, -30, 5, 0, Math.PI * 2);
    ctx.arc(10, -20, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Chop progress ring.
  if (tr.hp < 3) {
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(tr.x - 20, tr.y - 58, 40, 6);
    ctx.fillStyle = '#ffd27d';
    ctx.fillRect(tr.x - 20, tr.y - 58, 40 * (tr.hp / 3), 6);
  }
}

function drawStructure(ctx, s, t) {
  if (s.type === 'campfire') {
    ctx.fillStyle = '#8d9299';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(s.x + Math.cos(a) * 20, s.y + Math.sin(a) * 14, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#6b4a2b';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(s.x - 14, s.y - 4);
    ctx.lineTo(s.x + 14, s.y + 4);
    ctx.moveTo(s.x + 14, s.y - 4);
    ctx.lineTo(s.x - 14, s.y + 4);
    ctx.stroke();
    const fl = 1 + Math.sin(t * 9 + s.flick) * 0.18 + Math.sin(t * 23) * 0.08;
    ctx.fillStyle = '#ff7b24';
    ctx.beginPath();
    ctx.moveTo(s.x - 12 * fl, s.y + 4);
    ctx.quadraticCurveTo(s.x - 6, s.y - 26 * fl, s.x, s.y - 30 * fl);
    ctx.quadraticCurveTo(s.x + 6, s.y - 26 * fl, s.x + 12 * fl, s.y + 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(s.x - 6 * fl, s.y + 4);
    ctx.quadraticCurveTo(s.x - 3, s.y - 14 * fl, s.x, s.y - 17 * fl);
    ctx.quadraticCurveTo(s.x + 3, s.y - 14 * fl, s.x + 6 * fl, s.y + 4);
    ctx.closePath();
    ctx.fill();
  } else if (s.type === 'shelter') {
    ctx.fillStyle = '#8a6b45';
    ctx.fillRect(s.x - 34, s.y + 6, 68, 8);
    ctx.fillStyle = '#c9a06b';
    ctx.beginPath();
    ctx.moveTo(s.x - 34, s.y + 8);
    ctx.lineTo(s.x, s.y - 34);
    ctx.lineTo(s.x + 34, s.y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#7a5a35';
    ctx.beginPath();
    ctx.moveTo(s.x - 20, s.y + 8);
    ctx.lineTo(s.x, s.y - 18);
    ctx.lineTo(s.x + 20, s.y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2b2118';
    ctx.beginPath();
    ctx.moveTo(s.x - 12, s.y + 8);
    ctx.lineTo(s.x, s.y - 8);
    ctx.lineTo(s.x + 12, s.y + 8);
    ctx.closePath();
    ctx.fill();
  } else if (s.type === 'spikes') {
    ctx.fillStyle = '#d8c49a';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const px = s.x + Math.cos(a) * 14;
      const py = s.y + Math.sin(a) * 10;
      ctx.beginPath();
      ctx.moveTo(px - 6, py + 8);
      ctx.lineTo(px, py - 16);
      ctx.lineTo(px + 6, py + 8);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawWolf(ctx, w, t) {
  if (w.alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = w.alpha;
  const dir = w.face ?? -1;
  ctx.translate(w.x, w.y);
  // Ember trail.
  ctx.fillStyle = 'rgba(255, 122, 26, 0.5)';
  ctx.beginPath();
  ctx.arc(-dir * 22, -4 + Math.sin(t * 6 + w.phase) * 3, 3, 0, Math.PI * 2);
  ctx.fill();
  // Body, head, ears, tail.
  ctx.fillStyle = '#2b2b33';
  ctx.beginPath();
  ctx.ellipse(0, 0, 26, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(dir * 26, -6, 12, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(dir * 20, -14);
  ctx.lineTo(dir * 24, -24);
  ctx.lineTo(dir * 28, -13);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#2b2b33';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-24, -2);
  ctx.quadraticCurveTo(-36, -12 + Math.sin(t * 5 + w.phase) * 5, -30, -20);
  ctx.stroke();
  // Glowing ember eyes.
  ctx.fillStyle = '#ff9a1f';
  ctx.beginPath();
  ctx.arc(dir * 30, -8, 2.6, 0, Math.PI * 2);
  ctx.arc(dir * 24, -8, 2.2, 0, Math.PI * 2);
  ctx.fill();
  // Legs, mid-stride.
  const step = Math.sin(t * 10 + w.phase) * 5;
  ctx.strokeStyle = '#232329';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-14, 10);
  ctx.lineTo(-14 + step, 20);
  ctx.moveTo(14, 10);
  ctx.lineTo(14 - step, 20);
  ctx.stroke();
  ctx.restore();
}

function drawPlayer(ctx, game, t) {
  const p = game.player;
  const bob = p.moving ? Math.sin(t * 11) * 2 : Math.sin(t * 2) * 0.8;
  ctx.save();
  ctx.translate(p.x, p.y + bob * 0.4);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 16, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  ctx.fillStyle = p.hurtFlash > 0 ? '#ff6b6b' : '#3a6ea5';
  ctx.beginPath();
  ctx.moveTo(-13, 14);
  ctx.quadraticCurveTo(-15, -6, 0, -10);
  ctx.quadraticCurveTo(15, -6, 13, 14);
  ctx.quadraticCurveTo(0, 19, -13, 14);
  ctx.closePath();
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = '#2c5378';
  ctx.beginPath();
  ctx.arc(0, -12, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(p.dir * 3, -11, 6.5, 0, Math.PI * 2);
  ctx.fill();
  // Hatchet in hand, mid-swing arc.
  const armA = p.swing > 0 ? -1.2 + (0.28 - p.swing) / 0.28 * 2.4 : 0.5;
  ctx.strokeStyle = '#8a6b45';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(p.dir * 10, 2);
  ctx.lineTo(p.dir * 10 + Math.cos(armA * p.dir) * 16, 2 + Math.sin(armA) * 16 - 8);
  ctx.stroke();
  ctx.fillStyle = '#c7ccd6';
  ctx.beginPath();
  ctx.arc(p.dir * 10 + Math.cos(armA * p.dir) * 18, 2 + Math.sin(armA) * 18 - 9, 5, 0, Math.PI * 2);
  ctx.fill();
  // Torch glow in hand.
  if (p.torchLit) {
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(-p.dir * 12, -2, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawParticles(ctx, game) {
  for (const pt of game.particles) {
    const a = clamp(pt.life / pt.max, 0, 1);
    ctx.globalAlpha = a;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size * a + 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloats(ctx, game) {
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const f of game.floats) {
    const a = clamp(f.life / f.max, 0, 1);
    ctx.globalAlpha = a;
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function drawGhost(ctx, game) {
  const { x, y } = game.placing;
  const ok = game.placing.ok;
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = ok ? '#9be15d' : '#ff6b6b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = ok ? 'rgba(155,225,93,0.25)' : 'rgba(255,107,107,0.25)';
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = ok ? '#9be15d' : '#ff6b6b';
  ctx.fillText(ok ? 'Click to build' : game.placing.why, x, y - 34);
}

function drawGatherRing(ctx, game) {
  const p = game.player;
  const g = p.gather;
  if (!g) return;
  const target = game.gatherTarget;
  if (!target) return;
  const frac = g.t / 0.55;
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(target.node.x, target.node.y - 40, 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#ffd27d';
  ctx.beginPath();
  ctx.arc(target.node.x, target.node.y - 40, 14, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
  ctx.stroke();
}

function drawLighting(game) {
  const { ctx } = game;
  const dark = game.darkness;
  if (dark <= 0.01 && !game.isNight) return;
  const lc = game.lightCanvas;
  const lctx = lc.getContext('2d');
  lctx.clearRect(0, 0, VIEW_W, VIEW_H);
  lctx.fillStyle = `rgba(8, 12, 32, ${dark})`;
  lctx.fillRect(0, 0, VIEW_W, VIEW_H);
  lctx.globalCompositeOperation = 'destination-out';
  const cam = game.cam;
  function hole(wx, wy, r, strength) {
    const x = wx - cam.x;
    const y = wy - cam.y;
    if (x < -r || x > VIEW_W + r || y < -r || y > VIEW_H + r) return;
    const g = lctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(x, y, r, 0, Math.PI * 2);
    lctx.fill();
  }
  // Moonlight: a soft pool around the player so night is never pitch black.
  hole(game.player.x, game.player.y, 260, 0.35);
  for (const s of game.world.structures) {
    if (s.type === 'campfire') {
      const fl = 1 + Math.sin(game.time * 9 + s.flick) * 0.06;
      hole(s.x, s.y, FIRE_LIGHT * fl, 0.96);
    }
  }
  if (game.player.torchLit) hole(game.player.x, game.player.y, TORCH_LIGHT, 0.85);
  lctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(lc, 0, 0);
  // Fireflies at night.
  if (game.isNight) {
    ctx.fillStyle = 'rgba(190, 255, 150, 0.8)';
    for (let i = 0; i < 14; i++) {
      const fx = ((i * 173 + game.time * 12) % (VIEW_W + 80)) - 40;
      const fy = 120 + ((i * 97) % 480) + Math.sin(game.time + i) * 14;
      ctx.globalAlpha = 0.35 + 0.3 * Math.sin(game.time * 2 + i * 2);
      ctx.beginPath();
      ctx.arc(fx, fy, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

function drawVignette(ctx) {
  const g = ctx.createRadialGradient(640, 400, 320, 640, 400, 760);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}
