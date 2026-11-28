// The HUD is plain DOM over the canvas: score, sky-gem pips, gravity arrow,
// gravity-energy meter, the five-slot block palette and the end screens.

import { BLOCK_INFO, CONFIG, PALETTE } from './config.js';

const $ = (id) => document.getElementById(id);

export class Hud {
  constructor({ onSelect } = {}) {
    this.onSelect = onSelect;
    this.el = {
      hud: $('hud'),
      title: $('title-screen'),
      pause: $('pause-screen'),
      lose: $('lose-screen'),
      win: $('win-screen'),
      score: $('score-value'),
      gems: $('gem-value'),
      pips: $('gem-pips'),
      energy: $('energy-value'),
      energyFill: $('energy-fill'),
      energyCard: document.querySelector('.energy-card'),
      energyNote: $('energy-note'),
      gravityCard: $('gravity-card'),
      gravityLabel: $('gravity-label'),
      palette: $('palette'),
      toast: $('toast'),
      titleBlocks: $('title-blocks'),
      loseScore: $('lose-score'),
      loseGems: $('lose-gems'),
      loseMined: $('lose-mined'),
      winScore: $('win-score'),
      winGems: $('win-gems'),
      winMined: $('win-mined'),
      winGravity: $('win-gravity'),
    };
    this.cache = {};
    this.toastTimer = null;
    this.slots = [];
    this.pips = [];
    this.buildPalette();
    this.buildPips();
  }

  buildPalette() {
    PALETTE.forEach((blockId, index) => {
      const info = BLOCK_INFO[blockId];
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'palette-slot';
      button.dataset.slot = String(index);
      button.title = `${index + 1}: ${info.name}`;
      button.innerHTML = `
        <span class="slot-key">${index + 1}</span>
        <span class="slot-swatch" style="--swatch:${info.swatch}"></span>
        <span class="slot-name">${info.name}</span>
      `;
      button.addEventListener('click', (event) => {
        event.stopPropagation();
        this.onSelect?.(index);
      });
      this.el.palette.append(button);
      this.slots.push(button);
    });
  }

  buildPips() {
    for (let i = 0; i < CONFIG.GEM_COUNT; i++) {
      const pip = document.createElement('i');
      this.el.pips.append(pip);
      this.pips.push(pip);
    }
  }

  setSelected(index) {
    this.slots.forEach((slot, i) => slot.classList.toggle('selected', i === index));
  }

  setTitleStats(blocks, gems) {
    this.el.titleBlocks.textContent = blocks.toLocaleString('en-US');
    if (gems) this.el.gems.textContent = String(gems);
  }

  showTitle() {
    this.el.title.classList.remove('hidden');
    this.el.hud.classList.add('hidden');
    this.hideEndScreens();
    this.el.pause.classList.add('hidden');
  }

  showPlaying() {
    this.el.title.classList.add('hidden');
    this.el.hud.classList.remove('hidden');
    this.hideEndScreens();
    this.el.pause.classList.add('hidden');
    this.setPaused(false);
  }

  setPaused(paused) {
    this.el.pause.classList.toggle('hidden', !paused);
  }

  hideEndScreens() {
    this.el.lose.classList.add('hidden');
    this.el.win.classList.add('hidden');
  }

  showLose({ score, gems, mined }) {
    this.el.loseScore.textContent = score.toLocaleString('en-US');
    this.el.loseGems.textContent = `${gems}/${CONFIG.GEM_COUNT}`;
    this.el.loseMined.textContent = String(mined);
    this.el.lose.classList.remove('hidden');
  }

  showWin({ score, gems, mined, flips }) {
    this.el.winScore.textContent = score.toLocaleString('en-US');
    this.el.winGems.textContent = `${gems}`;
    this.el.winMined.textContent = String(mined);
    this.el.winGravity.textContent = String(flips);
    this.el.win.classList.remove('hidden');
  }

  update(state) {
    const scoreText = String(state.score);
    if (this.cache.score !== scoreText) {
      this.el.score.textContent = Number(scoreText).toLocaleString('en-US');
      this.cache.score = scoreText;
    }
    if (this.cache.gems !== state.gems) {
      this.el.gems.textContent = String(state.gems);
      this.pips.forEach((pip, i) => pip.classList.toggle('filled', i < state.gems));
      this.cache.gems = state.gems;
    }
    const energy = Math.max(0, Math.round(state.energy));
    if (this.cache.energy !== energy) {
      this.el.energy.textContent = String(energy);
      this.el.energyFill.style.width = `${energy}%`;
      this.el.energyCard.classList.toggle('low', energy < CONFIG.FLIP_COST);
      this.cache.energy = energy;
    }
    if (this.cache.low !== (energy < CONFIG.FLIP_COST) || this.cache.grounded !== state.grounded) {
      const low = energy < CONFIG.FLIP_COST;
      this.el.energyNote.textContent = low
        ? state.grounded
          ? 'LOW LIFT · RECHARGING · NEED 35'
          : 'LOW LIFT · LAND SOMEWHERE TO RECHARGE'
        : 'FLIP COSTS 35 · RECHARGES WHILE GROUNDED';
      this.cache.low = low;
      this.cache.grounded = state.grounded;
    }
    if (this.cache.gravity !== state.gravitySign) {
      const up = state.gravitySign < 0;
      this.el.gravityCard.classList.toggle('inverted', up);
      this.el.gravityLabel.textContent = up ? 'PULLING UP' : 'PULLING DOWN';
      this.cache.gravity = state.gravitySign;
    }
    if (this.cache.selected !== state.selected) {
      this.setSelected(state.selected);
      this.cache.selected = state.selected;
    }
  }

  toast(text, kind = '') {
    this.el.toast.textContent = text;
    this.el.toast.className = `toast show ${kind ? ` ${kind}` : ''}`.trim();
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.el.toast.classList.remove('show');
    }, 2200);
  }
}
