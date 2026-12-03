import type { DrawerId, GameEvent, GestureState, NightConfig, Place, RoomState, StationId } from '../types';
import { EMPTY_CARRY, pickUp, seatOnSpindle, spindleAccepts } from './carried-item';
import { INITIAL_GESTURE, reduceGesture } from './gesture';
import {
  COLLAR_KEY_SHIFT_STEP_DEG,
  COLLAR_KEY_STEP_DEG,
  COLLAR_TAP_STEP_DEG,
  KEY_SHIFT_STEP_FRACTION,
  KEY_STEP_FRACTION,
  TAP_STEP_FRACTION,
  alignmentError, focusError, isAligned, isFocused,
  carriageFromPointer,
  carriagePosition,
  collarFromPointerAngle,
  createCarriageSettle,
  stepByFixedAmount,
  stepCarriage,
  stepCollarByFixedAmount,
  stepMotor,
  trackStep,
} from './projector-math';
import { DOOR_CLOSED, pushDoor, stepDoorSwingWithEvents } from './door-swing';
import { createGlide, easeValue, isEaseDone, stepEase, type EaseState } from './ease';
import { resolveTicketLight, type TicketLight } from './night-config';
import {
  createSpring,
  isSpringAtRest,
  kickSpring,
  setSpringTarget,
  stepSpring,
  type SpringState,
} from './spring';
import { dispatchTap, goBack, navigateTo } from './stations';

// ---------------------------------------------------------------------------
// Interactable ids. Kept equal to the `userData` ids set by props/*.ts.
// ---------------------------------------------------------------------------
export const PUSH_BAR_ID = 'pushBar'; // props/street-door.ts StreetDoorHitId
export const STREET_DOOR_ID = 'streetDoor';
export const LATCH_ID = 'latch';
export const TICKET_ID = 'ticket'; // props/ticket.ts TICKET_ID
export const LIGHT_COUNTER_ID = 'lightCounter'; // props/light-counter.ts COUNTER_INTERACTABLE_ID
export const COUNTER_LAMP_ID = 'counterLamp';
export const COUNTER_GUIDE_ID = 'counterGuide';

// Projector ids. props/projector.ts uses the same strings.
export const SPINDLE_ID = 'spindle';
export const PROJECTOR_SWITCH_ID = 'projectorSwitch';
export const TRACK_LEFT_ID = 'trackLeft';
export const TRACK_RIGHT_ID = 'trackRight';
export const CARRIAGE_ID = 'carriage';
export const COLLAR_LEFT_ID = 'collarLeft';
export const COLLAR_RIGHT_ID = 'collarRight';
export const COLLAR_ID = 'collar';
/** The film reel found in the archive. */
export const REEL_ID = 'reel';

export const INTERACTABLE_IDS = {
  spindle: SPINDLE_ID,
  projectorSwitch: PROJECTOR_SWITCH_ID,
  trackLeft: TRACK_LEFT_ID,
  trackRight: TRACK_RIGHT_ID,
  carriage: CARRIAGE_ID,
  collarLeft: COLLAR_LEFT_ID,
  collarRight: COLLAR_RIGHT_ID,
  collar: COLLAR_ID,
  reel: REEL_ID,
  pushBar: PUSH_BAR_ID,
  streetDoor: STREET_DOOR_ID,
  latch: LATCH_ID,
  ticket: TICKET_ID,
  lightCounter: LIGHT_COUNTER_ID,
  counterLamp: COUNTER_LAMP_ID,
  counterGuide: COUNTER_GUIDE_ID,
} as const;

/** Corner of the Light_Counter guide (props/light-counter.ts GUIDE_CORNER_INDEX). */
const GUIDE_CORNER = 2;

// ---------------------------------------------------------------------------
// Tuning
// ---------------------------------------------------------------------------
export const PUSH_BAR_TRAVEL_M = 0.03; // 20-40 mm band (Req 17.1)
const PUSH_BAR_STIFFNESS = 400;
const PUSH_BAR_HOLD_S = 0.12;
/** Slide from the Door_Gap to the floor rest position; must finish within 1.5 s (Req 5.5). */
export const TICKET_SLIDE_S = 1.2;

