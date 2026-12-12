import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

import { darkColors, lightColors } from '@/theme/colors';

const ROOT = join(__dirname, '..', '..', '..');

const sources = (dir: string): string[] =>
  readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((entry) => {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) return sources(path);
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });

/** Whether a source imports a palette itself instead of asking useTheme() for it. */
function importsPalette(source: string): boolean {
  const imports = source.matchAll(/import\s+([^;]*?)\s+from\s+'[^']*theme\/colors'/g);
  return [...imports].some(([, clause]) => /\*|\b(colors|lightColors|darkColors)\b/.test(clause));
}

describe('theme', () => {
  it('has the same keys in both palettes', () => {
    expect(Object.keys(darkColors).sort()).toEqual(Object.keys(lightColors).sort());
  });

  it('uses the dark palette of the design', () => {
    expect(darkColors).toMatchObject({
      background: '#101B1F',
      headerPill: '#2F5F69',
      tabBar: '#24505A',
      tabActive: '#3C7380',
      primary: '#5BB3C2',
      accent: '#8FD6E0',
      text: '#E6F2F4',
      textMuted: '#93ABB1',
      cardBorder: '#27383E',
      itemCard: '#17303A',
      panel: '#1C2A30',
      field: '#16252B',
    });
  });

  it('recognises an import of a static palette', () => {
    expect(importsPalette("import { colors } from '@/theme/colors';")).toBe(true);
    expect(importsPalette("import {\n  categoryColors,\n  darkColors,\n} from '../theme/colors';"))
      .toBe(true);
    expect(importsPalette("import * as theme from '@/theme/colors';")).toBe(true);
    expect(importsPalette("import { categoryColors, onCategory } from '@/theme/colors';"))
      .toBe(false);
  });

  it('is never bypassed by a component, screen or navigator', () => {
    const files = [
      'App.tsx',
      ...sources('src/components'),
      ...sources('src/screens'),
      ...sources('src/navigation'),
    ];

    expect(files.length).toBeGreaterThan(30);
    expect(
      files.filter((file) => importsPalette(readFileSync(join(ROOT, file), 'utf8'))),
    ).toEqual([]);
  });
});
