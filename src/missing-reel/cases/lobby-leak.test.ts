import { describe, expect, it } from 'vitest';
import { lobbyLeak as c } from './lobby-leak';
import { LAUNCH_SET } from './index';
import { buildFeedback } from '../core/feedback';
import { evaluateCut } from '../core/case-evaluator';
import { validateCase } from '../core/case-validator';
import type { LobbySceneState } from '../types';

const REQ_15_8 =
  'In your cut, slot 1 (Ladder) shows the waterline past the tile seam and slot 4 (Anchor) shows the waterline short of the tile seam. A waterline does not retreat across a seam, so these two slots cannot stand in that arrangement.';

describe('lobby-leak case', () => {
  it('is registered and valid', () => {
    expect(LAUNCH_SET.map((x) => x.caseId)).toEqual(['lobby-leak', 'projection-booth']);
    expect(validateCase(c).errors).toEqual([]);
  });

  it('produces the Requirement 15.8 text verbatim for ladder, comet, key, anchor', () => {
    const cut = ['ladder', 'comet', 'key', 'anchor'];
    const r = evaluateCut(cut, c);
    if (r.correct) throw new Error('expected wrong cut');
    expect(r.constraint.id).toBe('lobby-seam');
    expect(buildFeedback(r.constraint, cut, c)).toBe(REQ_15_8);
  });

  it('accepts only the solution', () => {
    expect(evaluateCut(c.solution, c).correct).toBe(true);
  });

  it('has water outlines with the specified minimum z and no chronology words in observations', () => {
    const minZ = (f: string) =>
      Math.min(...(c.scenes[f] as LobbySceneState).water.outline.map((p) => p[1]));
    expect(minZ('anchor')).toBeCloseTo(0.3);
    expect(minZ('ladder')).toBeCloseTo(-0.45);
    expect(minZ('key')).toBeCloseTo(-1.25);
    const banned = /\b(previous view|again|earlier|later|before|after|then|next|first|last|still)\b/i;
    for (const e of Object.values(c.evidence))
      for (const f of e.directFacts) expect(f.observation).not.toMatch(banned);
    expect(c.discovery.entries).toHaveLength(5);
  });
});
