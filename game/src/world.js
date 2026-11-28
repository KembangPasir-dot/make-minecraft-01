// UPFALL's world: a voxel island and its exact inverted mirror hanging in the
// sky, both generated from a seed, plus the six gems hidden between them.

import { CONFIG, BLOCK, BLOCK_INFO } from './config.js';

const W = CONFIG.WORLD.width;
const H = CONFIG.WORLD.height;
const D = CONFIG.WORLD.depth;

function clamp(value, lo, hi) {
  return value < lo ? lo : value > hi ? hi : value;
}

export class World {
  constructor(seed = CONFIG.SEED) {
    this.seed = seed;
    this.width = W;
    this.height = H;
    this.depth = D;
    this.data = new Uint8Array(W * H * D);
    this.groundTop = new Int16Array(W * D).fill(-1);
    this.gems = [];
    this.gemKeys = new Set();
    this.blockCount = 0;
    this.generate();
  }

  index(x, y, z) {
    return x + z * W + y * W * D;
  }

  inBounds(x, y, z) {
    return x >= 0 && y >= 0 && z >= 0 && x < W && y < H && z < D;
  }

  get(x, y, z) {
    if (!this.inBounds(x, y, z)) return BLOCK.AIR;
    return this.data[this.index(x, y, z)];
  }

  set(x, y, z, type) {
    if (!this.inBounds(x, y, z)) return false;
    const i = this.index(x, y, z);
    if (this.data[i] === type) return false;
    this.data[i] = type;
    this.blockCount += type === BLOCK.AIR ? -1 : 1;
    return true;
  }

  isSolid(x, y, z) {
    return BLOCK_INFO[this.get(x, y, z)]?.solid === true;
  }

  isBreakable(x, y, z) {
    const info = BLOCK_INFO[this.get(x, y, z)];
    return Boolean(info && info.breakable);
  }

  terrainNoise(x, z) {
    const s = this.seed * 0.71;
    return (
      Math.sin(x * 0.23 + s) * 1.55 +
      Math.cos(z * 0.19 - s * 0.6) * 1.35 +
      Math.sin((x + z) * 0.11 + 1.7) * 1.05 +
      Math.cos((x - z) * 0.31) * 0.55
    );
  }

  generate() {
    const C = (W - 1) / 2;
    const R = CONFIG.ISLAND_RADIUS;
    const base = CONFIG.GROUND_BASE;

    for (let x = 1; x < W - 1; x++) {
      for (let z = 1; z < D - 1; z++) {
        const dx = x - C;
        const dz = z - C;
        const dist = Math.hypot(dx, dz);
        const angle = Math.atan2(dz, dx);
        const radius =
          R +
          Math.sin(angle * 3 + this.seed * 0.8) * 2.4 +
          Math.sin(angle * 5 - this.seed * 1.3) * 1.5 +
          Math.cos(angle * 8 + 2.1) * 0.8;
        if (dist > radius) continue;

        const edge = clamp(1 - dist / radius, 0, 1);
        const hills = this.terrainNoise(x, z);
        const top = Math.round(
          base + hills * (0.35 + 0.75 * edge) - (1 - edge) * 3.2,
        );
        const depth = 2 + Math.round(2.0 * Math.pow(edge, 0.72));
        this.groundTop[x + z * W] = top;

        for (let k = 0; k < depth; k++) {
          const y = top - k;
          let type = BLOCK.STONE;
          if (k === 0) type = BLOCK.MEADOW;
          else if (k === depth - 1) type = BLOCK.BEDROCK;
          this.set(x, y, z, type);

          const mirrorY = CONFIG.MIRROR_Y - y;
          let skyType = BLOCK.SKY_STONE;
          if (k === 0) skyType = BLOCK.SKY_MEADOW;
          this.set(x, mirrorY, z, skyType);
        }
      }
    }

    this.decorateIslands(C, R);
    this.placeFloatingShards(C);
    this.placeGems(C);
    this.recount();
  }

