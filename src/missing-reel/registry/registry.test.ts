// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { LAUNCH_SET } from '../cases/index';
import { createCaseRegistry } from './case-registry';
import { createHistoryStore, HISTORY_KEY } from './history-store';
import { createIntroView } from '../ui/intro-view';
import { createHudView } from '../ui/hud-view';

const DAY = 86_400_000;
const reg = createCaseRegistry(LAUNCH_SET);

function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => { m.set(k, v); },
    removeItem: (k: string) => { m.delete(k); },
    clear: () => m.clear(),
    key: () => null,
    get length() { return m.size; },
  } as Storage;
}

describe('case registry', () => {
  it('daily index is utcDay mod launchCount over several days', () => {
    for (let d = 20000; d < 20006; d++) {
      expect(reg.getDailyCase(d * DAY + 5).caseId).toBe(LAUNCH_SET[d % LAUNCH_SET.length]!.caseId);
    }
  });
  it('the session case is fixed at the start timestamp across midnight UTC', () => {
    const start = 20001 * DAY - 1000;
    const s = reg.selectSession('', start);
    expect(s.caseDef.caseId).toBe(reg.getDailyCase(start).caseId);
    expect(reg.getDailyCase(start + 2000).caseId).not.toBe(s.caseDef.caseId);
  });
  it('practice is always lobby-leak and writes nothing', () => {
    const s = reg.selectSession('?mode=practice', 20001 * DAY);
    expect(s).toMatchObject({ mode: 'practice', writesHistory: false });
    expect(s.caseDef.caseId).toBe('lobby-leak');
  });
  it('?case= reviews a known case without writing, and ignores unknown values', () => {
    const r = reg.selectSession('?case=projection-booth', 0);
    expect(r).toMatchObject({ mode: 'review', writesHistory: false });
    expect(r.caseDef.caseId).toBe('projection-booth');
    const u = reg.selectSession('?case=nope', 20001 * DAY);
    expect(u).toMatchObject({ mode: 'daily', writesHistory: true });
    expect(u.caseDef.caseId).toBe(reg.getDailyCase(20001 * DAY).caseId);
  });
});

describe('history store', () => {
  it('records and reads solves', () => {
    const store = createHistoryStore(memoryStorage);
    const st = memoryStorage();
    const s = createHistoryStore(() => st);
    expect(s.hasSolved('lobby-leak')).toBe(false);
    s.recordSolve('lobby-leak');
    expect(s.hasSolved('lobby-leak')).toBe(true);
    expect(JSON.parse(st.getItem(HISTORY_KEY)!)).toEqual(['lobby-leak']);
    expect(store.read()).toEqual([]);
  });
  it('reads as empty when storage throws', () => {
    const boom = (): Storage => { throw new Error('denied'); };
    const s = createHistoryStore(boom);
    expect(s.read()).toEqual([]);
    expect(s.recordSolve('x')).toBe(false);
    const bad = { getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('x'); } } as unknown as Storage;
    expect(createHistoryStore(() => bad).hasSolved('x')).toBe(false);
  });
  it('treats corrupt data as empty', () => {
    const st = memoryStorage();
    st.setItem(HISTORY_KEY, '{oops');
    expect(createHistoryStore(() => st).read()).toEqual([]);
  });
});

describe('intro and review selector', () => {
  it('shows the shift note and repeat notice', () => {
    const host = document.createElement('div');
    createIntroView(host).show({ title: 'T', onStart() {}, caseCount: 2, played: true });
    expect(host.textContent).toContain('The booth was empty.');
    expect(host.textContent).toContain('You have played this case before.');
    createIntroView(host).show({ title: 'T', onStart() {}, caseCount: 2 });
    expect(host.textContent).not.toContain('played this case');
  });
  it('lists every case by title and caseId and calls back', () => {
    const host = document.createElement('div');
    const picked: string[] = [];
    createHudView(host, {
      title: 'T', onToggleMute: () => false,
      cases: LAUNCH_SET.map((c) => ({ caseId: c.caseId, title: c.title })),
      onReview: (id) => picked.push(id),
    });
    const entries = host.querySelectorAll<HTMLButtonElement>('.review-entry');
    expect(entries.length).toBe(LAUNCH_SET.length);
    LAUNCH_SET.forEach((c, i) => {
      expect(entries[i]!.textContent).toContain(c.title);
      expect(entries[i]!.textContent).toContain(c.caseId);
    });
    entries[1]!.click();
    expect(picked).toEqual([LAUNCH_SET[1]!.caseId]);
  });
});
