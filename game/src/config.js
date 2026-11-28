// UPFALL's tuning table: one place for world size, gravity, movement, the flip
// economy and scoring. Everything else reads from here.

export const CONFIG = Object.freeze({
  WORLD: Object.freeze({ width: 56, height: 80, depth: 56 }),
  SEED: 7,
  MIRROR_Y: 88,          // sky island is the ground island mirrored across y = 44
  ISLAND_RADIUS: 24,
  GROUND_BASE: 31,
  GRAVITY: 27,
  TERMINAL_VELOCITY: 38,
  WALK_SPEED: 5.7,
  AIR_SPEED: 4.2,
  GROUND_ACCEL: 13,
  AIR_ACCEL: 4.5,
  JUMP_SPEED: 9.6,
  PLAYER_RADIUS: 0.32,
  PLAYER_HALF_HEIGHT: 0.86,
  EYE_OFFSET: 0.58,
  REACH: 7.4,
  FLIP_COST: 35,
  ENERGY_MAX: 100,
  ENERGY_REGEN: 15,
  GEM_COUNT: 6,
  SCORE_GEM: 300,
  SCORE_MINE: 5,
  START_ENERGY: 100,
  FOG_COLOR: 0x241a38,
  FOG_DENSITY: 0.0072,
  MIN_LIFT: 35,
});

export const BLOCK = Object.freeze({
  AIR: 0,
  MEADOW: 1,
  STONE: 2,
  TIMBER: 3,
  EMBER: 4,
  PRISM: 5,
  SKY_MEADOW: 6,
  SKY_STONE: 7,
  GEM: 8,
  BEDROCK: 9,
});

// Per-face atlas tiles. The atlas is a 4x4 sheet of 128 px procedural tiles.
export const BLOCK_INFO = Object.freeze({
  [BLOCK.MEADOW]: Object.freeze({
    name: 'Meadow', top: 0, side: 2, bottom: 1, solid: true, breakable: true,
    swatch: '#6fc46f',
  }),
  [BLOCK.STONE]: Object.freeze({
    name: 'Slate', top: 3, side: 3, bottom: 3, solid: true, breakable: true,
    swatch: '#7b849c',
  }),
  [BLOCK.TIMBER]: Object.freeze({
    name: 'Amberwood', top: 4, side: 5, bottom: 4, solid: true, breakable: true,
    swatch: '#c08a52',
  }),
  [BLOCK.EMBER]: Object.freeze({
    name: 'Emberlight', top: 6, side: 6, bottom: 6, solid: true, breakable: true,
    swatch: '#ff8a4a', glow: true,
  }),
  [BLOCK.PRISM]: Object.freeze({
    name: 'Prism', top: 7, side: 7, bottom: 7, solid: true, breakable: true,
    swatch: '#9ee9f5', glow: false,
  }),
  [BLOCK.SKY_MEADOW]: Object.freeze({
    name: 'Sky Meadow', top: 1, side: 11, bottom: 10, solid: true, breakable: true,
    swatch: '#3fbfa8',
  }),
  [BLOCK.SKY_STONE]: Object.freeze({
    name: 'Voidstone', top: 12, side: 12, bottom: 12, solid: true, breakable: true,
    swatch: '#5b4380',
  }),
  [BLOCK.GEM]: Object.freeze({
    name: 'Sky Gem', top: 8, side: 8, bottom: 8, solid: true, breakable: true,
    swatch: '#ff6ad5', glow: true,
  }),
  [BLOCK.BEDROCK]: Object.freeze({
    name: 'Anchor Rock', top: 9, side: 9, bottom: 9, solid: true, breakable: false,
    swatch: '#2a2340',
  }),
});

export const PALETTE = Object.freeze([
  BLOCK.MEADOW,
  BLOCK.TIMBER,
  BLOCK.STONE,
  BLOCK.EMBER,
  BLOCK.PRISM,
]);

export const GEM_TARGET = CONFIG.GEM_COUNT;
