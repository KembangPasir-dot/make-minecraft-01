// UPFALL's conductor: builds the world, owns the run, routes input and keeps
// the HUD, screen states and render loop in step.

import { CONFIG, BLOCK, BLOCK_INFO, PALETTE } from './config.js';
import { World } from './world.js';
import { Player } from './player.js';
import { Input } from './input.js';
import { Renderer } from './render.js';
import { Hud } from './hud.js';
import { Sound } from './audio.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number.parseInt(params.get('seed') ?? '', 10) || CONFIG.SEED;
const C = (CONFIG.WORLD.width - 1) / 2;

class Game {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.world = new World(seed);
    this.renderer = new Renderer(this.canvas);
    this.player = new Player(this.world);
    this.sound = new Sound();
    this.hud = new Hud({ onSelect: (index) => this.select(index) });
    this.selectedIndex = 0;
    this.stats = { gems: 0, mined: 0, flips: 0, score: 0 };
    this.state = 'title';
    this.paused = false;
    this.time = 0;
    this.last = performance.now();
    this.mineCooldown = 0;
    this.hudAccumulator = 0;
    this.currentHit = null;
    this.shotMode = Boolean(shotName);
    this.titlePose = null;
    this.titleLocked = false;
    this.pendingWin = 0;

    this.input = new Input(this.canvas, {
      onFlip: () => this.flip(),
      onRestart: () => this.handleRestart(),
      onPrimary: () => this.handlePrimary(),
      onPlace: () => this.handlePlace(),
      onSelect: (index) => this.select(index),
      onScroll: (direction) => this.cycleSelection(direction),
      onMute: () => this.toggleMute(),
      onEnter: () => {
        if (this.state === 'title') this.start();
        else if (this.paused) this.resume();
      },
      onLockChange: (locked, hasLocked) => {
        if (!locked && hasLocked && this.state === 'playing' && !this.shotMode) {
          this.setPaused(true);
        }
      },
    });

    this.renderer.buildAll(this.world);
    const spawn = this.world.findSpawn();
    this.player.spawnGround(this.world, spawn);
    this.hud.setTitleStats(this.world.blockCount, 0);
    this.hud.setSelected(0);
    this.hud.showTitle();
    this.bindUi();
    this.updateTitleCamera(0);

    if (this.shotMode) {
      stageShot(this, shotName);
      this.updateHud(true);
      setTimeout(() => this.finishShot(), 120);
    }

    window.__upfall = {
      game: this,
      get state() { return window.__upfall.game.state; },
      get gravity() { return window.__upfall.game.player.gravitySign; },
      get gems() { return window.__upfall.game.stats.gems; },
      get score() { return window.__upfall.game.stats.score; },
    };
    window.__shotReady = false;

