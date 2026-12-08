#!/usr/bin/env node

/**
 * Generate the space-themed tile sheet used by the rocket/arrow skin.
 *
 * Output: test/maze-game/assets/tiles_space.png
 *   250x200 PNG, 5 columns x 4 rows of 50x50 tiles. Layout matches the
 *   TILE_SHAPES table in maze.ts: path tiles with openings on various
 *   neighbour combinations, plus five "null" (wall) variants.
 *
 * Visual: wall tiles are fully transparent so the full-canvas starfield
 * background (assets/bg_astro.jpg) shows through. Path tiles are drawn as
 * fluffy continuous contrail trails: wide soft blue glow + mid pale layer
 * + bright white core, stroked as rounded-cap lines so the segments join
 * smoothly at centres and extend cleanly into neighbouring tiles.
 *
 * Usage: node scripts/generate-space-tiles.js
 */

const fs = require('fs');
const path = require('path');
const { createCanvas } = require('canvas');

const TILE = 50;
const COLS = 5;
const ROWS = 4;
const SHEET_W = TILE * COLS;
const SHEET_H = TILE * ROWS;

// Soft glow strokes drawn back-to-front. The hot core is drawn separately
// as axis-aligned fills so its edge pixels at the tile seam are 100%
// opaque — otherwise bilinear sampling at the 50x50 source edge fades the
// stroke's anti-aliased border to half-alpha and shows as a dark hairline.
const GLOW_LAYERS = [
  { width: 30, color: '#4FC3F7', alpha: 0.18 },
  { width: 22, color: '#81D4FA', alpha: 0.30 },
  { width: 16, color: '#E1F5FE', alpha: 0.55 },
];
const CORE_HALF_WIDTH = 6;
const CORE_COLOR = '#FFFFFF';
const CORE_ALPHA = 0.95;

// Match maze.ts TILE_SHAPES. Each entry: [col, row] in the sheet, and the
// set of directions the path opens toward. Keys are the CNESW binary built
// at maze.ts:1112-1116 (Centre, North, East, South, West — the inline
// comment there says "CNWSE" but the actual concatenation order is CNESW).
const TILES = [
  { pos: [4, 0], dirs: ['S'] },             // 10010 dead-end, path exits S
  { pos: [3, 3], dirs: ['W'] },             // 10001 dead-end, path exits W
  { pos: [0, 1], dirs: ['N'] },             // 11000 dead-end, path exits N
  { pos: [0, 2], dirs: ['E'] },             // 10100 dead-end, path exits E
  { pos: [4, 1], dirs: ['N', 'S'] },        // 11010 vertical
  { pos: [3, 2], dirs: ['E', 'W'] },        // 10101 horizontal
  { pos: [0, 0], dirs: ['E', 'S'] },        // 10110 elbow E+S
  { pos: [2, 0], dirs: ['S', 'W'] },        // 10011 elbow S+W
  { pos: [4, 2], dirs: ['N', 'W'] },        // 11001 elbow N+W
  { pos: [2, 3], dirs: ['N', 'E'] },        // 11100 elbow N+E
  { pos: [1, 1], dirs: ['N', 'E', 'S'] },   // 11110 T (no W)
  { pos: [1, 0], dirs: ['E', 'S', 'W'] },   // 10111 T (no N)
  { pos: [2, 1], dirs: ['N', 'S', 'W'] },   // 11011 T (no E)
  { pos: [1, 2], dirs: ['N', 'E', 'W'] },   // 11101 T (no S)
  { pos: [2, 2], dirs: ['N', 'E', 'S', 'W'] }, // 11111 cross
  { pos: [4, 3], dirs: [], wall: true },
  { pos: [3, 0], dirs: [], wall: true },
  { pos: [3, 1], dirs: [], wall: true },
  { pos: [0, 3], dirs: [], wall: true },
  { pos: [1, 3], dirs: [], wall: true },
];

// Push the stroke endpoint well past the tile edge so the straight (fully
// opaque) section of the line — not the anti-aliased round cap — is what
// covers the border row/column. Adjacent tiles blit source rects strictly
// to 50x50; a cap landing on the seam reads as a thin dark line.
const EDGE_OVERSHOOT = 20;

