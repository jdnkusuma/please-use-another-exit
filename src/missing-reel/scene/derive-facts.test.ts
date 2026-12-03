import { describe, expect, it } from 'vitest';
import { LAUNCH_SET } from '../cases/index';
import { deriveFactIds } from './derive-facts';
import type { CaseDefinition, FrameId } from '../types';

const declared = (c: CaseDefinition, f: FrameId, withGlass = true): string[] =>
  [...c.evidence[f]!.directFacts, ...(withGlass ? c.evidence[f]!.glassFacts : [])].map((x) => x.id).sort();

describe('deriveFactIds', () => {
  for (const c of LAUNCH_SET) {
    for (const frame of c.frameOrder) {
      it(`${c.caseId}/${frame}: scene encodes the declared facts`, () => {
        const derived = deriveFactIds(c.scenes[frame]!, frame);
        expect(derived).toEqual(declared(c, frame));
      });
    }
  }

  it('booth low-quality glass encodes the same facts as the standard path', () => {
    const booth = LAUNCH_SET.find((c) => c.caseId === 'projection-booth')!;
    for (const frame of booth.frameOrder) {
      expect(deriveFactIds(booth.scenes[frame]!, frame, booth.lowGlass![frame])).toEqual(
        deriveFactIds(booth.scenes[frame]!, frame),
      );
    }
  });

  it('booth glass facts are exactly the declared glass facts', () => {
    const booth = LAUNCH_SET.find((c) => c.caseId === 'projection-booth')!;
    for (const frame of booth.frameOrder) {
      const glassIds = booth.evidence[frame]!.glassFacts.map((x) => x.id);
      const derived = deriveFactIds(booth.scenes[frame]!, frame).filter((i) => i.includes('.glass-'));
      expect(derived).toEqual(glassIds);
    }
  });

  it('every constraint fact is derivable from its frame scene', () => {
    for (const c of LAUNCH_SET) {
      for (const k of c.constraints) {
        expect(deriveFactIds(c.scenes[k.before]!, k.before)).toContain(k.derivedFrom[0]);
        expect(deriveFactIds(c.scenes[k.after]!, k.after)).toContain(k.derivedFrom[1]);
      }
    }
  });
});
