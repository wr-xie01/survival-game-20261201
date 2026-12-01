// Ember Isle — the game object: loop, day/night, HUD, screens, crafting panel.
// Wires the modules together; the modules do the work.
import { VIEW_W, VIEW_H, DAY_LENGTH, NIGHT_START, RECIPES, mulberry32, clamp } from './config.js';
import { createWorld, nearestStructure } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createPlayer, updatePlayer } from './player.js';
import { spawnNightWolves, updateWolves, updateSpikeTraps } from './wolves.js';
import { canCraft, placeStructure, craftTorch, placementOk } from './crafting.js';
import { render, paintGround } from './render.js';
import { applyShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || Math.floor(Math.random() * 1e9));

export function createGame(canvas) {
  const game = {
    canvas,
    ctx: canvas.getContext('2d'),
    lightCanvas: document.createElement('canvas'),
    seed,
    rng: mulberry32(seed),
    world: null,
    player: null,
    wolves: [],
    input: createInput(canvas),
    audio: createAudio(),
    time: 0, // wall time for animation (frozen in shot mode)
    elapsed: 0.28 * DAY_LENGTH, // play time; drives the day cycle (starts late morning)
    dayFrac: 0.28,
    day: 1,
    isNight: false,
    darkness: 0,
    cam: { x: 0, y: 0 },
    particles: [],
    floats: [],
    gatherTarget: null,
    placing: null, // { type, x, y, ok, why }
    craftOpen: false,
    started: false,
    paused: false,
    over: false,
    frozen: false,
    lastNightDay: 0,
    best: 0,
  };
  game.lightCanvas.width = VIEW_W;
  game.lightCanvas.height = VIEW_H;
  game.world = createWorld(seed);
  paintGround(game.world);
  game.player = createPlayer(1200, 900);
  try { game.best = Number(localStorage.getItem('ember-isle-best') || 0); } catch { game.best = 0; }

  game.updateDayNight = () => updateDayNight(game);
  game.updateHud = () => updateHud(game);
  game.toast = (msg) => toast(game, msg);
  game.floatText = (x, y, text, color) => game.floats.push({ x, y, text, color, life: 1.2, max: 1.2 });
  game.gameOver = () => endGame(game);
  game.burst = (x, y, color, n, speed = 90) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.4 + Math.random() * 0.8);
      game.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, life: 0.7, max: 0.7, color, size: 2 + Math.random() * 3 });
    }
  };

  bindHud(game);
  const shot = applyShot(game, location.search);
  if (shot) game.time = 5; // freeze the flame and waves mid-flicker
  updateDayNight(game);
  updateHud(game);
  return game;
}

function updateDayNight(game) {
  const f = game.dayFrac;
  if (f < NIGHT_START) {
    const elev = Math.sin((Math.PI * f) / NIGHT_START);
    game.darkness = (1 - elev) * 0.42;
    game.isNight = false;
  } else {
    game.darkness = 0.62;
    game.isNight = true;
  }
}

function updateHud(game) {
  const p = game.player;
  const $ = (id) => document.getElementById(id);
  const hpBar = $('hp-bar');
  if (hpBar) {
    hpBar.style.width = `${p.hp}%`;
    hpBar.style.background = p.hp > 50 ? '#e05252' : p.hp > 25 ? '#e08a2e' : '#c22';
    $('hp-text').textContent = `HP ${Math.ceil(p.hp)}`;
  }
  const huBar = $('hunger-bar');
  if (huBar) {
    huBar.style.width = `${p.hunger}%`;
    huBar.style.background = p.hunger > 50 ? '#e0a32e' : '#c22';
    $('hunger-text').textContent = `Food ${Math.ceil(p.hunger)}`;
  }
  const clockText = $('clock-text');
  if (clockText) {
    const hour = Math.floor(6 + game.dayFrac * 24) % 24;
    const icon = game.isNight ? '🌙' : '☀️';
    clockText.textContent = `Day ${game.day} ${icon} ${String(hour).padStart(2, '0')}:00`;
  }
  const clockFill = $('clock-fill');
  if (clockFill) clockFill.style.width = `${game.dayFrac * 100}%`;
  const inv = p.inv;
  const slots = [
    ['Hatchet', '—', true],
    ['Wood', `×${inv.wood}`, false],
    ['Stone', `×${inv.stone}`, false],
    ['Berry', `×${inv.berry}`, false],
    ['Cooked', `×${inv.cooked}`, false],
    [`Torch${p.torchLit ? ' 🔥' : ''}`, `×${inv.torch}`, false],
  ];
  slots.forEach(([name, count], i) => {
    const el = $(`slot-${i}`);
    if (el) el.innerHTML = `<b>${name}</b><span>${count}</span>${i === 3 ? '<em>4</em>' : ''}${i === 4 ? '<em>5</em>' : ''}${i === 5 ? '<em>6</em>' : ''}`;
  });
  const score = $('score');
  if (score) score.textContent = `Survived ${game.day - 1} night${game.day - 1 === 1 ? '' : 's'} · Gathered ${p.gathered} · Best ${Math.max(game.best, game.day - 1)} day${Math.max(game.best, game.day - 1) === 1 ? '' : 's'}`;
  const obj = $('objective');
  if (obj) {
    obj.textContent = game.isNight
      ? 'Night — stay by the fire, watch the treeline'
      : game.day === 1 && p.gathered < 8
        ? 'Gather wood and stone — hold E near a tree or rock'
        : 'Build a campfire before dark — press B to craft';
  }
  const panel = $('craft-panel');
  if (panel) panel.classList.toggle('hidden', !game.craftOpen);
  renderCraftPanel(game);
}