export const TICKET_FLOOR_PLACE: Place = { station: 'door', x: 0, y: 0.01, z: -4.6 };
export const TICKET_COUNTER_PLACE: Place = { station: 'counter', x: 1.52, y: 0.94, z: -2 };
export const ARCHIVE_REEL_PLACE: Place = { station: 'cabinet', x: -1.02, y: 0.82, z: -2.55 };

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------
export type ProgressEvent =
  | 'ticketPickedUp'
  | 'ticketLaid'
  | 'ticketLightShown'
  | 'reelPickedUp'
  | 'reelSeated'
  | 'projectorStarted';

export type CueName = 'door-knock' | 'paper-pickup' | 'glass-tap';
export interface Cue {
  cue: CueName;
  /** Caption_Line shown when captions are on. */
  caption: string;
}

export interface ControllerState extends RoomState {
  pushBar: SpringState;
  /** Seconds the Push_Bar stays pressed before it is released. 0 when released. */
  pushBarHold: number;
  latchReleased: boolean;
  /** Ticket slide from the Door_Gap to the floor; null before spawn and after it settles or is picked up. */
  ticketSlide: EaseState | null;
  /** Corner of the Ticket that faces the guide when it lies on the counter. */
  ticketCorner: number;
  /** Ticket_Light has been shown at least once this run. */
  ticketLightSeen: boolean;
  /** Projector_Switch position; the motor runs only when this is on and a Reel is seated. */
  switchOn: boolean;
  /** Carriage settle toward its resting value; null while dragging or at rest. */
  carriageSettle: EaseState | null;
  /** Pointer state of the active drag. */
  gesture: GestureState;
  /** Part under the active drag, or null. */
  dragTarget: 'carriage' | 'collar' | null;
  progressLog: ProgressEvent[];
  /** One-shot audio/caption cues; the host drains them with `takeCues`. */
  pendingCues: Cue[];
}

export interface RunPrefs {
  reducedMotion?: boolean;
  soundOn?: boolean;
  captionsOn?: boolean;
}

/** The canonical initial state. Used on first load and by Play again (Property 18). */
export function resetRun(nightConfig: NightConfig, prefs: RunPrefs = {}): ControllerState {
  return {
    station: 'door',
    stationHistory: [],
    carry: { ...EMPTY_CARRY },
    door: { ...DOOR_CLOSED },
    ticketSpawned: false,
    ticketOnCounter: false,
    openDrawer: null,
    reelSeated: false,
    motor: { speed: 0, phase: 'off' },
    carriagePos: nightConfig.track.min,
    collarAngleDeg: 0,
    dwell: { elapsed: 0, released: false },
    elapsedSinceProgress: 0,
    reducedMotion: prefs.reducedMotion ?? false,
    soundOn: prefs.soundOn ?? false,
    captionsOn: prefs.captionsOn ?? false,
    menuOpen: false,
    nightConfig,
    pushBar: createSpring({ stiffness: PUSH_BAR_STIFFNESS, travel: [0, PUSH_BAR_TRAVEL_M] }),
    pushBarHold: 0,
    latchReleased: false,
    ticketSlide: null,
    ticketCorner: GUIDE_CORNER,
    ticketLightSeen: false,
    switchOn: false,
    carriageSettle: null,
    gesture: { ...INITIAL_GESTURE },
    dragTarget: null,
    progressLog: [],
    pendingCues: [],
  };
}

// ---------------------------------------------------------------------------
// Derived views
// ---------------------------------------------------------------------------
export type TicketLocation = 'none' | 'floor' | 'hand' | 'counter';

export function ticketLocation(s: ControllerState): TicketLocation {
  if (s.carry.carried?.kind === 'ticket') return 'hand';
  if (s.ticketOnCounter) return 'counter';
  return s.ticketSpawned ? 'floor' : 'none';
}

/** 0 at the Door_Gap, 1 settled on the floor. */
export function ticketSlideProgress(s: ControllerState): number {
  if (s.ticketSlide) return easeValue(s.ticketSlide);
  return s.ticketSpawned ? 1 : 0;
}

