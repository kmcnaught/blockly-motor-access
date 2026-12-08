#!/usr/bin/env node

/**
 * Generate the "arrow" character sprite sheet for the maze game.
 *
 * The character is a top-down rocket: pointed nose, round body with a porthole,
 * two angled tail fins, and a short flame plume. Fins and plume at the back
 * give it a clear "facing" so it reads as a character, not an abstract arrow.
 *
 * Output: test/maze-game/assets/arrow.png
 *   1029x51 PNG with 21 frames of 49x51 px, matching the layout the maze uses
 *   for every other skin: 16 direction frames (0..15) plus 5 trailing frames
 *   (16..20) covering the victory animation.
 *   Frame N (0..15) is the rocket pointing N * 22.5 degrees clockwise from up,
 *   so frame 0 = north, 4 = east, 8 = south, 12 = west.
 *   Frames 16..20 reuse frame 0 with a small scale pulse for the victory dance.
 *   Background is transparent so the shape itself conveys direction.
 *
 * Usage: node scripts/generate-arrow-skin.js
 */

const fs = require('fs');
const path = require('path');
const { createCanvas } = require('canvas');

const FRAME_W = 49;
const FRAME_H = 51;
const DIRECTION_FRAMES = 16;
const VICTORY_FRAMES = 5;
const TOTAL_FRAMES = DIRECTION_FRAMES + VICTORY_FRAMES;

const BODY_FILL = '#2979FF';
const NOSE_FILL = '#E53935';
const FIN_FILL = '#E53935';
const FLAME_OUTER = '#FFB300';
const FLAME_INNER = '#FFF176';
const WINDOW_FILL = '#BBDEFB';
const OUTLINE = '#111111';

/**
 * Draw a top-down rocket pointing up (north), centred on (0,0).
 * Caller applies rotation. Shapes are kept bold and separated so the
 * nose/body/fins/plume still read at 49x51 px.
 */
function drawRocket(ctx, scale = 1) {
  ctx.save();
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = OUTLINE;

  // --- Flame plume (drawn first so the body overlaps it) ---
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-5, 18);
  ctx.quadraticCurveTo(0, 28, 5, 18);
  ctx.closePath();
  ctx.fillStyle = FLAME_OUTER;
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-2.5, 19);
  ctx.quadraticCurveTo(0, 24, 2.5, 19);
  ctx.closePath();
  ctx.fillStyle = FLAME_INNER;
  ctx.fill();

  // --- Tail fins (angled triangles on each side of the rear) ---
  ctx.lineWidth = 2;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 5, 10);
    ctx.lineTo(side * 14, 20);
    ctx.lineTo(side * 5, 18);
    ctx.closePath();
    ctx.fillStyle = FIN_FILL;
    ctx.fill();
    ctx.stroke();
  }

  // --- Body: rounded capsule from mid-nose down to the fin line ---
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-7, -8);
  ctx.quadraticCurveTo(-7, 18, 0, 18);
  ctx.quadraticCurveTo(7, 18, 7, -8);
  // Nose cone: pointed top
  ctx.lineTo(0, -22);
  ctx.lineTo(-7, -8);
  ctx.closePath();
  ctx.fillStyle = BODY_FILL;
  ctx.fill();
  ctx.stroke();

  // --- Nose tip as a contrasting cap ---
  ctx.beginPath();
  ctx.moveTo(-7, -8);
  ctx.lineTo(0, -22);
  ctx.lineTo(7, -8);
  ctx.closePath();
  ctx.fillStyle = NOSE_FILL;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.stroke();

  // --- Porthole window on the body ---
  ctx.beginPath();
  ctx.arc(0, 2, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = WINDOW_FILL;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Highlight sliver on the window for a bit of life
  ctx.beginPath();
  ctx.arc(-1.2, 0.8, 1.2, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  ctx.restore();
}

function drawFrame(ctx, frameIndex) {
  const cx = frameIndex * FRAME_W + FRAME_W / 2;
  const cy = FRAME_H / 2;

  ctx.save();
  ctx.translate(cx, cy);

  if (frameIndex < DIRECTION_FRAMES) {
    const angle = (frameIndex / DIRECTION_FRAMES) * Math.PI * 2;
    ctx.rotate(angle);
    drawRocket(ctx, 1);
  } else {
    // Victory frames: rocket pointing up with a small scale pulse.
    const pulse = [1.0, 1.08, 1.15, 1.08, 1.0][frameIndex - DIRECTION_FRAMES];
    drawRocket(ctx, pulse);
  }

  ctx.restore();
}

function main() {
  const canvas = createCanvas(FRAME_W * TOTAL_FRAMES, FRAME_H);
  const ctx = canvas.getContext('2d');

  for (let i = 0; i < TOTAL_FRAMES; i++) {
    drawFrame(ctx, i);
  }

  const outPath = path.resolve(
    __dirname,
    '..',
    'test',
    'maze-game',
    'assets',
    'arrow.png',
  );
  fs.writeFileSync(outPath, canvas.toBuffer('image/png'));
  console.log(`Wrote ${outPath} (${canvas.width}x${canvas.height})`);
}

main();
