import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Validates: Requirements 5.2
// Static check: the Judge and the run reducer have no import path to the
// solver or the Calendar data module.

const here = dirname(fileURLToPath(import.meta.url));

function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
}

function importSpecifiers(src: string): string[] {
  const code = stripComments(src);
  const specs: string[] = [];
  const patterns = [
    /\bimport\s+(?:[^'";]*?\s+from\s+)?['"]([^'"]+)['"]/g, // import x from 'y' / import 'y'
    /\bexport\s+[^'";]*?\s+from\s+['"]([^'"]+)['"]/g, // re-exports
    /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g, // dynamic import
    /\brequire\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  ];
  for (const re of patterns) {
    for (const m of code.matchAll(re)) specs.push(m[1] as string);
  }
  return specs;
}

const forbidden = (spec: string): boolean => {
  const last = spec.split('/').pop() ?? spec;
  const base = last.replace(/\.(ts|js|mjs)$/, '');
  return base === 'solver' || /calendar/i.test(spec);
};

describe('import boundary (Requirement 5.2)', () => {
  it('detects forbidden specifiers (self-check)', () => {
    const sample = [
      "import { countSolutions } from './solver';",
      "import type { X } from '../data/calendar';",
      "export * from './solver.ts';",
      "const m = await import('./solver');",
      "// import { y } from './solver';",
    ].join('\n');
    const specs = importSpecifiers(sample);
    expect(specs.filter(forbidden)).toHaveLength(4);
  });

  for (const file of ['judge.ts', 'run.ts']) {
    it(`${file} imports nothing from solver or Calendar data`, () => {
      const path = join(here, file);
      if (!existsSync(path)) return; // run.ts arrives in a later task
      const specs = importSpecifiers(readFileSync(path, 'utf8'));
      expect(specs.filter(forbidden)).toEqual([]);
    });
  }

  it('judge.ts exists and has at least one import', () => {
    const specs = importSpecifiers(readFileSync(join(here, 'judge.ts'), 'utf8'));
    expect(specs.length).toBeGreaterThan(0);
  });
});