  decorateIslands(C, R) {
    const spires = [
      [-13, -5, 4], [-9, 10, 3], [7, -13, 5], [13, 7, 3], [0, 16, 4], [-16, 4, 3],
    ];
    for (const [ox, oz, height] of spires) {
      const x = Math.round(C + ox);
      const z = Math.round(C + oz);
      const top = this.topAt(x, z);
      if (top < 0) continue;
      for (let k = 1; k <= height; k++) {
        this.set(x, top + k, z, k === height ? BLOCK.PRISM : BLOCK.TIMBER);
      }
      this.set(x + 1, top + 1, z, BLOCK.TIMBER);
      this.set(x - 1, top + 1, z, BLOCK.TIMBER);
    }

    const vents = [[-6, -11], [12, -2], [4, 13], [-14, 9]];
    for (const [ox, oz] of vents) {
      const x = Math.round(C + ox);
      const z = Math.round(C + oz);
      const top = this.topAt(x, z);
      if (top < 0) continue;
      this.set(x, top, z, BLOCK.EMBER);
      this.set(x, top + 1, z, BLOCK.EMBER);
      this.set(x + 1, top, z, BLOCK.PRISM);
      this.set(x - 1, top, z, BLOCK.STONE);
    }

    const shards = [[-18, -9], [-2, -17], [17, 3], [9, 16], [-11, -14], [19, -8]];
    for (const [ox, oz] of shards) {
      const x = Math.round(C + ox);
      const z = Math.round(C + oz);
      const top = this.topAt(x, z);
      if (top < 0) continue;
      this.set(x, top + 1, z, BLOCK.PRISM);
      if ((x + z + this.seed) % 2 === 0) this.set(x, top + 2, z, BLOCK.PRISM);
    }

    // Stalactites and glowing knots on the underside of the sky island.
    const hangs = [[-8, -8], [-3, 6], [10, 9], [14, -6], [-15, -2], [5, -15], [16, 12], [-12, 13]];
    for (const [ox, oz] of hangs) {
      const x = Math.round(C + ox);
      const z = Math.round(C + oz);
      const top = this.topAt(x, z);
      if (top < 0) continue;
      const skyY = CONFIG.MIRROR_Y - top;
      const length = 1 + ((x * 7 + z * 3 + this.seed) % 3);
      for (let k = 1; k <= length; k++) {
        this.set(x, skyY - k, z, k === length ? BLOCK.PRISM : BLOCK.SKY_STONE);
      }
      if ((x + z) % 3 === 0) this.set(x + 1, skyY - 1, z + 1, BLOCK.EMBER);
    }
  }

  placeFloatingShards(C) {
    const shards = [
      [0.4, 31, 48, 3], [1.35, 33, 44, 2], [2.25, 30, 50, 4],
      [3.2, 34, 46, 2], [4.1, 32, 43, 3], [5.05, 31, 49, 2], [5.8, 34, 45, 3],
    ];
    for (const [angle, radius, height, size] of shards) {
      const cx = Math.round(C + Math.cos(angle) * radius);
      const cz = Math.round(C + Math.sin(angle) * radius);
      for (let i = 0; i < size; i++) {
        this.set(cx + (i % 2), height + Math.floor(i / 2), cz + (i % 3 === 0 ? 1 : 0), BLOCK.SKY_STONE);
      }
      this.set(cx, height + Math.ceil(size / 2), cz, BLOCK.PRISM);
    }
  }

  placeGems(C) {
    const groundGems = [[-7, 8], [9, -7]];
    const skyEmbedded = [[7, 8], [-9, 7]];
    const skyHanging = [[-2, 10], [12, 4]];

    const addGem = (x, y, z) => {
      if (!this.inBounds(x, y, z)) return;
      this.set(x, y, z, BLOCK.GEM);
      const key = `${x},${y},${z}`;
      if (this.gemKeys.has(key)) return;
      this.gemKeys.add(key);
      this.gems.push({ x, y, z });
    };

    for (const [ox, oz] of groundGems) {
      const x = Math.round(C + ox);
      const z = Math.round(C + oz);
      const top = this.topAt(x, z);
      if (top < 0) continue;
      addGem(x, top + 1, z);
      this.set(x + 1, top, z, BLOCK.EMBER);
      this.set(x - 1, top, z, BLOCK.PRISM);
    }

    for (const [ox, oz] of skyEmbedded) {
      const x = Math.round(C + ox);
      const z = Math.round(C + oz);
      const top = this.topAt(x, z);
      if (top < 0) continue;
      addGem(x, CONFIG.MIRROR_Y - top, z);
    }

    for (const [ox, oz] of skyHanging) {
      const x = Math.round(C + ox);
      const z = Math.round(C + oz);
      const top = this.topAt(x, z);
      if (top < 0) continue;
      addGem(x, CONFIG.MIRROR_Y - top - 1, z);
    }
  }

