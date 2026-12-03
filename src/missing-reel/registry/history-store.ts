export const HISTORY_KEY = 'missing-reel.history.v1';

export interface HistoryStore {
  /** Case ids solved in daily sessions. Empty when storage is unavailable. */
  read(): string[];
  hasSolved(caseId: string): boolean;
  /** Records a daily solve. Returns false when storage is unavailable. */
  recordSolve(caseId: string): boolean;
}

function defaultStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** localStorage wrapper. Every access is inside try/catch so unavailable storage reads as empty. */
export function createHistoryStore(getStorage: () => Storage | null = defaultStorage): HistoryStore {
  const read = (): string[] => {
    try {
      const raw = getStorage()?.getItem(HISTORY_KEY);
      if (!raw) return [];
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
    } catch {
      return [];
    }
  };
  return {
    read,
    hasSolved: (caseId) => read().includes(caseId),
    recordSolve(caseId) {
      try {
        const storage = getStorage();
        if (!storage) return false;
        const ids = read();
        if (!ids.includes(caseId)) ids.push(caseId);
        storage.setItem(HISTORY_KEY, JSON.stringify(ids));
        return true;
      } catch {
        return false;
      }
    },
  };
}
