import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

// Forbidden legacy APIs, see DESIGN.md section 2.3.
const FORBIDDEN: RegExp[] = [
  // expo-sqlite
  /\bopenDatabase\s*\(/,
  // expo-file-system
  /expo-file-system\/legacy/,
  /\bdocumentDirectory\b/,
  /\bcacheDirectory\b/,
  /\bcopyAsync\b/,
  /\bmakeDirectoryAsync\b/,
  /\bgetInfoAsync\b/,
  /\bdeleteAsync\b/,
  /\breadAsStringAsync\b/,
  // expo-image-picker
  /\bMediaTypeOptions\b/,
  // expo-location background APIs
  /\brequestBackgroundPermissionsAsync\b/,
  /\bgetBackgroundPermissionsAsync\b/,
  /\buseBackgroundPermissions\b/,
  /\bstartLocationUpdatesAsync\b/,
  /\bstartGeofencingAsync\b/,
];

const ROOT = resolve(__dirname, '../..');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

const files = [join(ROOT, 'App.tsx'), ...sourceFiles(join(ROOT, 'src'))].filter(
  (file) => file !== __filename,
);

describe('deprecated API guard', () => {
  it('scans the app sources', () => {
    const scanned = files.map((file) => relative(ROOT, file).replace(/\\/g, '/'));
    expect(scanned).toContain('App.tsx');
    expect(scanned).toContain('src/utils/weight.ts');
    expect(scanned).not.toContain('src/__tests__/noDeprecatedApis.test.ts');
  });

  it('finds no forbidden tokens', () => {
    const violations = files.flatMap((file) => {
      const source = readFileSync(file, 'utf8');
      return FORBIDDEN.filter((pattern) => pattern.test(source)).map(
        (pattern) => `${relative(ROOT, file)}: ${pattern.source}`,
      );
    });
    expect(violations).toEqual([]);
  });
});
