// Deterministic screenshot stages. The same generated world is dressed with a
// few real block edits, the player is placed in a real pose, and the normal
// HUD/screens are shown exactly as they are in play.

import { CONFIG, BLOCK, BLOCK_INFO } from './config.js';

const C = (CONFIG.WORLD.width - 1) / 2;

function top(world, x, z) {
  return world.topAt(Math.round(x), Math.round(z));
}

function fillLine(world, from, to, type) {
  const steps = Math.max(Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1]), Math.abs(to[2] - from[2]));
  for (let i = 0; i <= steps; i++) {
    const t = steps === 0 ? 0 : i / steps;
    world.set(
      Math.round(from[0] + (to[0] - from[0]) * t),
      Math.round(from[1] + (to[1] - from[1]) * t),
      Math.round(from[2] + (to[2] - from[2]) * t),
      type,
    );
  }
}

function carve(world, x, y, z, radius = 1, depth = 1) {
  for (let dx = -radius; dx <= radius; dx++) {
    for (let dz = -radius; dz <= radius; dz++) {
      for (let dy = 0; dy < depth; dy++) {
        if (Math.abs(dx) + Math.abs(dz) > radius + 1) continue;
        if (world.isBreakable(x + dx, y + dy, z + dz)) world.set(x + dx, y + dy, z + dz, BLOCK.AIR);
      }
    }
  }
}

function buildDock(game) {
  const world = game.world;
  const baseX = Math.round(C) - 1;
  const baseZ = Math.round(C) - 2;
  const surface = top(world, baseX, baseZ);
  if (surface < 0) return;

  // A little built sky-dock: amber deck, ember pylons, prism canopy.
  for (let dx = -3; dx <= 3; dx++) {
    for (let dz = -2; dz <= 2; dz++) {
      if (Math.abs(dx) === 3 && Math.abs(dz) === 2) continue;
      world.set(baseX + dx, surface + 1, baseZ + dz, BLOCK.TIMBER);
    }
  }
  for (const [dx, dz] of [[-3, -2], [3, -2], [-3, 2], [3, 2]]) {
    world.set(baseX + dx, surface + 2, baseZ + dz, BLOCK.EMBER);
    world.set(baseX + dx, surface + 3, baseZ + dz, BLOCK.EMBER);
    world.set(baseX + dx, surface + 4, baseZ + dz, BLOCK.PRISM);
  }
  fillLine(world, [baseX - 3, surface + 4, baseZ - 2], [baseX + 3, surface + 4, baseZ - 2], BLOCK.PRISM);
  fillLine(world, [baseX - 3, surface + 4, baseZ + 2], [baseX + 3, surface + 4, baseZ + 2], BLOCK.PRISM);
  for (let dx = -1; dx <= 1; dx++) {
    world.set(baseX + dx, surface + 5, baseZ, BLOCK.EMBER);
  }
  world.set(baseX, surface + 6, baseZ, BLOCK.PRISM);

  // A stair down to a freshly quarried pit beside the dock.
  for (let i = 0; i < 4; i++) {
    world.set(baseX - 5 - i, surface + 1 - i, baseZ + 4, i === 3 ? BLOCK.PRISM : BLOCK.STONE);
  }
  carve(world, baseX + 6, surface + 1, baseZ + 4, 2, 2);
  for (let i = 0; i < 3; i++) {
    world.set(baseX + 6, surface + i, baseZ - 4, BLOCK.PRISM);
  }
  world.set(baseX + 7, surface + 1, baseZ - 4, BLOCK.TIMBER);
}

function hideGems(game, indices) {
  for (const index of indices) {
    const gem = game.world.gems[index];
    if (!gem) continue;
    game.world.set(gem.x, gem.y, gem.z, BLOCK.AIR);
    game.world.gemKeys.delete(`${gem.x},${gem.y},${gem.z}`);
  }
}