function dirToEdgePoint(dir, tileX, tileY) {
  const cx = tileX + TILE / 2;
  const cy = tileY + TILE / 2;
  switch (dir) {
    case 'N': return { x: cx, y: tileY - EDGE_OVERSHOOT };
    case 'S': return { x: cx, y: tileY + TILE + EDGE_OVERSHOOT };
    case 'E': return { x: tileX + TILE + EDGE_OVERSHOOT, y: cy };
    case 'W': return { x: tileX - EDGE_OVERSHOOT, y: cy };
  }
}

function drawPathTile(ctx, tileX, tileY, dirs) {
  const cx = tileX + TILE / 2;
  const cy = tileY + TILE / 2;
  const isDeadEnd = dirs.length === 1;

  ctx.save();
  // Clip to this tile's 50x50 source region so EDGE_OVERSHOOT doesn't bleed
  // trail paint into neighbouring tile sources (which would show through on
  // wall tiles in the maze).
  ctx.beginPath();
  ctx.rect(tileX, tileY, TILE, TILE);
  ctx.clip();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // --- Soft glow layers (strokes + circles) ---
  for (const layer of GLOW_LAYERS) {
    ctx.globalAlpha = layer.alpha;
    ctx.strokeStyle = layer.color;
    ctx.fillStyle = layer.color;
    ctx.lineWidth = layer.width;

    if (dirs.length > 0) {
      ctx.beginPath();
      for (const d of dirs) {
        const edge = dirToEdgePoint(d, tileX, tileY);
        ctx.moveTo(cx, cy);
        ctx.lineTo(edge.x, edge.y);
      }
      ctx.stroke();
    }

    const centreRadius = isDeadEnd ? layer.width / 2 + 2 : layer.width / 2;
    ctx.beginPath();
    ctx.arc(cx, cy, centreRadius, 0, Math.PI * 2);
    ctx.fill();
  }

  // --- Hot core: axis-aligned fills from centre to each edge ---
  // Using fillRect with integer coords means the pixels at the tile's
  // 50x50 source border are 100% opaque, so bilinear sampling at the seam
  // can't fade them to a visible dark hairline.
  ctx.globalAlpha = CORE_ALPHA;
  ctx.fillStyle = CORE_COLOR;
  for (const d of dirs) {
    switch (d) {
      case 'N':
        ctx.fillRect(cx - CORE_HALF_WIDTH, tileY, CORE_HALF_WIDTH * 2, cy - tileY);
        break;
      case 'S':
        ctx.fillRect(cx - CORE_HALF_WIDTH, cy, CORE_HALF_WIDTH * 2, tileY + TILE - cy);
        break;
      case 'E':
        ctx.fillRect(cx, cy - CORE_HALF_WIDTH, tileX + TILE - cx, CORE_HALF_WIDTH * 2);
        break;
      case 'W':
        ctx.fillRect(tileX, cy - CORE_HALF_WIDTH, cx - tileX, CORE_HALF_WIDTH * 2);
        break;
    }
  }
  // Rounded core hub at the centre — hides the fillRect corners.
  ctx.beginPath();
  ctx.arc(cx, cy, isDeadEnd ? CORE_HALF_WIDTH + 2 : CORE_HALF_WIDTH + 1, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawTile(ctx, tile) {
  const [col, row] = tile.pos;
  const tileX = col * TILE;
  const tileY = row * TILE;

  // Wall tiles: leave transparent so bg_astro.jpg shows through.
  if (tile.wall) return;

  drawPathTile(ctx, tileX, tileY, tile.dirs);
}

function main() {
  const canvas = createCanvas(SHEET_W, SHEET_H);
  const ctx = canvas.getContext('2d');
  // Canvas starts fully transparent; no background fill needed.

  for (const tile of TILES) {
    drawTile(ctx, tile);
  }

  const outPath = path.resolve(
    __dirname,
    '..',
    'test',
    'maze-game',
    'assets',
    'tiles_space.png',
  );
  fs.writeFileSync(outPath, canvas.toBuffer('image/png'));
  console.log(`Wrote ${outPath} (${canvas.width}x${canvas.height})`);
}

main();
