// Appends nights to src/porchlight/data/calendar-data.ts (Requirement 21). Build-time only.
// Usage: npm run calendar:extend -- <YYYY-MM-DD end date> [--out <path>] [--in <path>]
// Append-only: existing row text is kept byte-for-byte. Atomic write (temp + rename). Fails closed.
import { createServer } from 'vite';
import { readFileSync, writeFileSync, renameSync, rmSync, statSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MAX_BYTES = 100 * 1024;
const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const DATA = '/src/porchlight/data/calendar-data.ts';
const IN = resolve(root, opt('--in') ?? `.${DATA}`);
const OUT = resolve(root, opt('--out') ?? IN);
const end = args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
const fail = (m) => { console.error(`calendar:extend failed: ${m}`); process.exit(1); };
if (!end || !/^\d{4}-\d{2}-\d{2}$/.test(end) || Number.isNaN(Date.parse(`${end}T00:00:00Z`))) fail('give a target UTC end date as YYYY-MM-DD.');
const server = await createServer({ root, appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false }, logLevel: 'silent' });
let code = 0;
const tmp = `${OUT}.tmp`;
try {
  const ext = await server.ssrLoadModule('/src/porchlight/gen/extend.ts');
  const gen = await server.ssrLoadModule('/src/porchlight/gen/generator.ts');
  const variety = await server.ssrLoadModule('/src/porchlight/gen/variety.ts');
  const deduce = await server.ssrLoadModule('/src/porchlight/gen/deduce.ts');
  const solver = await server.ssrLoadModule('/src/porchlight/core/solver.ts');
  const board = await server.ssrLoadModule('/src/porchlight/core/board.ts');
  const src = readFileSync(IN, 'utf8');
  // Parse the existing rows from the file text (not the bundled module, so --in works).
  const rowRe = /^  \{ night: (\d+), date: '([^']+)', boardId: '([^']+)', board: '([^']+)', generatorVersion: '([^']+)' \},$/;
  const lines = src.split('\n');
  const existing = [];
  let closeIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    const m = rowRe.exec(lines[i]);
    if (m) existing.push({ night: +m[1], date: m[2], boardId: m[3], board: m[4], generatorVersion: m[5] });
    else if (lines[i] === '];' && existing.length) { closeIdx = i; break; }
  }
  if (!existing.length || closeIdx < 0) throw new Error(`could not parse Calendar rows in ${IN}.`);
  const n = ext.nightsToCover(existing, end);
  if (n === 0) {
    console.log(`Calendar already covers ${end} (last night ${existing.length}, ${existing[existing.length - 1].date}). No change.`);
  } else {
    const t0 = Date.now();
    const full = ext.extendCalendar(existing, n);
    // 21.7: existing prefix unchanged.
    existing.forEach((e, i) => { if (JSON.stringify(full[i]) !== JSON.stringify(e)) throw new Error(`existing night ${e.night} changed.`); });
    const added = full.slice(existing.length);
    // 21.4: verify the whole Calendar under Requirements 17-19 before writing.
    const checks = variety.checkVariety(full.map((x) => x.board));
    const hard = checks.filter((c) => ['19.1', '19.2', '19.3', '19.5'].includes(c.id) && !c.pass);
    if (hard.length) throw new Error(`variety check failed: ${hard.map((c) => `${c.id} ${c.detail}`).join('; ')}`);
    for (const a of added) {
      const p = board.parseBoard(a.board);
      if (!p.ok) throw new Error(`night ${a.night}: unparsable board.`);
      if (solver.countSolutions(p.board, 2) !== 1) throw new Error(`night ${a.night}: not uniquely solvable.`);
      if (!deduce.deduce(p.board).solved) throw new Error(`night ${a.night}: not solvable by deduction.`);
    }
    const newRows = added.map((g) => `  { night: ${g.night}, date: '${g.date}', boardId: '${g.boardId}', board: '${g.board}', generatorVersion: '${g.generatorVersion}' },`);
    const text = [...lines.slice(0, closeIdx), ...newRows, ...lines.slice(closeIdx)].join('\n');
    if (!text.startsWith(lines.slice(0, closeIdx).join('\n') + '\n')) throw new Error('prefix bytes changed.');
    const bytes = Buffer.byteLength(text);
    if (bytes > MAX_BYTES) throw new Error(`Calendar data would be ${bytes} bytes, over ${MAX_BYTES}.`);
    writeFileSync(tmp, text);
    renameSync(tmp, OUT);
    console.log(`appended ${added.length} nights (${added[0].night}-${added[added.length - 1].night}, version ${gen.GENERATOR_VERSION}) to ${OUT}; ${statSync(OUT).size} bytes, ${Date.now() - t0} ms`);
  }
} catch (e) {
  console.error(`calendar:extend failed: ${e?.message ?? e}`);
  rmSync(tmp, { force: true });
  code = 1;
} finally {
  await server.close();
}
process.exit(code);