    requestAnimationFrame((now) => this.frame(now));
  }

  bindUi() {
    document.getElementById('start-button').addEventListener('click', (event) => {
      event.stopPropagation();
      this.start();
    });
    document.getElementById('title-screen').addEventListener('click', (event) => {
      if (event.target.closest('button')) return;
      this.start();
    });
    document.getElementById('resume-button').addEventListener('click', (event) => {
      event.stopPropagation();
      this.resume();
    });
    document.getElementById('lose-restart').addEventListener('click', () => this.restart());
    document.getElementById('win-restart').addEventListener('click', () => this.restart());
    this.canvas.addEventListener('click', () => {
      if (this.paused) this.resume();
      else if (this.state === 'playing' && !this.shotMode && !this.input.locked) this.input.requestLock();
    });
  }

  start() {
    if (this.state !== 'title') return;
    this.sound.ensure();
    this.sound.resume();
    this.sound.startAmbient();
    this.sound.click();
    this.state = 'playing';
    this.paused = false;
    this.stats = { gems: 0, mined: 0, flips: 0, score: 0 };
    this.selectedIndex = 0;
    this.player.spawnGround(this.world, this.world.findSpawn());
    this.player.energy = CONFIG.START_ENERGY;
    this.hud.showPlaying();
    this.hud.setSelected(0);
    this.hud.update(this.hudState());
    this.hud.toast('SIX SKY-GEMS · PRESS G TO FALL UP');
    this.syncCamera();
    if (!this.shotMode) this.input.requestLock();
  }

  restart() {
    this.world = new World(seed);
    this.player.world = this.world;
    this.stats = { gems: 0, mined: 0, flips: 0, score: 0 };
    this.selectedIndex = 0;
    this.pendingWin = 0;
    this.mineCooldown = 0;
    this.player.spawnGround(this.world, this.world.findSpawn());
    this.player.energy = CONFIG.START_ENERGY;
    this.state = 'playing';
    this.paused = false;
    this.renderer.buildAll(this.world);
    this.renderer.setHighlight(null);
    this.renderer.outline.visible = false;
    this.hud.showPlaying();
    this.hud.setSelected(0);
    this.hud.toast('FRESH ISLANDS · SIX GEMS AWAIT');
    this.syncCamera();
    this.updateHud(true);
    if (!this.shotMode) this.input.requestLock();
  }

  handleRestart() {
    if (this.state === 'title') this.start();
    else this.restart();
  }

  setPaused(paused) {
    if (this.state !== 'playing') return;
    this.paused = paused;
    this.hud.setPaused(paused);
  }

  resume() {
    this.hud.setPaused(false);
    this.paused = false;
    this.sound.resume();
    if (!this.shotMode) this.input.requestLock();
  }

  updateTitleCamera(time) {
    if (!this.titlePose) {
      this.titlePose = {
        position: new THREE.Vector3(C + 58, 37, C + 43),
        target: new THREE.Vector3(C - 13, 44, C - 5),
      };
    }
    if (this.shotMode && this.titleLocked) return;
    const pos = this.titlePose.position.clone();
    const target = this.titlePose.target.clone();
    if (!this.shotMode) {
      pos.y += Math.sin(time * 0.4) * 0.6;
      const angle = Math.sin(time * 0.055) * 0.1;
      const dx = pos.x - C;
      const dz = pos.z - C;
      const ca = Math.cos(angle);
      const sa = Math.sin(angle);
      pos.x = C + dx * ca - dz * sa;
      pos.z = C + dx * sa + dz * ca;
    }
    this.renderer.setFreeCamera(pos, target);
  }

  syncCamera() {
    this.renderer.updateCamera(this.player);
    this.updateHit();
  }

  updateHit() {
    if (this.state !== 'playing') {
      this.currentHit = null;
      this.renderer.setHighlight(null);
      return;
    }
    const direction = this.renderer.camera.getWorldDirection(new THREE.Vector3());
    this.currentHit = this.world.raycast(this.renderer.camera.position, direction, CONFIG.REACH);
    if (this.currentHit && BLOCK_INFO[this.currentHit.block]?.breakable) {
      this.renderer.setHighlight(this.currentHit);
    } else {
      this.renderer.setHighlight(null);
    }
  }

  handlePrimary() {
    if (this.state !== 'playing' || this.paused) return;
    this.syncCamera();
    this.breakBlock();
  }

  breakBlock() {
    if (!this.currentHit || this.time < this.mineCooldown) return;
    const hit = this.currentHit;
    const info = BLOCK_INFO[hit.block];
    if (!info) return;
    if (!info.breakable) {
      this.sound.deny();
      this.hud.toast('ANCHOR ROCK HOLDS THE ISLAND TOGETHER', 'warn');
      this.mineCooldown = this.time + 0.35;
      return;
    }

    const wasGem = hit.block === BLOCK.GEM;
    this.world.set(hit.x, hit.y, hit.z, BLOCK.AIR);
    this.renderer.rebuildAt(this.world, hit.x, hit.z);
    this.stats.mined += 1;
    this.mineCooldown = this.time + 0.16;

    if (wasGem) {
      this.stats.gems += 1;
      this.sound.gem();
      this.renderer.spawnBurst(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, '#ff6ad5', 34, 4.5);
      this.renderer.spawnBurst(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, '#8dfff0', 18, 3.5);
      this.hud.toast(`SKY-GEM RECOVERED · ${this.stats.gems} / ${CONFIG.GEM_COUNT}`, 'gem');
      if (this.stats.gems >= CONFIG.GEM_COUNT) {
        this.pendingWin = 0.45;
      }
    } else {
      this.sound.mine(info.name);
      this.renderer.spawnBurst(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, info.swatch, 14, 2.6);
    }

    this.updateScore();
    this.updateHud(true);
  }

  handlePlace() {
    if (this.state !== 'playing' || this.paused) return;
    this.syncCamera();
    if (!this.currentHit) return;
    const hit = this.currentHit;
    const tx = hit.x + hit.normal.x;
    const ty = hit.y + hit.normal.y;
    const tz = hit.z + hit.normal.z;
    if (!this.world.inBounds(tx, ty, tz)) return;
    if (this.world.get(tx, ty, tz) !== BLOCK.AIR) return;
    if (this.player.intersectsBlock(tx, ty, tz)) {
      this.sound.deny();
      this.hud.toast('NO ROOM TO PLACE THAT', 'warn');
      return;
    }
    const block = PALETTE[this.selectedIndex];
    this.world.set(tx, ty, tz, block);
    this.renderer.rebuildAt(this.world, tx, tz);
    this.renderer.spawnBurst(tx + 0.5, ty + 0.5, tz + 0.5, BLOCK_INFO[block].swatch, 8, 1.8);
    this.sound.place();
    this.updateHit();
  }

  flip() {
    if (this.state !== 'playing' || this.paused) return;
    if (this.player.flip()) {
      this.stats.flips += 1;
      this.sound.flip(true);
      this.hud.toast(
        this.player.gravitySign < 0 ? 'GRAVITY INVERTED · THE SKY IS THE FLOOR' : 'GRAVITY NORMAL · FALL DOWN',
      );
    } else {
      this.sound.flip(false);
      this.hud.toast('NOT ENOUGH LIFT · LAND TO RECHARGE', 'warn');
    }
    this.updateHud(true);
  }

  select(index) {
    const next = Math.max(0, Math.min(PALETTE.length - 1, index));
    if (next === this.selectedIndex) return;
    this.selectedIndex = next;
    this.hud.setSelected(next);
    this.hud.update(this.hudState());
    if (this.state === 'playing' && !this.shotMode) {
      this.sound.select();
    }
  }

  cycleSelection(direction) {
    const next = (this.selectedIndex + direction + PALETTE.length) % PALETTE.length;
    this.select(next);
  }

  toggleMute() {
    const muted = this.sound.toggleMute();
    this.hud.toast(muted ? 'SOUND OFF' : 'SOUND ON');
  }

  updateScore() {
    this.stats.score = this.stats.gems * CONFIG.SCORE_GEM + this.stats.mined * CONFIG.SCORE_MINE;
  }

  hudState() {
    return {
      score: this.stats.score,
      gems: this.stats.gems,
      energy: this.player.energy,
      gravitySign: this.player.gravitySign,
      selected: this.selectedIndex,
      grounded: this.player.grounded,
    };
  }

  updateHud(force = false) {
    if (force) this.hudAccumulator = 1;
    if (this.hudAccumulator < 0.05) return;
    this.hudAccumulator = 0;
    this.hud.update(this.hudState());
  }

  goLose() {
    if (this.state !== 'playing') return;
    this.state = 'lost';
    this.updateScore();
    this.hud.showLose(this.stats);
    this.hud.setPaused(false);
    this.renderer.setHighlight(null);
    this.sound.fail();
    this.input.releaseLock();
    this.input.primaryHeld = false;
  }

  goWin() {
    if (this.state !== 'playing') return;
    this.state = 'won';
    this.updateScore();
    this.hud.showWin(this.stats);
    this.hud.setPaused(false);
    this.renderer.setHighlight(null);
    this.sound.win();
    this.input.releaseLock();
    this.input.primaryHeld = false;
    for (let i = 0; i < 5; i++) {
      this.renderer.spawnBurst(
        this.player.pos.x + (Math.random() - 0.5) * 3,
        this.player.pos.y + (Math.random() - 0.5) * 2,
        this.player.pos.z + (Math.random() - 0.5) * 3,
        i % 2 ? '#ffd479' : '#ff6ad5',
        30,
        5,
      );
    }
  }

  update(dt) {
    this.hudAccumulator += dt;

    if (this.state === 'title') {
      this.updateTitleCamera(this.time);
      if (this.pendingWin > 0) this.pendingWin = 0;
      return;
    }

    if (this.state === 'playing' && !this.paused) {
      this.player.update(dt, this.world, this.input);
      if (!this.player.alive) {
        this.goLose();
      } else {
        this.renderer.updateCamera(this.player);
        this.updateHit();
        if (this.input.primaryHeld && this.time >= this.mineCooldown) {
          this.breakBlock();
        }
        if (this.stats.gems >= CONFIG.GEM_COUNT) {
          this.pendingWin -= dt;
          if (this.pendingWin <= 0) this.goWin();
        }
      }
      this.updateHud();
      if (this.player.grounded && Math.abs(this.player.landedSpeed) > 14 && !this.player.landedSound) {
        this.sound.land(this.player.landedSpeed);
        this.player.landedSound = true;
      }
      if (!this.player.grounded) this.player.landedSound = false;
    }
  }

  finishShot() {
    this.updateHud(true);
    if (this.state === 'title') this.updateTitleCamera(this.time);
    else this.syncCamera();
    this.renderer.render(this.time);
    requestAnimationFrame(() => {
      if (this.state === 'title') this.updateTitleCamera(this.time);
      else this.syncCamera();
      this.renderer.render(this.time);
      window.__shotReady = true;
    });
  }

  frame(now) {
    const dt = Math.min(0.05, Math.max(0.0001, (now - this.last) / 1000));
    this.last = now;
    this.time += dt;

    this.update(dt);
    if (this.state !== 'title') this.renderer.updateCamera(this.player);
    this.renderer.updateParticles(dt, this.player.gravitySign);
    this.renderer.render(this.time);

    requestAnimationFrame((next) => this.frame(next));
  }
}

function boot() {
  try {
    new Game();
  } catch (error) {
    const title = document.getElementById('title-screen');
    if (title) {
      title.classList.remove('hidden');
      const content = title.querySelector('.title-content');
      if (content) {
        const notice = document.createElement('div');
        notice.style.cssText = 'margin-top:24px;font-family:monospace;font-size:12px;color:#ff9b9b;';
        notice.textContent = `UPFALL could not start WebGL: ${error.message}`;
        content.append(notice);
      }
    }
  }
}

boot();
