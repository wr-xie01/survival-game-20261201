// Ember Isle — one place for every number the game tunes.
// The other modules import these instead of hiding magic numbers.
export const TILE = 40;
export const WORLD_W = 2400;
export const WORLD_H = 1800;
export const ISLE_RX = 1120;
export const ISLE_RY = 820;
export const DAY_LENGTH = 120; // seconds per full day
export const NIGHT_START = 0.62; // fraction of the day when night falls
export const VIEW_W = 1280;
export const VIEW_H = 800;

export const PLAYER_SPEED = 175;
export const PLAYER_SPRINT = 1.35;
export const GATHER_RANGE = 82;
export const CHOP_TIME = 0.55; // seconds per hit on a tree or rock
export const TREE_HITS = 3;
export const ROCK_HITS = 3;
export const BUSH_YIELD = 2;

export const HUNGER_DRAIN = 100 / 260; // per second: empty belly in ~4m20s
export const HUNGER_SPRINT_MULT = 1.8;
export const BERRY_FOOD = 14;
export const COOKED_FOOD = 38;
export const STARVE_DPS = 2;
export const SHELTER_HEAL = 1.6; // hp per second near a shelter
export const FIRE_HEAL = 0.8; // hp per second near a campfire at night
export const FIRE_LIGHT = 235;
export const TORCH_LIGHT = 150;
export const WOLF_BITE = 8;
export const WOLF_HP = 50;
export const WOLF_SPEED = 152;
export const HATCHET_DAMAGE = 25;
export const HATCHET_RANGE = 98;
export const HATCHET_ARC = 1.9; // radians of the swing
export const HATCHET_COOLDOWN = 0.45;

// What the player can build, and what each build costs.
export const RECIPES = [
  { id: 'campfire', name: 'Campfire', cost: { wood: 5, stone: 3 }, blurb: 'Light and warmth. Wolves keep their distance.' },
  { id: 'shelter', name: 'Shelter', cost: { wood: 8, stone: 2 }, blurb: 'Rest beside it to slowly heal.' },
  { id: 'spikes', name: 'Spike Trap', cost: { wood: 3, stone: 2 }, blurb: 'Wounds wolves that step on it.' },
  { id: 'torch', name: 'Torch', cost: { wood: 2 }, blurb: 'Carry light into the dark. Press 6 to hold it.' },
];

// Deterministic random numbers, so a screenshot scene replays the same way.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
export function rand(rng, lo, hi) { return lo + rng() * (hi - lo); }
export function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }
export function lerp(a, b, t) { return a + (b - a) * t; }
