export type DoorId = 'A' | 'B' | 'C';
export type EvaluatorType = 'truth-count' | 'route';

export interface Clue {
  id: string;
  label: string;
  content: string;       // always readable as plain text
  altText?: string;      // for map/diagram clues
}

export interface DoorOption {
  label: DoorId;
  description: string;
}

export interface TruthCountParams {
  statements: Array<{ text: string; evaluate: (c: DoorId) => boolean }>;
  requiredTrueCount: number;
}

export interface RouteParams {
  routes: Record<DoorId, { description: string; destination: string; closed?: boolean }>;
  exitDestination: string;
}

export type EvaluatorParams = TruthCountParams | RouteParams;

export interface RoomDefinition {
  id: string;
  title: string;
  theme: string;
  clues: Clue[];
  doors: Record<DoorId, DoorOption>;
  evaluatorType: EvaluatorType;
  evaluatorParams: EvaluatorParams;
  solutionExplanation: string;
  atmosphericDetails: string[];
}

export interface AttemptRecord {
  roomId: string;
  door: DoorId;
  correct: boolean;
}

export type RunPhase =
  | { kind: 'clue-inspect' }
  | { kind: 'confirm'; door: DoorId }
  | { kind: 'transitioning'; door: DoorId; outcome: 'correct' | 'wrong' }
  | { kind: 'run-summary' };

export interface RunState {
  phase: RunPhase;
  roomIndex: number;
  loopCounts: Record<string, number>;
  attemptHistory: AttemptRecord[];
}
