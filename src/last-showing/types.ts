// Shared types for The Last Showing. No three, no DOM.

export type StationId = 'door' | 'counter' | 'cabinet' | 'projector';

/** Symbols printed on the legends, cabinet labels and ticket light. */
export type SymbolId = 'moon' | 'bell' | 'star';

/** Row-column key of a Drawer, 9 values (e.g. 'moon-bell'). */
export type DrawerId = `${SymbolId}-${SymbolId}`;

export type Carried = { kind: 'ticket' } | { kind: 'reel' } | null;

export type MotorPhase = 'off' | 'spinningUp' | 'full' | 'coastingDown';

export interface Place {
  station: StationId;
  x: number;
  y: number;
  z: number;
}

export interface CarrySlots {
  carried: Carried;
  ticketRestPlace: Place | null;
  reelRestPlace: Place | null;
}

export interface DoorState {
  angle: number;
  angularVelocity: number;
}

export interface DwellState {
  elapsed: number;
  released: boolean;
}

export interface GestureState {
  activePointerId: number | null;
  lastX: number;
  lastY: number;
  dragging: boolean;
}

export type GestureEvent =
  | { type: 'down'; pointerId: number; x: number; y: number; t: number }
  | { type: 'move'; pointerId: number; x: number; y: number; t: number }
  | { type: 'up' | 'cancel' | 'leave'; pointerId: number; t: number };

export interface NightConfig {
  /** On single-punch nights the house programme supplies the missing clue. */
  lastShow?: number;
  reelDrawer: DrawerId;
  /** Symbols seen through the two ticket holes; determines Ticket_Light. */
  ticketHoles: { row: SymbolId; column: SymbolId };
  rowLegend: [SymbolId, SymbolId, SymbolId];
  columnLegend: [SymbolId, SymbolId, SymbolId];
  /** Projector carriage track and alignment target, in millimetres on the wall plane. */
  track: { min: number; max: number; alignedAt: number; toleranceMm: number };
  /** Focus collar sharp angle and tolerance, in degrees. */
  focus: { sharpAngleDeg: number; toleranceDeg: number };
}

export interface RoomState {
  station: StationId;
  stationHistory: StationId[];
  carry: CarrySlots;
  door: DoorState;
  ticketSpawned: boolean;
  ticketOnCounter: boolean;
  openDrawer: DrawerId | null;
  reelSeated: boolean;
  motor: { speed: number; phase: MotorPhase };
  carriagePos: number;
  collarAngleDeg: number;
  dwell: DwellState;
  elapsedSinceProgress: number;
  reducedMotion: boolean;
  soundOn: boolean;
  captionsOn: boolean;
  menuOpen: boolean;
  nightConfig: NightConfig;
}

export type GameEvent =
  | { type: 'tap'; interactableId: string }
  /**
   * `target` names the part grabbed and is read on `down`. Values: carriage drags carry
   * the pointer projected onto the track axis in track units in `x`; collar drags carry
   * the pointer angle around the collar in degrees in `x`.
   */
  | { type: 'gesture'; event: GestureEvent; target?: 'carriage' | 'collar' }
  | { type: 'keyStep'; target: 'carriage' | 'collar'; direction: -1 | 1; shift: boolean }
  | { type: 'playAgain' }
  | { type: 'menuToggle' };
