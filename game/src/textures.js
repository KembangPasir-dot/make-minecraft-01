// Every surface in UPFALL is painted here: one 4x4 canvas atlas of tiny
// procedural tiles, plus the soft disc used for the sun. No image files.

const TILE = 128;
const GRID = 4;

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function speckle(ctx, rand, colors, count, min = 4, max = 10) {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
    const size = min + Math.floor(rand() * (max - min + 1));
    ctx.fillRect(Math.floor(rand() * (TILE - size)), Math.floor(rand() * (TILE - size)), size, size);
  }
}

function paintMeadowTop(ctx, rand) {
  ctx.fillStyle = '#5fae63';
  ctx.fillRect(0, 0, TILE, TILE);
  speckle(ctx, rand, ['#4d9452', '#71bf6d', '#68b966', '#528f55'], 46, 4, 14);
  for (let i = 0; i < 34; i++) {
    const x = Math.floor(rand() * TILE);
    const y = Math.floor(rand() * TILE);
    ctx.fillStyle = rand() > 0.5 ? '#8bd47c' : '#3f8148';
    ctx.fillRect(x, y, 3, 8 + Math.floor(rand() * 10));
  }
  for (let i = 0; i < 7; i++) {
    const x = 8 + Math.floor(rand() * (TILE - 16));
    const y = 8 + Math.floor(rand() * (TILE - 16));
    ctx.fillStyle = '#f4e6a4';
    ctx.fillRect(x, y, 6, 6);
    ctx.fillStyle = '#ffd36e';
    ctx.fillRect(x + 4, y + 4, 4, 4);
  }
}

function paintDirt(ctx, rand) {
  ctx.fillStyle = '#7b5237';
  ctx.fillRect(0, 0, TILE, TILE);
  speckle(ctx, rand, ['#694429', '#8b6144', '#94694a', '#5c3a23'], 42, 5, 16);
  speckle(ctx, rand, ['#a89a88', '#8d8072'], 7, 4, 8);
  for (let i = 0; i < 6; i++) {
    ctx.strokeStyle = 'rgba(60,36,20,.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    const x = rand() * TILE;
    ctx.moveTo(x, rand() * TILE);
    ctx.lineTo(x + 10 - rand() * 20, 20 + rand() * 100);
    ctx.stroke();
  }
}

function paintGrassSide(ctx, rand) {
  paintDirt(ctx, rand);
  ctx.fillStyle = '#4f9555';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(TILE, 0);
  ctx.lineTo(TILE, 24);
  for (let x = TILE; x >= 0; x -= 8) {
    ctx.lineTo(x, 24 + Math.sin(x * 0.23) * 7 + rand() * 10);
  }
  ctx.closePath();
  ctx.fill();
  speckle(ctx, rand, ['#65b268', '#4a8d50', '#78c574'], 22, 4, 10);
  for (let i = 0; i < 12; i++) {
    const x = rand() * TILE;
    ctx.fillStyle = '#3f7c46';
    ctx.fillRect(x, 28 + rand() * 22, 3, 8 + rand() * 16);
  }
}

