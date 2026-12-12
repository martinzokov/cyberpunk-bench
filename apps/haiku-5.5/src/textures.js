import * as THREE from 'three';

const WINDOW_COLORS = ['#ff2e88', '#22e4ff', '#ffb42e', '#9d5cff', '#ff6a2e', '#e8f4ff'];
const FACADE_TILE_PX = 512;
const WINDOW_GRID = 8;
const SIGN_FONT = '"Helvetica Neue", Arial, sans-serif';

export function createRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function pick(random, items) {
  return items[Math.floor(random() * items.length)];
}

function createCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function toTexture(canvas) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function drawScanlines(ctx, width, height) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  for (let y = 0; y < height; y += 4) {
    ctx.fillRect(0, y, width, 2);
  }
}

// One tile of facade: a map for the dark concrete and an emissive map for lit windows.
export function createFacadeTextures(seed) {
  const random = createRandom(seed);
  const base = createCanvas(FACADE_TILE_PX, FACADE_TILE_PX);
  const glow = createCanvas(FACADE_TILE_PX, FACADE_TILE_PX);
  const baseCtx = base.getContext('2d');
  const glowCtx = glow.getContext('2d');
  const cell = FACADE_TILE_PX / WINDOW_GRID;
  const accent = pick(random, WINDOW_COLORS);

  const wall = baseCtx.createLinearGradient(0, 0, 0, FACADE_TILE_PX);
  wall.addColorStop(0, '#1b1f33');
  wall.addColorStop(1, '#080910');
  baseCtx.fillStyle = wall;
  baseCtx.fillRect(0, 0, FACADE_TILE_PX, FACADE_TILE_PX);
  glowCtx.fillStyle = '#000000';
  glowCtx.fillRect(0, 0, FACADE_TILE_PX, FACADE_TILE_PX);

  for (let row = 0; row < WINDOW_GRID; row++) {
    const officeFloor = random() < 0.07;
    for (let col = 0; col < WINDOW_GRID; col++) {
      const x = col * cell;
      const y = row * cell;
      baseCtx.fillStyle = '#05060c';
      baseCtx.fillRect(x + cell * 0.1, y + cell * 0.1, cell * 0.8, cell * 0.8);

      const lit = officeFloor || random() < 0.4;
      if (!lit) {
        continue;
      }
      glowCtx.globalAlpha = 0.35 + random() * 0.65;
      glowCtx.fillStyle = random() < 0.75 ? accent : pick(random, WINDOW_COLORS);
      glowCtx.fillRect(x + cell * 0.2, y + cell * 0.22, cell * 0.6, cell * 0.56);
    }
  }
  glowCtx.globalAlpha = 1;

  return { map: toTexture(base), emissiveMap: toTexture(glow) };
}

// Neon tube lettering: coloured glow, then a near-white core.
export function createSignTexture(text, color, { width = 512, height = 160, scanlines = false } = {}) {
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');
  const label = text.toUpperCase();
  let fontSize = Math.floor(height * 0.55);
  ctx.font = `700 ${fontSize}px ${SIGN_FONT}`;
  while (ctx.measureText(label).width > width * 0.9 && fontSize > 16) {
    fontSize -= 4;
    ctx.font = `700 ${fontSize}px ${SIGN_FONT}`;
  }

  const x = width / 2;
  const y = height / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = color;
  ctx.shadowBlur = height * 0.3;
  ctx.fillStyle = color;
  ctx.fillText(label, x, y);
  ctx.fillText(label, x, y);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = 0.85;
  ctx.fillText(label, x, y);
  ctx.globalAlpha = 1;

  if (scanlines) {
    drawScanlines(ctx, width, height);
  }
  return toTexture(canvas);
}

// A ringed sigil for the corporate tower's faces.
export function createEmblemTexture(color) {
  const size = 512;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const center = size / 2;

  ctx.shadowColor = color;
  ctx.shadowBlur = 36;
  ctx.strokeStyle = color;
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.arc(center, center, 200, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 34;
  ctx.beginPath();
  ctx.moveTo(center - 150, center + 110);
  ctx.lineTo(center + 40, center - 170);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(center - 40, center + 170);
  ctx.lineTo(center + 150, center - 110);
  ctx.stroke();

  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(center, center, 24, 0, Math.PI * 2);
  ctx.fill();

  return toTexture(canvas);
}

// Dashed centre line; the material colour tints it.
export function createLaneMarkingTexture() {
  const canvas = createCanvas(64, 256);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(29, 0, 6, 128);
  return toTexture(canvas);
}