export function ticketFitted(s: ControllerState): boolean {
  return resolveTicketLight(s.nightConfig, s.ticketOnCounter, s.ticketCorner, GUIDE_CORNER) !== null;
}

/** Ticket_Light symbols, or null when hidden (Req 7.5, 7.10). */
export function ticketLight(s: ControllerState): TicketLight | null {
  return resolveTicketLight(s.nightConfig, s.ticketOnCounter, s.ticketCorner, GUIDE_CORNER);
}

/** Station an interactable is operated from, or null for an unknown id (tap ignored). */
export function interactableStation(s: ControllerState, id: string): StationId | null {
  if (/^drawer-(moon|bell|star)-(moon|bell|star)$/.test(id)) return 'cabinet';
  switch (id) {
    case PUSH_BAR_ID:
    case STREET_DOOR_ID:
    case LATCH_ID:
      return 'door';
    case LIGHT_COUNTER_ID:
    case COUNTER_LAMP_ID:
    case COUNTER_GUIDE_ID:
      return 'counter';
    case TICKET_ID: {
      const loc = ticketLocation(s);
      if (loc === 'floor') return 'door';
      if (loc === 'counter') return 'counter';
      return null;
    }
    case 'projectorBody':
    case SPINDLE_ID:
    case PROJECTOR_SWITCH_ID:
    case TRACK_LEFT_ID:
    case TRACK_RIGHT_ID:
    case CARRIAGE_ID:
    case COLLAR_LEFT_ID:
    case COLLAR_RIGHT_ID:
    case COLLAR_ID:
      return 'projector';
    case REEL_ID:
      return drawerReelAvailable(s) ? 'cabinet' : null;
    default:
      return null;
  }
}

/** Only the open, occupied archive drawer exposes its reel. */
export function drawerReelAvailable(s: ControllerState): boolean {
  return s.openDrawer === s.nightConfig.reelDrawer && !s.reelSeated && s.carry.carried?.kind !== 'reel';
}

// ---------------------------------------------------------------------------
// Progress and cues
// ---------------------------------------------------------------------------
function withProgress(s: ControllerState, ev: ProgressEvent): ControllerState {
  return { ...s, elapsedSinceProgress: 0, progressLog: [...s.progressLog, ev] };
}

function withCue(s: ControllerState, cue: Cue): ControllerState {
  return { ...s, pendingCues: [...s.pendingCues, cue] };
}

/** Drain queued cues. */
export function takeCues(s: ControllerState): { cues: Cue[]; state: ControllerState } {
  if (s.pendingCues.length === 0) return { cues: [], state: s };
  return { cues: s.pendingCues, state: { ...s, pendingCues: [] } };
}

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------
/** Req 4.2 / 4.3: a tap glides or operates, never both. */
export function onTap(state: ControllerState, interactableId: string): ControllerState {
  const target = interactableStation(state, interactableId);
  if (target === null) return state; // empty or unknown hit: no-op, no error
  if (dispatchTap(state.station, target) === 'glide') {
    const nav = navigateTo({ station: state.station, history: state.stationHistory }, target);
    return { ...state, station: nav.station, stationHistory: nav.history };
  }
  return operate(state, interactableId);
}

