import type { CaseDefinition } from '../types';
import { assertCaseValid } from '../core/case-validator';
import { lobbyLeak } from './lobby-leak';
import { projectionBooth } from './projection-booth';
export const LAUNCH_SET: CaseDefinition[] = [lobbyLeak, projectionBooth];
// Fail loudly at import if any launch case is invalid.
LAUNCH_SET.forEach(assertCaseValid);
