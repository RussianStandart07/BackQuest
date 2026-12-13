import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { inflateSync } from 'node:zlib';

const ROOT = resolve(__dirname, '../..');
const { expo } = JSON.parse(readFileSync(resolve(ROOT, 'app.json'), 'utf8'));

/** The header and, for the unfiltered PNGs of the generator, the pixel rows. */
function readPng(name: string) {
  const bytes = readFileSync(resolve(ROOT, 'assets', name));
  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  const colorType = bytes[25];
  const parts: Uint8Array[] = [];
  for (let at = 8; at < bytes.length; ) {
    const length = bytes.readUInt32BE(at);
    if (bytes.toString('ascii', at + 4, at + 8) === 'IDAT') {
      parts.push(bytes.subarray(at + 8, at + 8 + length));
    }
    at += length + 12;
  }
  return { width, height, colorType, rows: inflateSync(Buffer.concat(parts)) };
}

/** The distance from the centre of the farthest pixel that is not transparent. */
function artRadius({ width, height, rows }: ReturnType<typeof readPng>): number {
  const stride = width * 4 + 1;
  let radius = 0;
  for (let y = 0; y < height; y += 1) {
    expect(rows[y * stride]).toBe(0); // unfiltered
    for (let x = 0; x < width; x += 1) {
      if (rows[y * stride + 1 + x * 4 + 3] === 0) continue;
      radius = Math.max(radius, Math.hypot(x + 0.5 - width / 2, y + 0.5 - height / 2));
    }
  }
  return radius;
}

const RGB = 2;
const RGBA = 6;

describe('app assets', () => {
  it('has an opaque 1024 pixel icon', () => {
    expect(readPng('icon.png')).toMatchObject({ width: 1024, height: 1024, colorType: RGB });
  });

  it.each(['adaptive-icon.png', 'splash-icon.png'])(
    '%s is transparent, with its art inside the central 66 %%',
    (name) => {
      const image = readPng(name);

      expect(image).toMatchObject({ width: 1024, height: 1024, colorType: RGBA });
      const radius = artRadius(image);
      expect(radius).toBeGreaterThan(200);
      expect(radius).toBeLessThanOrEqual(0.33 * 1024);
      expect(image.rows[4]).toBe(0); // the corner is transparent
    },
  );
});

describe('app.json', () => {
  it('names the app and keeps the slug, under which Expo Go stores the data', () => {
    expect(expo.name).toBe('BackQuest');
    expect(expo.slug).toBe('temp_expo');
    expect(expo.android.package).toBe('com.backquest.app');
  });

  it('points to the generated images', () => {
    const [, splash] = expo.plugins.find(
      (plugin: unknown) => Array.isArray(plugin) && plugin[0] === 'expo-splash-screen',
    );

    expect(expo.icon).toBe('./assets/icon.png');
    expect(expo.android.adaptiveIcon).toEqual({
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: expect.stringMatching(/^#[0-9A-F]{6}$/),
    });
    expect(splash).toMatchObject({
      image: './assets/splash-icon.png',
      imageWidth: expect.any(Number),
      backgroundColor: expect.stringMatching(/^#[0-9A-F]{6}$/),
    });
    for (const path of [expo.icon, expo.android.adaptiveIcon.foregroundImage, splash.image]) {
      expect(existsSync(resolve(ROOT, path))).toBe(true);
    }
  });
});