function paintStone(ctx, rand) {
  ctx.fillStyle = '#69728a';
  ctx.fillRect(0, 0, TILE, TILE);
  speckle(ctx, rand, ['#5c647b', '#77819a', '#828ca4', '#565e73'], 34, 8, 30);
  ctx.strokeStyle = 'rgba(44,50,68,.7)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    let x = rand() * TILE;
    let y = rand() * TILE;
    ctx.moveTo(x, y);
    for (let j = 0; j < 4; j++) {
      x += -24 + rand() * 48;
      y += 12 + rand() * 22;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  speckle(ctx, rand, ['#8fe3d0', '#79b6b1'], 4, 3, 6);
}

function paintTimberTop(ctx, rand) {
  ctx.fillStyle = '#b9804c';
  ctx.fillRect(0, 0, TILE, TILE);
  const rings = ['#8b5a2f', '#c9955f', '#986235', '#d4a06a'];
  for (let r = 54; r > 4; r -= 9) {
    ctx.strokeStyle = rings[(r / 9) % rings.length | 0];
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(64, 64, r, r * 0.9, 0.2, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#6f4526';
  ctx.fillRect(60, 60, 8, 8);
  speckle(ctx, rand, ['#8c5c33', '#d3a06c'], 12, 3, 6);
}

function paintTimberSide(ctx, rand) {
  ctx.fillStyle = '#a56d3d';
  ctx.fillRect(0, 0, TILE, TILE);
  for (let board = 0; board < 4; board++) {
    const x = board * 32;
    ctx.fillStyle = board % 2 ? '#b57c47' : '#9a6336';
    ctx.fillRect(x + 2, 0, 28, TILE);
    ctx.fillStyle = 'rgba(74,43,21,.7)';
    ctx.fillRect(x, 0, 3, TILE);
    for (let i = 0; i < 5; i++) {
      ctx.strokeStyle = i % 2 ? 'rgba(209,157,104,.35)' : 'rgba(94,56,28,.4)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      const gx = x + 6 + rand() * 20;
      ctx.moveTo(gx, 0);
      ctx.bezierCurveTo(gx + 8, 36, gx - 8, 84, gx + 3, TILE);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#5b3a20';
  ctx.fillRect(34, 18, 6, 6);
  ctx.fillRect(92, 84, 6, 6);
}

function paintEmber(ctx, rand) {
  ctx.fillStyle = '#2a2033';
  ctx.fillRect(0, 0, TILE, TILE);
  speckle(ctx, rand, ['#352842', '#211928', '#403050'], 30, 6, 20);
  ctx.save();
  ctx.shadowColor = '#ff7a2a';
  ctx.shadowBlur = 16;
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    let x = 10 + rand() * 108;
    let y = 10 + rand() * 108;
    ctx.strokeStyle = '#ff7d2f';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let j = 0; j < 3; j++) {
      x += -20 + rand() * 40;
      y += -20 + rand() * 40;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.strokeStyle = '#ffd574';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = '#ffcf6b';
    ctx.fillRect(rand() * 120, rand() * 120, 4, 4);
  }
}

function paintPrism(ctx, rand) {
  ctx.fillStyle = '#8bcbd9';
  ctx.fillRect(0, 0, TILE, TILE);
  const facets = ['#b9f0f7', '#6fb2c5', '#d8fbff', '#83c4d3'];
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = facets[i % facets.length];
    ctx.beginPath();
    const x = (i % 4) * 32;
    const y = Math.floor(i / 4) * 64;
    ctx.moveTo(x, y);
    ctx.lineTo(x + 32, y + 14);
    ctx.lineTo(x + 32, y + 58);
    ctx.lineTo(x, y + 64);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,.8)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(14, 110);
  ctx.lineTo(104, 20);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(68,138,158,.45)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(rand() * 128, 0);
    ctx.lineTo(rand() * 128, 128);
    ctx.stroke();
  }
  speckle(ctx, rand, ['#ffffff', '#e9ffff'], 5, 2, 4);
}

function paintGem(ctx, rand) {
  ctx.fillStyle = '#221331';
  ctx.fillRect(0, 0, TILE, TILE);
  speckle(ctx, rand, ['#2d1a42', '#1a0f26', '#3a2152'], 18, 6, 18);
  ctx.save();
  ctx.shadowColor = '#ff63d4';
  ctx.shadowBlur = 22;
  const g = ctx.createLinearGradient(20, 20, 108, 108);
  g.addColorStop(0, '#9dfcff');
  g.addColorStop(0.45, '#ff6fd8');
  g.addColorStop(1, '#8f5cff');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(64, 14);
  ctx.lineTo(108, 50);
  ctx.lineTo(90, 100);
  ctx.lineTo(64, 114);
  ctx.lineTo(26, 94);
  ctx.lineTo(18, 48);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  ctx.beginPath();
  ctx.moveTo(64, 24);
  ctx.lineTo(82, 52);
  ctx.lineTo(64, 46);
  ctx.lineTo(46, 54);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,230,255,.75)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(64, 16);
  ctx.lineTo(64, 112);
  ctx.lineTo(26, 94);
  ctx.moveTo(64, 16);
  ctx.lineTo(106, 50);
  ctx.stroke();
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(rand() * 120, rand() * 120, 3, 3);
  }
}

function paintBedrock(ctx, rand) {
  ctx.fillStyle = '#161123';
  ctx.fillRect(0, 0, TILE, TILE);
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = ['#231b39', '#2c2247', '#100c1b'][i % 3];
    ctx.beginPath();
    const x = rand() * 128;
    const y = rand() * 128;
    ctx.moveTo(x, y);
    ctx.lineTo(x + 20 + rand() * 30, y + 4);
    ctx.lineTo(x + 30 + rand() * 20, y + 25 + rand() * 25);
    ctx.lineTo(x + 6, y + 20 + rand() * 20);
    ctx.closePath();
    ctx.fill();
  }
  for (let i = 0; i < 9; i++) {
    ctx.fillStyle = rand() > 0.5 ? '#8b78d8' : '#5f50a0';
    ctx.fillRect(rand() * 124, rand() * 124, 3, 3);
  }
}