function renderCraftPanel(game) {
  const panel = document.getElementById('craft-panel');
  if (!panel || !game.craftOpen) return;
  const inv = game.player.inv;
  panel.innerHTML = RECIPES.map((r) => {
    const ok = canCraft(inv, r);
    const cost = Object.entries(r.cost).map(([k, v]) => `${v} ${k}`).join(' + ');
    return `<button class="recipe ${ok ? '' : 'cant'}" data-recipe="${r.id}">
      <b>${r.name}</b><span>${cost}</span><i>${r.blurb}</i>
      <small>You have: ${Object.keys(r.cost).map((k) => `${inv[k]} ${k}`).join(' · ')}</small>
    </button>`;
  }).join('') + '<p class="craft-hint">Click a recipe, then click the ground to build it. Esc closes.</p>';
  panel.querySelectorAll('button.recipe').forEach((btn) => {
    btn.onclick = () => chooseRecipe(game, btn.dataset.recipe);
  });
}

function chooseRecipe(game, id) {
  if (id === 'torch') {
    craftTorch(game);
    updateHud(game);
    return;
  }
  game.placing = { type: id, x: game.player.x + 90, y: game.player.y, ok: true, why: '' };
  game.craftOpen = false;
  document.getElementById('craft-panel').classList.add('hidden');
  game.toast('Click the ground to place it — Esc cancels');
}

function toast(game, msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), 2600);
}

function endGame(game) {
  if (game.over) return;
  game.over = true;
  const days = game.day - 1;
  const best = Math.max(game.best, days);
  try { localStorage.setItem('ember-isle-best', String(best)); } catch { /* private mode */ }
  game.best = best;
  document.getElementById('over-days').textContent = `You survived ${days} day${days === 1 ? '' : 's'} and gathered ${game.player.gathered} resources.`;
  document.getElementById('over-best').textContent = `Best: ${best} day${best === 1 ? '' : 's'}.`;
  document.getElementById('gameover-screen').classList.remove('hidden');
}

function resetGame(game) {
  const seed = Math.floor(Math.random() * 1e9);
  game.seed = seed;
  game.rng = mulberry32(seed);
  game.world = createWorld(seed);
  paintGround(game.world);
  game.player = createPlayer(1200, 900);
  game.wolves = [];
  game.particles = [];
  game.floats = [];
  game.elapsed = 0;
  game.dayFrac = 0.28;
  game.day = 1;
  game.lastNightDay = 0;
  game.over = false;
  game.paused = false;
  game.placing = null;
  game.craftOpen = false;
  document.getElementById('gameover-screen').classList.add('hidden');
  document.getElementById('pause-screen').classList.add('hidden');
  document.getElementById('craft-panel').classList.add('hidden');
  updateDayNight(game);
  updateHud(game);
}

function bindHud(game) {
  document.getElementById('start-btn').onclick = () => {
    game.audio.ensure();
    game.audio.click();
    game.started = true;
    document.getElementById('start-screen').classList.add('hidden');
    toast(game, 'Day 1 — gather wood and stone before dark');
  };
  document.getElementById('resume-btn').onclick = () => {
    game.paused = false;
    document.getElementById('pause-screen').classList.add('hidden');
  };
  document.getElementById('restart-btn').onclick = () => {
    game.audio.ensure();
    resetGame(game);
  };
  document.getElementById('restart-btn2').onclick = () => {
    game.audio.ensure();
    resetGame(game);
  };
  document.getElementById('help-btn').onclick = () => {
    document.getElementById('help-screen').classList.toggle('hidden');
  };
  document.getElementById('help-close').onclick = () => {
    document.getElementById('help-screen').classList.add('hidden');
  };
  document.getElementById('mute-btn').onclick = (e) => {
    const muted = game.audio.toggle();
    e.target.textContent = muted ? '🔇 Sound off' : '🔊 Sound on';
  };
  document.getElementById('craft-btn').onclick = () => {
    game.craftOpen = !game.craftOpen;
    document.getElementById('craft-panel').classList.toggle('hidden', !game.craftOpen);
    if (game.craftOpen) updateHud(game);
  };
}

