import type { CaseDefinition, Constraint, FrameId } from '../types';
import { evaluateCut } from './case-evaluator';
import { buildFeedback } from './feedback';
import { moveFrame } from './move-frame';
import { permutations } from './permutations';

// Pure validation of case data. No DOM, renderer or AudioContext.

export type ConstraintSetStatus = 'valid' | 'over-constrained' | 'ambiguous';

export interface ConstraintSetResult {
  status: ConstraintSetStatus;
  /** Every order of `frameIds` that satisfies all constraints. */
  satisfying: FrameId[][];
}

export interface CaseValidationResult {
  ok: boolean;
  errors: string[];
  /** Orders satisfying the (possibly glass-filtered) constraints. */
  satisfying: FrameId[][];
}

const same = (a: readonly FrameId[], b: readonly FrameId[]): boolean =>
  a.length === b.length && a.every((f, i) => f === b[i]);

/** Counts the orders of `frameIds` that satisfy every constraint (before index < after index). */
export function validateConstraintSet(
  frameIds: readonly FrameId[],
  constraints: readonly Pick<Constraint, 'before' | 'after'>[],
): ConstraintSetResult {
  const satisfying = permutations(frameIds).filter((p) =>
    constraints.every((k) => {
      const b = p.indexOf(k.before);
      const a = p.indexOf(k.after);
      return b !== -1 && a !== -1 && b < a;
    }),
  );
  const status: ConstraintSetStatus =
    satisfying.length === 1 ? 'valid' : satisfying.length === 0 ? 'over-constrained' : 'ambiguous';
  return { status, satisfying };
}

export function validateCase(
  caseDef: CaseDefinition,
  options: { dropGlass?: boolean } = {},
): CaseValidationResult {
  const dropGlass = options.dropGlass ?? false;
  const errors: string[] = [];
  const c = caseDef;
  const constraints = c.constraints.filter((k) => !(dropGlass && k.needsGlass));

  // Fact existence.
  const factIds = (frame: FrameId): string[] => {
    const e = c.evidence[frame];
    return e ? [...e.directFacts, ...e.glassFacts].map((f) => f.id) : [];
  };
  for (const k of constraints) {
    if (!factIds(k.before).includes(k.derivedFrom[0]))
      errors.push(`constraint ${k.id}: fact ${k.derivedFrom[0]} missing from frame ${k.before}`);
    if (!factIds(k.after).includes(k.derivedFrom[1]))
      errors.push(`constraint ${k.id}: fact ${k.derivedFrom[1]} missing from frame ${k.after}`);
  }

  const { satisfying } = validateConstraintSet(c.frameOrder, constraints);
  if (dropGlass) return { ok: errors.length === 0, errors, satisfying };

  if (satisfying.length !== 1) {
    errors.push(`${satisfying.length} of ${permutations(c.frameOrder).length} orders satisfy the constraints, expected exactly 1`);
  } else if (!same(satisfying[0]!, c.solution)) {
    errors.push(`the only satisfying order (${satisfying[0]!.join(', ')}) differs from solution (${c.solution.join(', ')})`);
  }

  // Distinctness.
  if (new Set(c.frameOrder).size !== c.frameOrder.length) errors.push('frame ids are not distinct');
  const stamps = c.frameOrder.map((f) => c.stamps[f]);
  if (stamps.some((s) => !s)) errors.push('a frame has no stamp');
  else {
    if (new Set(stamps.map((s) => s!.spokenName)).size !== stamps.length) errors.push('stamp names are not distinct');
    if (new Set(stamps.map((s) => s!.glyph)).size !== stamps.length) errors.push('stamp glyphs are not distinct');
  }

  // Leak orderings.
  const byId = [...c.frameOrder].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const byGlyph = [...c.frameOrder].sort(
    (a, b) => (c.stamps[a]?.glyph.codePointAt(0) ?? 0) - (c.stamps[b]?.glyph.codePointAt(0) ?? 0),
  );
  const leaks: [string, readonly FrameId[]][] = [
    ['alphabetical order', byId],
    ['reverse alphabetical order', [...byId].reverse()],
    ['glyph code point order', byGlyph],
    ['reverse glyph code point order', [...byGlyph].reverse()],
    ['frameOrder array', c.frameOrder],
    ['initialShuffle', c.initialShuffle],
  ];
  for (const [name, order] of leaks) {
    if (same(order, c.solution)) errors.push(`solution equals the ${name}`);
  }

  // Shuffle fairness.
  const shuffle = c.initialShuffle;
  if (same(shuffle, c.solution)) errors.push('initialShuffle equals the solution');
  else {
    const n = shuffle.length;
    if (shuffle.some((f, i) => f === c.solution[i])) errors.push('a frame starts in its solution slot');
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const moved = moveFrame(shuffle, i, j);
        if (same(moved, c.solution)) errors.push(`initialShuffle is one move (slot ${i + 1} to ${j + 1}) from the solution`);
        if (j > i) {
          const swapped = shuffle.slice();
          [swapped[i], swapped[j]] = [swapped[j]!, swapped[i]!];
          if (same(swapped, c.solution)) errors.push(`initialShuffle is one swap (slots ${i + 1}, ${j + 1}) from the solution`);
        }
      }
    }
  }

  // Per-wrong-cut feedback.
  for (const p of permutations(c.frameOrder)) {
    if (same(p, c.solution)) continue;
    const r = evaluateCut(p, c);
    if (r.correct) {
      errors.push(`wrong cut ${p.join(', ')} is accepted`);
      continue;
    }
    const k = r.constraint;
    try {
      const text = buildFeedback(k, p, c);
      const bSlot = p.indexOf(k.before) + 1;
      const aSlot = p.indexOf(k.after) + 1;
      const [lo, hi] = [Math.min(bSlot, aSlot), Math.max(bSlot, aSlot)];
      const clauseOf = (frame: FrameId, id: string): string | undefined => {
        const e = c.evidence[frame];
        return e ? [...e.directFacts, ...e.glassFacts].find((f) => f.id === id)?.clause : undefined;
      };
      const bClause = clauseOf(k.before, k.derivedFrom[0]);
      const aClause = clauseOf(k.after, k.derivedFrom[1]);
      const name = (f: FrameId): string => c.stamps[f]?.spokenName ?? f;
      if (!bClause || !aClause) errors.push(`cut ${p.join(', ')}: feedback clause missing`);
      else {
        if (!text.includes(`slot ${bSlot} (${name(k.before)}) shows ${bClause}`))
          errors.push(`cut ${p.join(', ')}: feedback does not cite ${k.before} at slot ${bSlot} with its fact`);
        if (!text.includes(`slot ${aSlot} (${name(k.after)}) shows ${aClause}`))
          errors.push(`cut ${p.join(', ')}: feedback does not cite ${k.after} at slot ${aSlot} with its fact`);
        if (text.indexOf(`slot ${lo} (`) > text.indexOf(`slot ${hi} (`))
          errors.push(`cut ${p.join(', ')}: feedback cites slots out of order`);
      }
      if (p[lo - 1] !== k.after) errors.push(`cut ${p.join(', ')}: lower slot does not hold the constraint's after frame`);
    } catch (e) {
      errors.push(`cut ${p.join(', ')}: ${(e as Error).message}`);
    }
  }

  return { ok: errors.length === 0, errors, satisfying };
}

/** Throws with the case id and every reason when validation fails. */
export function assertCaseValid(caseDef: CaseDefinition): void {
  const r = validateCase(caseDef);
  if (!r.ok) throw new Error(`Case "${caseDef.caseId}" failed validation: ${r.errors.join('; ')}`);
}