  recount() {
    let count = 0;
    for (let i = 0; i < this.data.length; i++) if (this.data[i] !== BLOCK.AIR) count++;
    this.blockCount = count;
  }

  topAt(x, z) {
    if (x < 0 || z < 0 || x >= W || z >= D) return -1;
    return this.groundTop[x + z * W];
  }

  /** Lowest solid block of the sky island at this column (its walkable ceiling). */
  ceilingAt(x, z) {
    const top = this.topAt(x, z);
    return top < 0 ? -1 : CONFIG.MIRROR_Y - top;
  }

  findSpawn() {
    const C = (W - 1) / 2;
    for (let r = 0; r < 12; r++) {
      for (const [ox, oz] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2], [3, 3], [-3, -3]]) {
        const x = Math.round(C + ox + (r % 3));
        const z = Math.round(C + oz + (r % 4));
        const top = this.topAt(x, z);
        if (top > 0 && this.get(x, top + 1, z) === BLOCK.AIR && this.get(x, top + 2, z) === BLOCK.AIR) {
          return { x: x + 0.5, z: z + 0.5, top };
        }
      }
    }
    return { x: C + 0.5, z: C + 0.5, top: CONFIG.GROUND_BASE };
  }

  raycast(origin, direction, maxDistance = CONFIG.REACH) {
    let x = Math.floor(origin.x);
    let y = Math.floor(origin.y);
    let z = Math.floor(origin.z);
    const dx = direction.x;
    const dy = direction.y;
    const dz = direction.z;
    const stepX = dx > 0 ? 1 : -1;
    const stepY = dy > 0 ? 1 : -1;
    const stepZ = dz > 0 ? 1 : -1;
    const tDeltaX = dx === 0 ? Infinity : Math.abs(1 / dx);
    const tDeltaY = dy === 0 ? Infinity : Math.abs(1 / dy);
    const tDeltaZ = dz === 0 ? Infinity : Math.abs(1 / dz);
    let tMaxX = dx === 0 ? Infinity : (dx > 0 ? x + 1 - origin.x : origin.x - x) * tDeltaX;
    let tMaxY = dy === 0 ? Infinity : (dy > 0 ? y + 1 - origin.y : origin.y - y) * tDeltaY;
    let tMaxZ = dz === 0 ? Infinity : (dz > 0 ? z + 1 - origin.z : origin.z - z) * tDeltaZ;

    let normal = { x: 0, y: 0, z: 0 };
    let distance = 0;

    while (distance <= maxDistance) {
      if (this.isSolid(x, y, z)) {
        return { x, y, z, normal, distance, block: this.get(x, y, z) };
      }
      if (tMaxX < tMaxY && tMaxX < tMaxZ) {
        x += stepX;
        distance = tMaxX;
        tMaxX += tDeltaX;
        normal = { x: -stepX, y: 0, z: 0 };
      } else if (tMaxY < tMaxZ) {
        y += stepY;
        distance = tMaxY;
        tMaxY += tDeltaY;
        normal = { x: 0, y: -stepY, z: 0 };
      } else {
        z += stepZ;
        distance = tMaxZ;
        tMaxZ += tDeltaZ;
        normal = { x: 0, y: 0, z: -stepZ };
      }
      if (y < 0 || y >= H) break;
    }
    return null;
  }

  /** True when a block could be placed without trapping the player's box. */
  boxIntersectsBlock(center, halfHeight, radius, bx, by, bz) {
    return (
      center.x + radius > bx && center.x - radius < bx + 1 &&
      center.y + halfHeight > by && center.y - halfHeight < by + 1 &&
      center.z + radius > bz && center.z - radius < bz + 1
    );
  }
}