function handleKeys(game) {
  const input = game.input;
  if (input.pressed('KeyB') || input.pressed('KeyC')) {
    if (game.started && !game.over) {
      game.craftOpen = !game.craftOpen;
      document.getElementById('craft-panel').classList.toggle('hidden', !game.craftOpen);
      if (game.craftOpen) updateHud(game);
    }
  }
  if (input.pressed('KeyM')) {
    const muted = game.audio.toggle();
    document.getElementById('mute-btn').textContent = muted ? '🔇 Sound off' : '🔊 Sound on';
  }
  if (input.pressed('KeyH')) {
    document.getElementById('help-screen').classList.toggle('hidden');
  }
  if (input.pressed('Escape')) {
    if (game.placing) { game.placing = null; }
    else if (game.craftOpen) {
      game.craftOpen = false;
      document.getElementById('craft-panel').classList.add('hidden');
    } else if (game.started && !game.over) {
      game.paused = !game.paused;
      document.getElementById('pause-screen').classList.toggle('hidden', !game.paused);
    }
  }
  if (input.pressed('KeyP')) {
    if (game.started && !game.over && !game.placing) {
      game.paused = !game.paused;
      document.getElementById('pause-screen').classList.toggle('hidden', !game.paused);
    }
  }
}

function updatePlacement(game) {
  const input = game.input;
  const p = game.player;
  if (!game.placing) return;
  game.placing.x = input.mouse.wx;
  game.placing.y = input.mouse.wy;
  const why = placementOk(game, game.placing.type, game.placing.x, game.placing.y);
  game.placing.ok = !why;
  game.placing.why = why || '';
  if (input.consumeClick()) {
    const type = game.placing.type;
    const { x, y } = game.placing;
    game.placing = null;
    placeStructure(game, type, x, y);
    updateHud(game);
  }
}

function update(game, dt) {
  game.time += dt;
  game.elapsed += dt;
  const prevFrac = game.dayFrac;
  game.dayFrac = (game.elapsed % DAY_LENGTH) / DAY_LENGTH;
  const newDay = Math.floor(game.elapsed / DAY_LENGTH) + 1;
  if (newDay !== game.day) {
    game.day = newDay;
    game.audio.daySting();
    game.toast(`Day ${game.day} — you survived the night!`);
    game.burst(game.player.x, game.player.y - 20, '#ffd23e', 14, 120);
  }
  updateDayNight(game);
  if (game.isNight && prevFrac < NIGHT_START && game.lastNightDay !== game.day) {
    game.lastNightDay = game.day;
    const count = 2 + game.day;
    spawnNightWolves(game, count);
    game.audio.nightSting();
    game.toast(`Night ${game.day} — ${count} ember wolves are coming`);
  }
  // Mouse world position for placement and gathering.
  game.input.mouse.wx = game.input.mouse.x + game.cam.x;
  game.input.mouse.wy = game.input.mouse.y + game.cam.y;

  updatePlayer(game, dt);
  updateWolves(game, dt);
  updateSpikeTraps(game, dt);
  updatePlacement(game);

  // Bushes regrow their berries.
  for (const b of game.world.bushes) {
    if (b.berries <= 0) {
      b.regrow -= dt;
      if (b.regrow <= 0) b.berries = 2;
    }
  }
  // Campfire embers and smoke, drifting up.
  if (Math.random() < dt * 6) {
    for (const s of game.world.structures) {
      if (s.type !== 'campfire') continue;
      game.particles.push({
        x: s.x + (Math.random() - 0.5) * 16, y: s.y - 8,
        vx: (Math.random() - 0.5) * 12, vy: -28 - Math.random() * 20,
        life: 0.9, max: 0.9, color: Math.random() < 0.5 ? '#ff9a1f' : 'rgba(200,200,200,0.5)', size: 2 + Math.random() * 2,
      });
    }
  }
  for (const pt of game.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 12 * dt;
    pt.life -= dt;
  }
  game.particles = game.particles.filter((pt) => pt.life > 0);
  for (const f of game.floats) {
    f.y -= 34 * dt;
    f.life -= dt;
  }
  game.floats = game.floats.filter((f) => f.life > 0);

  // Camera follows the player.
  game.cam.x = clamp(game.player.x - VIEW_W / 2, 0, 2400 - VIEW_W);
  game.cam.y = clamp(game.player.y - VIEW_H / 2, 0, 1800 - VIEW_H);
  updateHud(game);
}

export function startLoop(game) {
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    handleKeys(game);
    if (!game.frozen && game.started && !game.paused && !game.over) update(game, dt);
    else game.time += dt * 0.2; // frozen scenes still breathe a little
    render(game);
    game.input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// Boot.
const canvas = document.getElementById('game');
const game = createGame(canvas);
window.__game = game; // for play-testing from the console
startLoop(game);
