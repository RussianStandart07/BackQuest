// Draws the BackQuest mark (a tent in front of two mountains) and writes the icon and splash PNGs.
// Run with: node scripts/generate-icons.mjs
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const SIZE = 1024;
/** Sub-pixels per pixel and axis, for smooth edges. */
const SAMPLES = 4;
const ASSETS = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets');

const BACKGROUND = '#DCEFE6';
const SAGE = '#8FBF9F';
const TEAL = '#3C8A99';
const DARK_TEAL = '#1F6F7A';
const PALE = '#E0FBFD';
const WHITE = '#FFFFFF';

/**
 * The mark, back to front, in units of its radius with the origin in the middle of the canvas.
 * No point is further than 1.04 from the origin.
 */
const SHAPES = [
  [SAGE, [[-0.92, 0.48], [-0.38, -0.32], [0.16, 0.48]]],
  [TEAL, [[-0.42, 0.48], [0.25, -0.59], [0.92, 0.48]]],
  // Snow cap
  [WHITE, [
    [0.25, -0.59], [0.463, -0.25], [0.35, -0.31], [0.24, -0.21], [0.13, -0.31], [0.037, -0.25],
  ]],
  // Light edge that separates the tent from the mountains
  [PALE, [[-0.62, 0.5], [-0.14, -0.18], [0.34, 0.5]]],
  [DARK_TEAL, [[-0.52, 0.5], [-0.14, -0.04], [0.24, 0.5]]],
  [PALE, [[-0.27, 0.5], [-0.14, 0.19], [-0.01, 0.5]]],
  // Ground
  [DARK_TEAL, [[-0.8, 0.48], [0.8, 0.48], [0.84, 0.52], [0.8, 0.57], [-0.8, 0.57], [-0.84, 0.52]]],
];

const rgb = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));

/** Whether a point is inside a polygon (even-odd rule). */
function contains(points, x, y) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const [xi, yi] = points[i];
    const [xj, yj] = points[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * The pixels of the mark with the given radius: RGB on a solid background, or RGBA on a
 * transparent one when there is none.
 */
function draw(radius, background) {
  const channels = background ? 3 : 4;
  const shapes = SHAPES.map(([color, points]) => ({
    color: rgb(color),
    points: points.map(([x, y]) => [SIZE / 2 + x * radius, SIZE / 2 + y * radius]),
  })).reverse(); // The topmost shape is found first.
  const behind = background ? rgb(background) : null;
  const pixels = Buffer.alloc(SIZE * SIZE * channels);

  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const sum = [0, 0, 0];
      let covered = 0;
      for (let sample = 0; sample < SAMPLES * SAMPLES; sample += 1) {
        const px = x + ((sample % SAMPLES) + 0.5) / SAMPLES;
        const py = y + (Math.floor(sample / SAMPLES) + 0.5) / SAMPLES;
        const color = shapes.find((shape) => contains(shape.points, px, py))?.color ?? behind;
        if (!color) continue;
        covered += 1;
        for (let c = 0; c < 3; c += 1) sum[c] += color[c];
      }
      if (covered === 0) continue;
      const at = (y * SIZE + x) * channels;
      for (let c = 0; c < 3; c += 1) pixels[at + c] = Math.round(sum[c] / covered);
      if (channels === 4) pixels[at + 3] = Math.round((covered / (SAMPLES * SAMPLES)) * 255);
    }
  }
  return { pixels, channels };
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(bytes) {
  let c = 0xffffffff;
  for (const byte of bytes) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const result = Buffer.alloc(body.length + 8);
  result.writeUInt32BE(data.length, 0);
  body.copy(result, 4);
  result.writeUInt32BE(crc32(body), body.length + 4);
  return result;
}

/** An 8-bit PNG without interlacing, every row unfiltered. */
function png({ pixels, channels }) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(SIZE, 0);
  header.writeUInt32BE(SIZE, 4);
  header[8] = 8; // bit depth
  header[9] = channels === 4 ? 6 : 2; // RGBA or RGB

  const stride = SIZE * channels;
  const rows = Buffer.alloc((stride + 1) * SIZE);
  for (let y = 0; y < SIZE; y += 1) {
    pixels.copy(rows, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// Android masks adaptive and splash icons to the central 66 %: a radius of 338 of 1024 pixels.
const SAFE_MARK = draw(320);

for (const [name, image] of [
  ['icon.png', draw(430, BACKGROUND)],
  ['adaptive-icon.png', SAFE_MARK],
  ['splash-icon.png', SAFE_MARK],
]) {
  writeFileSync(join(ASSETS, name), png(image));
  console.log(`Wrote assets/${name}`);
}