function stageTitle(game) {
  game.state = 'title';
  game.selectedIndex = 0;
  game.stats = { gems: 0, mined: 0, flips: 0, score: 0 };
  game.hud.showTitle();
  game.hud.setTitleStats(game.world.blockCount, 0);
  game.renderer.setHighlight(null);
  const position = new THREE.Vector3(C + 58, 37, C + 43);
  const target = new THREE.Vector3(C - 13, 44, C - 5);
  game.titlePose = { position, target };
  game.renderer.setFreeCamera(position, target);
  game.renderer.camera.position.x += Math.sin(game.time) * 0.4;
  game.titleLocked = true;
}

function stageGround(game) {
  game.state = 'playing';
  game.paused = false;
  game.hud.showPlaying();
  game.hud.setSelected(0);
  game.stats = { gems: 2, mined: 18, flips: 1, score: 2 * CONFIG.SCORE_GEM + 18 * CONFIG.SCORE_MINE };
  hideGems(game, [4, 5]);

  const x = Math.round(C) + 7.5;
  const z = Math.round(C) + 15;
  const surface = top(game.world, x, z);
  game.player.spawnGround(game.world, { x, z, top: surface });
  game.player.energy = 82;
  game.player.lookAt(C - 9, surface + 6.5, C - 6);
  game.player.pitch += 0.02;

  const px = Math.round(x);
  const pz = Math.round(z);
  carve(game.world, px - 5, surface - 1, pz - 7, 1, 2);
  fillLine(game.world, [px - 10, surface + 1, pz - 3], [px - 10, surface + 3, pz - 3], BLOCK.TIMBER);
  game.world.set(px - 10, surface + 4, pz - 3, BLOCK.PRISM);
  game.world.set(px - 11, surface + 1, pz - 3, BLOCK.EMBER);
  game.world.set(px - 6, surface + 1, pz - 11, BLOCK.PRISM);
  game.world.set(px - 6, surface + 2, pz - 11, BLOCK.PRISM);
  game.renderer.buildAll(game.world);
  game.player.lookAt(C - 9, surface + 6.5, C - 6);
  game.player.pitch += 0.02;
  game.syncCamera();
}

function stageSky(game) {
  game.state = 'playing';
  game.paused = false;
  game.hud.showPlaying();
  game.hud.setSelected(4);
  game.stats = { gems: 3, mined: 26, flips: 5, score: 3 * CONFIG.SCORE_GEM + 26 * CONFIG.SCORE_MINE };
  hideGems(game, [0, 1, 5]);

  const x = Math.round(C) + 15;
  const z = Math.round(C) + 9;
  game.player.spawnSky(game.world, x, z);
  game.player.energy = 58;
  game.player.pitch = 0.16;
  game.player.yaw = 1.9;
  game.player.lookAt(C + 45, CONFIG.GROUND_BASE + 12, C + 28);
  game.player.pitch *= 0.5;
  game.syncCamera();
}

function stageBuild(game) {
  game.state = 'playing';
  game.paused = false;
  game.hud.showPlaying();
  game.hud.setSelected(3);
  game.stats = { gems: 4, mined: 43, flips: 3, score: 4 * CONFIG.SCORE_GEM + 43 * CONFIG.SCORE_MINE };
  hideGems(game, [0, 1, 2, 3]);

  buildDock(game);

  const x = Math.round(C) - 6.5;
  const z = Math.round(C) + 9;
  const surface = top(game.world, x, z);
  game.player.spawnGround(game.world, { x, z, top: surface });
  game.player.energy = 64;
  game.player.lookAt(C, surface + 4.4, C - 1);
  game.player.pitch -= 0.04;
  game.renderer.buildAll(game.world);
  game.player.lookAt(C, surface + 4.4, C - 1);
  game.syncCamera();
}

export const SHOT_NAMES = ['title', 'ground', 'sky', 'build'];

export function stageShot(game, name) {
  switch (name) {
    case 'title':
      stageTitle(game);
      break;
    case 'sky':
      stageSky(game);
      break;
    case 'build':
      stageBuild(game);
      break;
    case 'ground':
    default:
      stageGround(game);
      break;
  }
  game.updateHud(true);
}
