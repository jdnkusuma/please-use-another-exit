import { getPuzzleIndexForTimestamp } from '../../services/daily-run';
import type { CaseDefinition } from '../types';

export type SessionMode = 'daily' | 'practice' | 'review';

export interface CaseSession {
  mode: SessionMode;
  caseDef: CaseDefinition;
  /** True only for daily sessions: the only mode that writes history. */
  writesHistory: boolean;
}

export interface CaseRegistry {
  launchSet: readonly CaseDefinition[];
  /** Daily case for a timestamp: index utcDay mod launchCount. */
  getDailyCase(sessionStartMs: number): CaseDefinition;
  /** Practice always serves lobby-leak. */
  getPracticeCase(): CaseDefinition;
  getCase(caseId: string): CaseDefinition | undefined;
  /** Chooses the session from the query string. `sessionStartMs` is read once by the caller. */
  selectSession(search: string, sessionStartMs: number): CaseSession;
}

export const PRACTICE_CASE_ID = 'lobby-leak';

export function createCaseRegistry(launchSet: readonly CaseDefinition[]): CaseRegistry {
  if (launchSet.length === 0) throw new Error('The launch set is empty.');
  const getCase = (id: string): CaseDefinition | undefined => launchSet.find((c) => c.caseId === id);
  const getDailyCase = (ms: number): CaseDefinition =>
    launchSet[getPuzzleIndexForTimestamp(ms, launchSet.length)] as CaseDefinition;
  const getPracticeCase = (): CaseDefinition => getCase(PRACTICE_CASE_ID) ?? (launchSet[0] as CaseDefinition);
  return {
    launchSet,
    getDailyCase,
    getPracticeCase,
    getCase,
    selectSession(search, sessionStartMs) {
      const params = new URLSearchParams(search);
      const id = params.get('case');
      const reviewed = id === null ? undefined : getCase(id);
      if (reviewed) return { mode: 'review', caseDef: reviewed, writesHistory: false };
      if (params.get('mode') === 'practice') return { mode: 'practice', caseDef: getPracticeCase(), writesHistory: false };
      return { mode: 'daily', caseDef: getDailyCase(sessionStartMs), writesHistory: true };
    },
  };
}