function paintSkyMoss(ctx, rand) {
  const g = ctx.createLinearGradient(0, 0, 0, TILE);
  g.addColorStop(0, '#2b8f88');
  g.addColorStop(1, '#1c5d63');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, TILE, TILE);
  for (let i = 0; i < 30; i++) {
    ctx.fillStyle = ['#35a998', '#43c2ab', '#256f72', '#2a817b'][i % 4];
    const x = Math.floor(rand() * 120);
    const y = Math.floor(rand() * 120);
    ctx.beginPath();
    ctx.ellipse(x, y, 5 + rand() * 14, 4 + rand() * 8, rand() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.save();
  ctx.shadowColor = '#8dffe2';
  ctx.shadowBlur = 12;
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = rand() > 0.4 ? '#a9ffe4' : '#63e6cd';
    ctx.fillRect(rand() * 124, rand() * 124, 4, 4);
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(8,32,38,.55)';
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.ellipse(rand() * 128, rand() * 128, 4 + rand() * 5, 8 + rand() * 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function paintSkySide(ctx, rand) {
  ctx.fillStyle = '#38294e';
  ctx.fillRect(0, 0, TILE, TILE);
  speckle(ctx, rand, ['#493663', '#2d2041', '#544070'], 26, 6, 18);
  ctx.fillStyle = '#277c79';
  ctx.beginPath();
  ctx.moveTo(0, TILE);
  ctx.lineTo(TILE, TILE);
  ctx.lineTo(TILE, 92);
  for (let x = TILE; x >= 0; x -= 10) {
    ctx.lineTo(x, 88 + rand() * 16);
  }
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = ['#38a898', '#48c2aa', '#256c70'][i % 3];
    ctx.fillRect(rand() * 124, 90 + rand() * 32, 4 + rand() * 6, 4);
  }
}

function paintSkyStone(ctx, rand) {
  const g = ctx.createLinearGradient(0, 0, 0, TILE);
  g.addColorStop(0, '#3d2c57');
  g.addColorStop(1, '#2a1e3e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, TILE, TILE);
  speckle(ctx, rand, ['#4b3769', '#332445', '#57427a', '#2a1d3b'], 32, 6, 22);
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = rand() > 0.5 ? '#b79cff' : '#7b64c9';
    ctx.fillRect(rand() * 124, rand() * 124, 3, 3);
  }
  ctx.strokeStyle = 'rgba(150,120,220,.28)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(rand() * 128, rand() * 128);
    ctx.lineTo(rand() * 128, rand() * 128);
    ctx.stroke();
  }
}

function paintCloud(ctx, rand) {
  ctx.fillStyle = '#c8bede';
  ctx.fillRect(0, 0, TILE, TILE);
  speckle(ctx, rand, ['#ded6ee', '#b3a8cd', '#e9e3f5'], 32, 6, 22);
}

function paintRune(ctx, rand) {
  ctx.fillStyle = '#1c2730';
  ctx.fillRect(0, 0, TILE, TILE);
  speckle(ctx, rand, ['#25313c', '#162028'], 18, 6, 16);
  ctx.save();
  ctx.shadowColor = '#62ffe4';
  ctx.shadowBlur = 12;
  ctx.strokeStyle = '#7ffff0';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(30, 96);
  ctx.lineTo(50, 30);
  ctx.lineTo(74, 64);
  ctx.lineTo(96, 30);
  ctx.stroke();
  ctx.restore();
}

export function makeAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = TILE * GRID;
  canvas.height = TILE * GRID;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const painters = [
    paintMeadowTop, paintDirt, paintGrassSide, paintStone,
    paintTimberTop, paintTimberSide, paintEmber, paintPrism,
    paintGem, paintBedrock, paintSkyMoss, paintSkySide,
    paintSkyStone, paintCloud, paintRune,
  ];

  painters.forEach((paint, index) => {
    const col = index % GRID;
    const row = Math.floor(index / GRID);
    ctx.save();
    ctx.translate(col * TILE, row * TILE);
    ctx.beginPath();
    ctx.rect(0, 0, TILE, TILE);
    ctx.clip();
    paint(ctx, rng(911 + index * 733));
    ctx.restore();
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.flipY = false;
  texture.generateMipmaps = false;
  texture.encoding = THREE.sRGBEncoding;
  texture.needsUpdate = true;
  return texture;
}

export function makeSunTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(255,255,240,1)');
  g.addColorStop(0.15, 'rgba(255,230,180,.95)');
  g.addColorStop(0.45, 'rgba(255,160,120,.35)');
  g.addColorStop(1, 'rgba(255,120,160,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.encoding = THREE.sRGBEncoding;
  return texture;
}

export function tileUV(tileIndex) {
  const col = tileIndex % GRID;
  const row = Math.floor(tileIndex / GRID);
  const inset = 0.6 / (TILE * GRID);
  const u0 = col / GRID + inset;
  const u1 = (col + 1) / GRID - inset;
  const v0 = row / GRID + inset;
  const v1 = (row + 1) / GRID - inset;
  return { u0, u1, v0, v1 };
}
