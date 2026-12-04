// Attempt record and reducer for Porchlight. `step` is the only place an attempt is spent.
// Imports only board, engine, judge and plates: no solver, no Calendar data.
import type { Board } from './board';
import { computeState, posKey, type Pos } from './engine';
import { judgePlacement, type Sightline } from './judge';
import { derivePlates, progress } from './plates';

export type Outcome = 'playing' | 'escaped' | 'lost';
export interface AttemptRecord {
  attempt: 1 | 2 | 3;
  outcome: Outcome;
}

export interface RunState {
  boardId: string;
  candles: ReadonlySet<string>;
  marks: ReadonlySet<string>;
  /** The only attempt counter. */
  record: AttemptRecord;
  /** Only true when record.outcome === 'lost'. */
  practice: boolean;
}

export type Action =
  | { t: 'place'; pos: Pos }
  | { t: 'snuff'; pos: Pos }
  | { t: 'pencil'; pos: Pos }
  | { t: 'startPractice' };

export type GameEvent =
  | { t: 'placed'; pos: Pos }
  | { t: 'rejected'; pos: Pos; sightlines: Sightline[]; overfilled: Pos[] }
  | { t: 'snuffed'; pos: Pos }
  | { t: 'knock'; n: 1 | 2 | 3 }
  | { t: 'plateLatched'; key: string }
  | { t: 'plateUnlatched'; key: string }
  | { t: 'litUnfinished'; openSeals: number }
  | { t: 'litUnfinishedEnded' }
  | { t: 'escaped'; grade: 1 | 2 | 3 }
  | { t: 'lost' }
  | { t: 'practiceStarted' }
  | { t: 'practiceSolved' };

export const spentMarks = (r: AttemptRecord): 0 | 1 | 2 | 3 =>
  r.outcome === 'lost' ? 3 : ((r.attempt - 1) as 0 | 1 | 2);

export const grade = (r: AttemptRecord): '1/3' | '2/3' | '3/3' | 'X/3' | null =>
  r.outcome === 'escaped'
    ? (`${r.attempt}/3` as '1/3' | '2/3' | '3/3')
    : r.outcome === 'lost'
      ? 'X/3'
      : null;

export const attemptLabel = (r: AttemptRecord): string =>
  r.outcome === 'playing'
    ? `Attempt ${r.attempt} of 3`
    : r.outcome === 'escaped'
      ? `Escaped on attempt ${r.attempt} of 3`
      : 'Night over: 3 of 3 attempts used';

/** Label of the Snuff_Confirmation control; the accessible name equals it. */
export const snuffLabel = (r: AttemptRecord): string =>
  r.attempt === 3 ? 'Snuff candle · ends this night.' : 'Snuff candle · costs 1 attempt';

function isWindow(b: Board, p: Pos): boolean {
  return b.cells[p.r]?.[p.c]?.kind === 'window';
}

/** plateLatched / plateUnlatched events for Plates whose latch changed between two candle sets. */
function latchEvents(b: Board, before: ReadonlySet<string>, after: ReadonlySet<string>): GameEvent[] {
  const was = new Map(derivePlates(b, before).map((p) => [p.key, p.latched]));
  const events: GameEvent[] = [];
  for (const p of derivePlates(b, after)) {
    const prev = was.get(p.key) ?? false;
    if (p.latched && !prev) events.push({ t: 'plateLatched', key: p.key });
    else if (!p.latched && prev) events.push({ t: 'plateUnlatched', key: p.key });
  }
  return events;
}

/** litUnfinished / litUnfinishedEnded events when the phase crosses that state. */
function phaseEvents(b: Board, before: ReadonlySet<string>, after: ReadonlySet<string>): GameEvent[] {
  const was = progress(b, before).phase === 'litUnfinished';
  const now = progress(b, after);
  if (!was && now.phase === 'litUnfinished') return [{ t: 'litUnfinished', openSeals: now.openSeals }];
  if (was && now.phase !== 'litUnfinished') return [{ t: 'litUnfinishedEnded' }];
  return [];
}

/** Spend one attempt. At attempt 3 the night is lost. */
function knock(run: RunState, events: GameEvent[]): RunState {
  const n = run.record.attempt;
  events.push({ t: 'knock', n });
  if (n < 3) {
    return { ...run, record: { attempt: (n + 1) as 2 | 3, outcome: 'playing' } };
  }
  events.push({ t: 'lost' });
  return { ...run, record: { attempt: 3, outcome: 'lost' } };
}

function withoutKey(s: ReadonlySet<string>, k: string): Set<string> {
  const next = new Set(s);
  next.delete(k);
  return next;
}

export function step(run: RunState, a: Action, b: Board): { run: RunState; events: GameEvent[] } {
  const none = { run, events: [] as GameEvent[] };
  const events: GameEvent[] = [];

  if (a.t === 'startPractice') {
    if (run.record.outcome !== 'lost' || run.practice) return none;
    return { run: { ...run, practice: true }, events: [{ t: 'practiceStarted' }] };
  }

  const active = run.record.outcome === 'playing' || run.practice;
  if (!active) return none;

  if (a.t === 'pencil') {
    if (!isWindow(b, a.pos)) return none;
    const key = posKey(a.pos.r, a.pos.c);
    if (run.candles.has(key)) return none;
    const marks = new Set(run.marks);
    if (!marks.delete(key)) marks.add(key);
    return { run: { ...run, marks }, events };
  }

  const key = posKey(a.pos.r, a.pos.c);

  if (a.t === 'snuff') {
    if (!run.candles.has(key)) return none;
    const candles = withoutKey(run.candles, key);
    events.push({ t: 'snuffed', pos: a.pos }, ...latchEvents(b, run.candles, candles), ...phaseEvents(b, run.candles, candles));
    let next: RunState = { ...run, candles };
    if (run.practice) {
      if (computeState(b, candles).solved) events.push({ t: 'practiceSolved' });
      return { run: next, events };
    }
    next = knock(next, events);
    return { run: next, events };
  }

  // place
  if (!isWindow(b, a.pos) || run.candles.has(key)) return none;

  if (run.practice) {
    // Free play: no Judge, no Knock, no escape.
    const candles = new Set(run.candles);
    candles.add(key);
    events.push({ t: 'placed', pos: a.pos }, ...latchEvents(b, run.candles, candles), ...phaseEvents(b, run.candles, candles));
    if (computeState(b, candles).solved) events.push({ t: 'practiceSolved' });
    return { run: { ...run, candles, marks: withoutKey(run.marks, key) }, events };
  }

  const j = judgePlacement(b, run.candles, a.pos);
  if (!j.accepted) {
    events.push({ t: 'rejected', pos: a.pos, sightlines: j.sightlines, overfilled: j.overfilled });
    return { run: knock(run, events), events };
  }

  const candles = j.next;
  events.push({ t: 'placed', pos: a.pos }, ...latchEvents(b, run.candles, candles));
  const marks = withoutKey(run.marks, key);
  if (computeState(b, candles).solved) {
    events.push({ t: 'escaped', grade: run.record.attempt });
    return { run: { ...run, candles, marks, record: { attempt: run.record.attempt, outcome: 'escaped' } }, events };
  }
  events.push(...phaseEvents(b, run.candles, candles));
  return { run: { ...run, candles, marks }, events };
}