function operate(state: ControllerState, id: string): ControllerState {
  if (id.startsWith('drawer-')) {
    if (!state.ticketLightSeen) return state;
    const drawer = id.slice(7) as DrawerId;
    return {...state,openDrawer:state.openDrawer === drawer ? null : drawer};
  }
  switch (id) {
    case STREET_DOOR_ID:
    case LATCH_ID:
    case PUSH_BAR_ID:
      return pressPushBar(state);
    case TICKET_ID:
      return state.ticketOnCounter ? liftTicket(state) : pickUpFloorTicket(state);
    case LIGHT_COUNTER_ID:
    case COUNTER_LAMP_ID:
    case COUNTER_GUIDE_ID:
      return layTicket(state);
    case REEL_ID:
      return pickUpArchiveReel(state);
    case SPINDLE_ID:
      return seatReel(state);
    case PROJECTOR_SWITCH_ID:
      return toggleSwitch(state);
    case TRACK_LEFT_ID:
      return stepCarriageBy(state, -1, TAP_STEP_FRACTION);
    case TRACK_RIGHT_ID:
      return stepCarriageBy(state, 1, TAP_STEP_FRACTION);
    case COLLAR_LEFT_ID:
      return stepCollarBy(state, -1, COLLAR_TAP_STEP_DEG);
    case COLLAR_RIGHT_ID:
      return stepCollarBy(state, 1, COLLAR_TAP_STEP_DEG);
    default:
      return state; // streetDoor, latch, counterLamp, carriage, collar: no tap action
  }
}

// ---------------------------------------------------------------------------
// Projector
// ---------------------------------------------------------------------------
function pickUpArchiveReel(state: ControllerState): ControllerState {
  if (!drawerReelAvailable(state)) return state;
  const next = { ...state, carry: pickUp(state.carry, 'reel', ARCHIVE_REEL_PLACE) };
  return withProgress(next, 'reelPickedUp');
}

/** Req 9.2, 9.3: the Spindle takes only a carried Reel. Seating with the switch on starts the motor. */
function seatReel(state: ControllerState): ControllerState {
  if (!spindleAccepts(state.carry)) return state;
  let next: ControllerState = { ...state, carry: seatOnSpindle(state.carry), reelSeated: true };
  next = withProgress(next, 'reelSeated');
  return state.switchOn ? startMotor(next) : next;
}

function startMotor(state: ControllerState): ControllerState {
  if (state.motor.phase === 'spinningUp' || state.motor.phase === 'full') return state;
  return withProgress({ ...state, motor: { speed: state.motor.speed, phase: 'spinningUp' } }, 'projectorStarted');
}

function stopMotor(state: ControllerState): ControllerState {
  if (state.motor.phase !== 'spinningUp' && state.motor.phase !== 'full') return state;
  return { ...state, motor: { speed: state.motor.speed, phase: 'coastingDown' } };
}

/** Req 9.4, 9.5, 9.6: the switch always toggles; the motor responds only with a seated Reel. */
function toggleSwitch(state: ControllerState): ControllerState {
  const switchOn = !state.switchOn;
  const next = { ...state, switchOn };
  if (!state.reelSeated) return next;
  return switchOn ? startMotor(next) : stopMotor(next);
}

/** Tap or key step of the carriage; accumulates on the pending target and settles within 0.25 s. */
function stepCarriageBy(state: ControllerState, direction: -1 | 1, fraction: number): ControllerState {
  const track = state.nightConfig.track;
  const from = state.carriagePos;
  const base = state.carriageSettle?.to ?? from;
  const to = stepByFixedAmount(base, trackStep(track, fraction), direction, track);
  return {
    ...state,
    carriageSettle: createCarriageSettle(from, to, track),
    elapsedSinceProgress: 0,
  };
}

function stepCollarBy(state: ControllerState, direction: -1 | 1, deg: number): ControllerState {
  return {
    ...state,
    collarAngleDeg: stepCollarByFixedAmount(state.collarAngleDeg, deg, direction),
    elapsedSinceProgress: 0,
  };
}

/** Req 10.6, 11.4: arrow keys, with Shift for the large step. */
function keyStep(
  state: ControllerState,
  target: 'carriage' | 'collar',
  direction: -1 | 1,
  shift: boolean,
): ControllerState {
  if (state.station !== 'projector') return state;
  if (target === 'carriage') {
    return stepCarriageBy(state, direction, shift ? KEY_SHIFT_STEP_FRACTION : KEY_STEP_FRACTION);
  }
  return stepCollarBy(state, direction, shift ? COLLAR_KEY_SHIFT_STEP_DEG : COLLAR_KEY_STEP_DEG);
}

/**
 * Req 10.2, 10.9-10.11, 11.1: drag by gesture events. A second pointer's `down` is ignored
 * by the gesture machine and changes nothing. While dragging, the value tracks the pointer
 * 1:1; on up, cancel or leave the carriage settles in place.
 */
