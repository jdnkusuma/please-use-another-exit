// Board data model and text format for Porchlight (Akari).
// Text: '.' window, '#' plain brick, '0'-'4' numbered brick. Rows split by '/' or newline.

export type Cell = { kind: 'window' } | { kind: 'brick'; clue: number | null };

export interface Board {
  rows: number;
  cols: number;
  cells: Cell[][];
}

export type ParseResult = { ok: true; board: Board } | { ok: false; error: string };

const MAX_CLUE = 4;

export function parseBoard(text: string): ParseResult {
  if (typeof text !== 'string' || text.trim() === '') {
    return { ok: false, error: 'Board text is empty.' };
  }
  const lines = text.trim().split(/\r?\n|\//).map((l) => l.trim());
  const cols = lines[0]?.length ?? 0;
  const cells: Cell[][] = [];

  for (let r = 0; r < lines.length; r++) {
    const line = lines[r] ?? '';
    if (line.length === 0) {
      return { ok: false, error: `Row ${r + 1} is empty.` };
    }
    if (line.length !== cols) {
      return {
        ok: false,
        error: `Row ${r + 1} has ${line.length} cells but row 1 has ${cols} (rows must be the same length).`,
      };
    }
    const row: Cell[] = [];
    for (let c = 0; c < line.length; c++) {
      const ch = line.charAt(c);
      if (ch === '.') {
        row.push({ kind: 'window' });
      } else if (ch === '#') {
        row.push({ kind: 'brick', clue: null });
      } else if (ch >= '0' && ch <= '9') {
        const clue = ch.charCodeAt(0) - 48;
        if (clue > MAX_CLUE) {
          return {
            ok: false,
            error: `Invalid clue '${ch}' at row ${r + 1}, column ${c + 1}: digits must be 0-${MAX_CLUE}.`,
          };
        }
        row.push({ kind: 'brick', clue });
      } else {
        return {
          ok: false,
          error: `Invalid character '${ch}' at row ${r + 1}, column ${c + 1}: use '.', '#' or 0-${MAX_CLUE}.`,
        };
      }
    }
    cells.push(row);
  }

  return { ok: true, board: { rows: cells.length, cols, cells } };
}

export function printBoard(b: Board): string {
  return b.cells
    .map((row) =>
      row
        .map((cell) => (cell.kind === 'window' ? '.' : cell.clue === null ? '#' : String(cell.clue)))
        .join(''),
    )
    .join('/');
}
