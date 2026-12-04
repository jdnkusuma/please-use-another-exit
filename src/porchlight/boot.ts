// Porchlight routes. Every route runs through ui/controller.ts (the one shared input path).
//   (no param)        daily route: the Calendar night (data/daily.ts nightFor) for the current UTC date
//   ?board=reference  the Reference_Board, own Save_Store key
//   ?board=recovery   the Recovery_Board, own Save_Store key
// Practice_House opens from Help; it builds its own state and never touches a run save.
// Save and resume (task 7.6): `resolveStart` picks the run to open (v2 resume, v1 Legacy_Run, or a fresh night);
// the controller's `onChange` hook writes the run before any animation (Requirement 6.14).
// ?review=1 skips the premise (browser tests).
// Test hook: ?now=ISO or window.__porchlightNow (ISO string or ms) overrides the clock.
import { parseBoard, type Board } from './core/board';
import { dayIndex, houseLabel, puzzleNumber as legacyPuzzleNumber, utcDateString } from './core/daily';
import type { RunState } from './core/run';
import { legacyFromV1, loadRun, writeRun, type RunKind, type RunSaveV2 } from './core/run-save';
import { loadSave, writeSave, type SaveData } from './core/save';
import { DAILY_BOARDS, REFERENCE_BOARD } from './data/boards';
import { nightForBoardId, type CalendarNight } from './data/calendar';
import { CALENDAR, LAUNCH_DATE } from './data/calendar-data';
import { nightFor, puzzleNumber } from './data/daily';
import { RECOVERY_BOARD_ID, RECOVERY_BOARD_TEXT } from './data/recovery-board';
import { createAudio, cuesForEvents, readMuted, soundLabel, writeMuted } from './ui/audio';
import { createController, type Controller } from './ui/controller';
import { createHelp } from './ui/help';
import { mountPremise } from './ui/view';
import { createDoorMarks } from './ui/door-marks';
import { createPencil } from './ui/pencil';
import { createResultPart } from './ui/result';
import { createScene } from './ui/scene';
import { createSnuffPart } from './ui/snuff';

declare global {
  interface Window {
    __porchlightNow?: string | number;
  }
}

export type RouteName = RunKind;

/** The route a query string selects. Unknown `board` values fall back to the daily route. */
export function routeFor(search: string): RouteName {
  const b = new URLSearchParams(search).get('board');
  return b === 'reference' ? 'reference' : b === 'recovery' ? 'recovery' : 'daily';
}