function applyGesture(
  state: ControllerState,
  event: Extract<GameEvent, { type: 'gesture' }>,
): ControllerState {
  const ge = event.event;
  const gesture = reduceGesture(state.gesture, ge);
  if (gesture === state.gesture) return state;

  if (ge.type === 'down') {
    const target = state.station === 'projector' ? (event.target ?? null) : null;
    return {
      ...state,
      gesture,
      dragTarget: target,
      carriageSettle: target === 'carriage' ? null : state.carriageSettle,
    };
  }
  if (ge.type === 'move') {
    if (state.dragTarget === 'carriage') {
      return {
        ...state,
        gesture,
        carriagePos: carriageFromPointer(ge.x, state.nightConfig.track),
        elapsedSinceProgress: 0,
      };
    }
    if (state.dragTarget === 'collar') {
      return { ...state, gesture, collarAngleDeg: collarFromPointerAngle(ge.x), elapsedSinceProgress: 0 };
    }
    return { ...state, gesture };
  }
  // up, cancel, leave of the active pointer: rest where it is.
  const settle =
    state.dragTarget === 'carriage'
      ? createCarriageSettle(state.carriagePos, state.carriagePos, state.nightConfig.track)
      : state.carriageSettle;
  return { ...state, gesture, dragTarget: null, carriageSettle: settle };
}

/** Req 5.1, 5.2, 5.8: bar spring restarts every tap; a swing starts on the leading edge only. */
function pressPushBar(state: ControllerState): ControllerState {
  const leadingEdge = state.pushBarHold <= 0 && state.pushBar.target === 0;
  let bar = setSpringTarget(state.pushBar, PUSH_BAR_TRAVEL_M);
  bar = kickSpring(bar, 0.2);
  let door = state.door;
  if (leadingEdge) door = pushDoor(door);
  return { ...state, pushBar: bar, pushBarHold: PUSH_BAR_HOLD_S, door };
}

/** Req 5.6, 5.10, 6.4: works at any point after spawn, including mid-slide. */
function pickUpFloorTicket(state: ControllerState): ControllerState {
  if (ticketLocation(state) !== 'floor') return state;
  const carry = pickUp(state.carry, 'ticket', TICKET_FLOOR_PLACE);
  let next: ControllerState = { ...state, carry, ticketSlide: null };
  next = withProgress(next, 'ticketPickedUp');
  return withCue(next, { cue: 'paper-pickup', caption: 'You pick up the ticket.' });
}

/** Req 7.1, 7.2, 7.5, 7.9, 7.12. Re-laying is idempotent: same config, same light. */
function layTicket(state: ControllerState): ControllerState {
  if (state.carry.carried?.kind !== 'ticket') return state;
  let next: ControllerState = {
    ...state,
    carry: { ...state.carry, carried: null, ticketRestPlace: TICKET_COUNTER_PLACE },
    ticketOnCounter: true,
  };
  next = withProgress(next, 'ticketLaid');
  if (ticketFitted(next)) {
    next = withCue(next, { cue: 'glass-tap', caption: 'The ticket fits the glass. Two symbols glow.' });
    if (!next.ticketLightSeen) {
      next = withProgress({ ...next, ticketLightSeen: true }, 'ticketLightShown');
    }
  }
  return next;
}

/** Req 7.8, 7.10: the Ticket becomes carried again and the light hides. */
function liftTicket(state: ControllerState): ControllerState {
  if (!state.ticketOnCounter) return state;
  const carry = pickUp(state.carry, 'ticket', TICKET_COUNTER_PLACE);
  const next: ControllerState = { ...state, carry, ticketOnCounter: false };
  return withProgress(next, 'ticketPickedUp');
}

/** Back action (Req 4.7). */
export function back(state: ControllerState): ControllerState {
  const nav = goBack({ station: state.station, history: state.stationHistory });
  return { ...state, station: nav.station, stationHistory: nav.history };
}

