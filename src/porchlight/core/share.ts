// Spoiler-free share text. Pure: one line, no candle positions, marks, plates or board text.
import { grade, type AttemptRecord } from './run';

/**
 * One-line share text from a locked Attempt_Record (Requirement 15).
 * `puzzle` is the Puzzle_Number, or 'reference' for the Reference_Board and the Recovery_Board.
 * Returns "Porchlight #NNN · Escaped N/3", "Porchlight #NNN · Let in X/3", or "Reference" in place of "#NNN".
 * Returns null while the record is still `playing`.
 */
export function shareText(puzzle: number | 'reference', record: AttemptRecord): string | null {
  const g = grade(record);
  if (g === null) return null;
  const tag = puzzle === 'reference' ? 'Reference' : `#${String(puzzle).padStart(3, '0')}`;
  const verb = record.outcome === 'escaped' ? `Escaped ${g}` : `Let in ${g}`;
  return `Porchlight ${tag} \u00b7 ${verb}`;
}