function currentNow(): Date {
  const hook = window.__porchlightNow ?? new URLSearchParams(location.search).get('now');
  if (hook !== undefined && hook !== null && hook !== '') {
    const d = new Date(typeof hook === 'number' || /^\d+$/.test(hook) ? Number(hook) : hook);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return new Date();
}

function parse(text: string): Board {
  const parsed = parseBoard(text);
  if (!parsed.ok) throw new Error(parsed.error);
  return parsed.board;
}

/** The Calendar night for a UTC date (Requirements 1.10, 20.1). */
export function dailyNightFor(date: string): CalendarNight {
  const night = nightFor(date, CALENDAR, LAUNCH_DATE);
  if (!night) throw new Error('Calendar is empty');
  return night;
}

/** The daily board for a UTC date, from the Calendar. */
export function dailyBoardFor(date: string): Board {
  return parse(dailyNightFor(date).board);
}

/** The old seven-board board for a UTC date: the Legacy_Board of a v1 Legacy_Run. */
export function legacyBoardFor(date: string): Board {
  return parse(DAILY_BOARDS[dayIndex(date)]!);
}

function nightImprint(puzzle: number, date: string): string {
  return `Porchlight #${puzzle} \u00b7 ${formatDate(date)}`;
}

function formatDate(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

export interface RouteSetup {
  kind: RouteName;
  board: Board;
  boardId: string;
  /** UTC date for the daily route, null for the review routes. */
  date: string | null;
  imprint: string;
  puzzle: number | 'reference';
}

export function setupFor(kind: RouteName, now: Date): RouteSetup {
  if (kind === 'reference') {
    return { kind, board: parse(REFERENCE_BOARD), boardId: 'reference', date: null, imprint: 'Reference house', puzzle: 'reference' };
  }
  if (kind === 'recovery') {
    return { kind, board: parse(RECOVERY_BOARD_TEXT), boardId: RECOVERY_BOARD_ID, date: null, imprint: 'Recovery house', puzzle: 'reference' };
  }
  const date = utcDateString(now);
  const night = dailyNightFor(date);
  const puzzle = puzzleNumber(date, LAUNCH_DATE);
  return {
    kind,
    board: parse(night.board),
    boardId: night.boardId,
    date,
    imprint: nightImprint(puzzle, date),
    puzzle,
  };
}

/** What boot opens: a scored night (fresh or resumed), or an unscored Legacy_Run from a v1 record. */
export interface StartPlan {
  legacy: boolean;
  setup: RouteSetup;
  /** Resumed run state, or undefined for a fresh night. */
  initial?: Partial<Omit<RunState, 'boardId'>>;
  premiseSeen: boolean;
  muted: boolean;
  /** UTC date of today, for the switch control. */
  today: string;
  /** True when the open run is on an earlier date's board than today (Requirement 14.3, 14.15). */
  stale: boolean;
}

function setupForNight(night: CalendarNight, date: string, puzzle: number): RouteSetup {
  return {
    kind: 'daily',
    board: parse(night.board),
    boardId: night.boardId,
    date,
    imprint: nightImprint(puzzle, date),
    puzzle,
  };
}

/** The board a saved boardId names on this route, or null when this build does not contain it (Requirement 14.4). */
function setupForSavedId(kind: RouteName, boardId: string, today: RouteSetup): RouteSetup | null {
  if (kind !== 'daily') return boardId === today.boardId ? today : null;
  const night = nightForBoardId(boardId);
  return night ? setupForNight(night, night.date, night.night) : null;
}

/**
 * Decide what to open from the Save_Store (Requirements 14.2, 14.4 to 14.6, 14.8, 14.11, 14.12).
 * Invalid, missing or unavailable storage starts a fresh Scored_Night. Never throws.
 */
export function resolveStart(
  kind: RouteName,
  now: Date,
  storage?: Pick<Storage, 'getItem'>,
): StartPlan {
  const today = setupFor(kind, now);
  const todayDate = utcDateString(now);
  const fresh = (seenFrom?: { premiseSeen: boolean; muted: boolean } | null): StartPlan => ({
    legacy: false,
    setup: today,
    premiseSeen: seenFrom?.premiseSeen ?? false,
    muted: seenFrom?.muted ?? false,
    today: todayDate,
    stale: false,
  });

  // Lenient read first: it names the board, so the strict read can check the record against that board.
  const lenient = loadRun(undefined, kind, storage);
  if (lenient) {
    const named = setupForSavedId(kind, lenient.boardId, today);
    const rec = named ? loadRun(named.board, kind, storage) : null;
    if (named && rec) {
      const stale = kind === 'daily' && named.boardId !== today.boardId;
      // A win from an earlier date is finished business: today opens as a fresh night.
      if (!(stale && rec.outcome === 'escaped')) {
        return {
          legacy: false,
          setup: named,
          initial: {
            candles: new Set(rec.candles),
            marks: new Set(rec.marks),
            record: { attempt: rec.attempt, outcome: rec.outcome },
            practice: rec.practice,
          },
          premiseSeen: rec.premiseSeen,
          muted: rec.muted,
          today: todayDate,
          stale,
        };
      }
    }
    return fresh(lenient);
  }

  if (kind === 'daily') {
    const v1 = loadSave(undefined, storage as Pick<Storage, 'getItem'> | undefined);
    if (v1) {
      if (v1.completed) return fresh(v1);
      try {
        const board = legacyBoardFor(v1.date);
        const checked = loadSave(board, storage as Pick<Storage, 'getItem'> | undefined);
        if (checked) {
          const legacy = legacyFromV1(checked);
          return {
            legacy: true,
            setup: {
              kind,
              board,
              boardId: legacy.boardId,
              date: checked.date,
              imprint: `${houseLabel(checked.date)} \u00b7 ${formatDate(checked.date)}`,
              puzzle: legacyPuzzleNumber(checked.date),
            },
            initial: { candles: legacy.candles, marks: legacy.marks, record: legacy.record, practice: false },
            premiseSeen: checked.premiseSeen,
            muted: checked.muted,
            today: todayDate,
            stale: false,
          };
        }
      } catch {
        /* unknown date: fall through to a fresh night */
      }
      return fresh(v1);
    }
  }
  return fresh();
}

function runRecord(run: RunState, date: string, premiseSeen: boolean, muted: boolean): RunSaveV2 {
  return {
    v: 2,
    boardId: run.boardId,
    generatorVersion: 0,
    date,
    candles: [...run.candles],
    marks: [...run.marks],
    attempt: run.record.attempt,
    outcome: run.record.outcome,
    practice: run.practice,
    premiseSeen,
    muted,
  };
}

export function boot(root: HTMLElement): Controller {
  const kind = routeFor(location.search);
  const now = currentNow();
  const nightParam = new URLSearchParams(location.search).get('night') ?? '';
  const archive = kind === 'daily' && /^\d+$/.test(nightParam) ? CALENDAR[Number(nightParam) - 1] : undefined;
  const plan: StartPlan = archive ? {
    legacy: false,
    setup: { ...setupForNight(archive, archive.date, archive.night), imprint: `Collection #${archive.night} · ${formatDate(archive.date)}` },
    premiseSeen: true,
    muted: false,
    today: utcDateString(now),
    stale: false,
  } : resolveStart(kind, now);
  const setup = plan.setup;
  const review = new URLSearchParams(location.search).get('review') === '1';
  let premiseSeen = plan.premiseSeen;
  let muted = plan.muted || readMuted() === true;
  const saveDate = setup.date ?? utcDateString(now);
  // Scene is chosen by CSS media query; mirrored here so tests and scripts can read it.
  root.classList.add('stage');
  const sceneQuery = window.matchMedia?.('(min-width: 1024px) and (min-height: 600px)');
  const syncScene = (): void => {
    root.dataset['scene'] = sceneQuery?.matches ? 'desktop' : 'phone';
  };
  syncScene();
  sceneQuery?.addEventListener?.('change', syncScene);
  window.addEventListener('resize', syncScene); // WebKit can miss the media change after setViewportSize
  root.dataset['route'] = kind;
  if (setup.date) root.dataset['puzzleDate'] = setup.date;

  // .backdrop shows the baked street (public/porchlight/street-*.jpg, chosen in CSS by scene).
  root.innerHTML =
    `<div class="backdrop" aria-hidden="true"></div>` +
    `<header class="title-block" data-face="title"><div class="tb-head"><h1>Porchlight</h1><p class="imprint">${setup.imprint}</p></div>` +
    `<div class="controls"><button type="button" aria-haspopup="dialog">Help</button></div></header>`;

  const help = createHelp(root, () => root.querySelector<HTMLElement>('.controls button'));
  const helpBtn = root.querySelector<HTMLButtonElement>('.controls button')!;
  helpBtn.addEventListener('click', () => help.open(helpBtn));

  if (kind === 'daily') {
    const collection = document.createElement('dialog');
    collection.className = 'house-collection';
    collection.setAttribute('aria-labelledby', 'collection-title');
    collection.innerHTML =
      '<form action="./" method="get"><h2 id="collection-title">House collection</h2>' +
      '<p>Browse the calendar. Your daily run is kept separate.</p>' +
      `<label for="collection-night">House number (1–${CALENDAR.length})</label>` +
      `<input id="collection-night" name="night" type="number" min="1" max="${CALENDAR.length}" value="${archive?.night ?? dailyNightFor(plan.today).night}" required>` +
      '<div class="collection-actions"><button type="submit">Open house</button><a href="./">Today’s house</a></div>' +
      '<button type="button" class="collection-close" aria-label="Close collection">×</button></form>';
    collection.querySelector('.collection-close')?.addEventListener('click', () => collection.close());
    root.appendChild(collection);

    const browse = document.createElement('button');
    browse.type = 'button';
    browse.className = 'collection-toggle';
    browse.textContent = 'Houses';
    browse.setAttribute('aria-haspopup', 'dialog');
    browse.addEventListener('click', () => collection.showModal());
    root.querySelector('.controls')?.appendChild(browse);
  }

  // Save before anything plays (Requirement 6.14). A Legacy_Run keeps writing its v1 record (Requirement 14.9).
  const persist = (run: RunState): void => {
    if (archive) return;
    if (plan.legacy) {
      const v1: SaveData = {
        v: 1,
        date: saveDate,
        candles: [...run.candles],
        completed: run.record.outcome === 'escaped',
        premiseSeen,
        muted,
      };
      writeSave(v1);
    } else {
      writeRun(runRecord(run, saveDate, premiseSeen, muted), kind);
    }
  };

  // Switch to today's puzzle (Requirements 14.3, 14.10, 14.15): start a fresh record for today, then reload.
  const switchBtn = document.createElement('button');
  switchBtn.type = 'button';
  switchBtn.className = 'switch-today';
  switchBtn.textContent = "Today's puzzle";
  switchBtn.hidden = true;
  switchBtn.addEventListener('click', () => {
    if (!plan.legacy) {
      const today = utcDateString(currentNow());
      const fresh: RunState = {
        boardId: dailyNightFor(today).boardId,
        candles: new Set(),
        marks: new Set(),
        record: { attempt: 1, outcome: 'playing' },
        practice: false,
      };
      writeRun(runRecord(fresh, today, premiseSeen, muted), kind);
    }
    location.reload();
  });
  root.querySelector('.controls')?.appendChild(switchBtn);
  // The date changed while the page was open (Requirement 14.3): offer today's puzzle on the next visibility change.
  let dateRolled = false;
  const syncSwitch = (run: RunState): void => {
    switchBtn.hidden = !!archive || !(plan.legacy ? run.record.outcome === 'escaped' : plan.stale || dateRolled);
  };

  // Sound: starts only after the first user interaction; init failure continues silently (Requirements 13.7, 13.8).
  const audio = createAudio(muted);
  const soundBtn = document.createElement('button');
  soundBtn.type = 'button';
  soundBtn.className = 'sound-toggle';
  soundBtn.setAttribute('aria-pressed', String(!muted));
  soundBtn.textContent = soundLabel(muted);
  soundBtn.addEventListener('click', () => {
    muted = !muted;
    audio.setMuted(muted);
    writeMuted(muted);
    soundBtn.textContent = soundLabel(muted);
    soundBtn.setAttribute('aria-pressed', String(!muted));
    persist(controller.getRun());
  });
  root.querySelector('.controls')?.appendChild(soundBtn);
  const unlockAudio = (): void => {
    void audio.unlock().catch(() => {});
  };
  for (const type of ['pointerdown', 'keydown'] as const) root.addEventListener(type, unlockAudio, { once: true, capture: true });
  document.addEventListener('visibilitychange', () => {
    audio.visibilityChanged();
    if (!document.hidden && kind === 'daily' && utcDateString(currentNow()) !== plan.today) {
      dateRolled = true;
      syncSwitch(controller.getRun());
    }
  });

  const scene = createScene({ cue: (cue) => audio.cue(cue) });
  const controller = createController({
    root,
    board: setup.board,
    boardId: setup.boardId,
    ...(plan.initial ? { initial: plan.initial } : {}),
    ...(plan.legacy ? { legacy: true } : {}),
    onChange: (run) => {
      persist(run);
      syncSwitch(run);
    },
    onEvents: (events, run) => {
      scene.onEvents(events, run);
      // The knock cue belongs to the scene, which plays it after the cause display (Requirement 11.1).
      const toPlay = plan.legacy ? events : events.filter((e) => e.t !== 'knock');
      for (const cue of cuesForEvents(toPlay)) audio.cue(cue);
    },
  });
  if (!plan.legacy) {
    controller.use({
      pencil: createPencil(),
      snuff: createSnuffPart(),
      result: createResultPart({ puzzle: setup.puzzle, collection: !!archive }),
      doorMarks: createDoorMarks(),
      scene,
    });
  }
  syncSwitch(controller.getRun());

  // The premise: shown once on a fresh, unfinished scored night, retired on the first Gesture (Requirement 9.3).
  const completed = controller.getRun().record.outcome !== 'playing';
  if (!plan.legacy && !review && !premiseSeen && !completed) {
    const premise = mountPremise(root, {
      onSeen: () => {
        premiseSeen = true;
        persist(controller.getRun());
      },
    });
    const house = controller.ctx.house;
    const retireOnKey = (e: KeyboardEvent): void => {
      if (e.key === 'Enter' || e.key === ' ' || e.key.toLowerCase() === 'p') retire();
    };
    const retire = (): void => {
      premise.retire();
      house.removeEventListener('pointerdown', retire, true);
      house.removeEventListener('click', retire, true);
      root.removeEventListener('keydown', retireOnKey, true);
    };
    house.addEventListener('pointerdown', retire, true);
    house.addEventListener('click', retire, true);
    root.addEventListener('keydown', retireOnKey, true);
  }
  return controller;
}