/** Top-level reducer for discrete events. Events outside the M1 slice are ignored. */
export function reduceEvent(state: ControllerState, event: GameEvent): ControllerState {
  switch (event.type) {
    case 'tap':
      return state.menuOpen ? state : onTap(state, event.interactableId);
    case 'gesture': {
      // Ending a drag is always honoured so a drag never sticks while the menu is open.
      const ends = event.event.type !== 'down' && event.event.type !== 'move';
      return state.menuOpen && !ends ? state : applyGesture(state, event);
    }
    case 'keyStep':
      return state.menuOpen ? state : keyStep(state, event.target, event.direction, event.shift);
    case 'playAgain':
      return resetRun(state.nightConfig, {
        reducedMotion: state.reducedMotion,
        soundOn: state.soundOn,
        captionsOn: state.captionsOn,
      });
    case 'menuToggle':
      return { ...state, menuOpen: !state.menuOpen };
    default:
      return state;
  }
}

// ---------------------------------------------------------------------------
// Per-frame step
// ---------------------------------------------------------------------------
export interface StepResult {
  state: ControllerState;
  /** True when something visible changed and a render is needed. */
  dirty: boolean;
}

/** Advance all time-driven parts by Frame_Delta seconds. The stuck timer always advances. */
export function step(state: ControllerState, delta: number): StepResult {
  if (!(delta > 0) || !Number.isFinite(delta)) return { state, dirty: false };
  let next = state;
  let dirty = false;

  // Push_Bar spring and hold-then-release.
  if (next.pushBarHold > 0) {
    const hold = Math.max(0, next.pushBarHold - delta);
    let bar = next.pushBar;
    if (hold === 0) bar = setSpringTarget(bar, 0);
    next = { ...next, pushBarHold: hold, pushBar: bar };
    dirty = true;
  }
  if (!isSpringAtRest(next.pushBar) || next.pushBar.position !== next.pushBar.target) {
    next = { ...next, pushBar: stepSpring(next.pushBar, delta) };
    dirty = true;
  }

  // Door swing; the first Brick_Stop strike spawns the Ticket exactly once.
  const door = next.door;
  if (door.angularVelocity !== 0 || door.angle !== 0) {
    const r = stepDoorSwingWithEvents(door, delta, next.latchReleased);
    if (r.state !== door) {
      next = { ...next, door: r.state };
      dirty = true;
    }
    if (r.struck) {
      next = withCue(next, { cue: 'door-knock', caption: 'Door thuds against brick.' });
      if (!next.ticketSpawned) {
        next = { ...next, ticketSpawned: true, ticketSlide: createGlide(0, 1, TICKET_SLIDE_S) };
      }
    }
  }

  // Ticket slide.
  if (next.ticketSlide) {
    const slide = stepEase(next.ticketSlide, delta);
    next = { ...next, ticketSlide: isEaseDone(slide) ? null : slide };
    dirty = true;
  }

  // Projector motor.
  if (next.motor.phase === 'spinningUp' || next.motor.phase === 'coastingDown') {
    next = { ...next, motor: stepMotor(next.motor.speed, next.motor.phase, delta) };
    dirty = true;
  }

  // Carriage settle (not while dragging).
  if (next.carriageSettle && next.dragTarget !== 'carriage') {
    const settle = stepCarriage(next.carriageSettle, delta);
    const done = isEaseDone(settle);
    next = {
      ...next,
      carriagePos: carriagePosition(settle, next.nightConfig.track),
      carriageSettle: done ? null : settle,
    };
    dirty = true;
  }

  if (!next.latchReleased && next.motor.phase === 'full'
      && isAligned(alignmentError(next.carriagePos,next.nightConfig.track.alignedAt),next.nightConfig.track.toleranceMm)
      && isFocused(focusError(next.collarAngleDeg,next.nightConfig.focus.sharpAngleDeg),next.nightConfig.focus.toleranceDeg)) {
    next = {...next,latchReleased:true};
    dirty = true;
  }
  next = { ...next, elapsedSinceProgress: next.elapsedSinceProgress + delta };
  return { state: next, dirty };
}
