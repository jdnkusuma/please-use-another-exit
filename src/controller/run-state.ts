import type { DoorId, RoomDefinition, RunState, AttemptRecord } from '../engine/types';
import { evaluateDoor } from '../engine/room-engine';

const INITIAL_STATE: RunState = {
  phase: { kind: 'clue-inspect' },
  roomIndex: 0,
  loopCounts: {},
  attemptHistory: [],
};

function cloneState(state: RunState): RunState {
  return {
    phase: { ...state.phase } as RunState['phase'],
    roomIndex: state.roomIndex,
    loopCounts: { ...state.loopCounts },
    attemptHistory: state.attemptHistory.map(r => ({ ...r })),
  };
}

export class RunStateManager {
  private state: RunState = cloneState(INITIAL_STATE);
  private listeners: Array<(state: RunState) => void> = [];

  subscribe(listener: (state: RunState) => void): void {
    this.listeners.push(listener);
  }

  private notify(): void {
    const snapshot = this.getState();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }

  /**
   * From `clue-inspect` phase: transitions to `{ kind: 'confirm', door }`.
   */
  selectDoor(door: DoorId): void {
    if (this.state.phase.kind !== 'clue-inspect') return;
    this.state.phase = { kind: 'confirm', door };
    this.notify();
  }

  /**
   * From `confirm` phase: evaluates the door against the room.
   * Appends to attemptHistory and transitions to `transitioning`.
   */
  confirmDoor(room: RoomDefinition): void {
    const phase = this.state.phase;
    if (phase.kind !== 'confirm') return;

    const { door } = phase;
    const correct = evaluateDoor(room, door);
    const outcome: 'correct' | 'wrong' = correct ? 'correct' : 'wrong';

    const record: AttemptRecord = { roomId: room.id, door, correct };
    this.state.attemptHistory = [...this.state.attemptHistory, record];
    this.state.phase = { kind: 'transitioning', door, outcome };
    this.notify();
  }

  /**
   * From `confirm` phase: returns to `{ kind: 'clue-inspect' }`.
   */
  cancelConfirmation(): void {
    if (this.state.phase.kind !== 'confirm') return;
    this.state.phase = { kind: 'clue-inspect' };
    this.notify();
  }

  /**
   * From `transitioning` phase:
   * - correct: advance roomIndex; go to clue-inspect or run-summary.
   * - wrong: increment loopCounts for the current room; go to clue-inspect.
   */
  completeTransition(rooms: RoomDefinition[]): void {
    const phase = this.state.phase;
    if (phase.kind !== 'transitioning') return;

    if (phase.outcome === 'correct') {
      const nextIndex = this.state.roomIndex + 1;
      this.state.roomIndex = nextIndex;
      if (nextIndex < rooms.length) {
        this.state.phase = { kind: 'clue-inspect' };
      } else {
        this.state.phase = { kind: 'run-summary' };
      }
    } else {
      // wrong outcome: increment loop count for the current room
      const currentRoom = rooms[this.state.roomIndex];
      if (currentRoom) {
        const currentCount = this.state.loopCounts[currentRoom.id] ?? 0;
        this.state.loopCounts = {
          ...this.state.loopCounts,
          [currentRoom.id]: currentCount + 1,
        };
      }
      this.state.phase = { kind: 'clue-inspect' };
    }

    this.notify();
  }

  /**
   * Resets RunState to its initial values.
   */
  resetRun(): void {
    this.state = cloneState(INITIAL_STATE);
    this.notify();
  }

  /**
   * Returns `room.atmosphericDetails[loopCount]` clamped to array length.
   */
  getCurrentAtmosphericDetail(room: RoomDefinition): string {
    const loopCount = this.state.loopCounts[room.id] ?? 0;
    const index = Math.min(loopCount, room.atmosphericDetails.length - 1);
    return room.atmosphericDetails[index] ?? '';
  }

  /**
   * Returns a shallow copy of the current RunState.
   */
  getState(): RunState {
    return cloneState(this.state);
  }

  /**
   * Builds a spoiler-free share string from attemptHistory.
   * Groups by room (in roomId order of first appearance), encodes wrong guesses
   * as 🚪 and the correct guess as ✅, separates rooms with a space.
   */
  generateShareString(): string {
    const roomOrder: string[] = [];
    const byRoom: Record<string, AttemptRecord[]> = {};

    for (const record of this.state.attemptHistory) {
      if (!byRoom[record.roomId]) {
        roomOrder.push(record.roomId);
        byRoom[record.roomId] = [];
      }
      byRoom[record.roomId]!.push(record);
    }

    return roomOrder
      .map(roomId => {
        const attempts = byRoom[roomId]!;
        return attempts.map(a => (a.correct ? '✅' : '🚪')).join('');
      })
      .join(' ');
  }
}
