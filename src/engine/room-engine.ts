import type { RoomDefinition, DoorId } from './types';
import { evaluate as evaluateTruthCount } from './evaluators/truth-count';
import { evaluate as evaluateRoute } from './evaluators/route';

const DOORS: DoorId[] = ['A', 'B', 'C'];

export function evaluateDoor(room: RoomDefinition, door: DoorId): boolean {
  switch (room.evaluatorType) {
    case 'truth-count':
      return evaluateTruthCount(room.evaluatorParams as Parameters<typeof evaluateTruthCount>[0], door);
    case 'route':
      return evaluateRoute(room.evaluatorParams as Parameters<typeof evaluateRoute>[0], door);
    default: {
      const exhaustive: never = room.evaluatorType;
      throw new Error(`Unknown evaluator type: "${exhaustive}"`);
    }
  }
}

export function validateRoom(
  room: RoomDefinition
): { valid: boolean; correctDoor: DoorId; error?: string } {
  const correctDoors = DOORS.filter(door => evaluateDoor(room, door));

  if (correctDoors.length === 1) {
    return { valid: true, correctDoor: correctDoors[0]! };
  }

  if (correctDoors.length === 0) {
    return {
      valid: false,
      correctDoor: 'A',
      error: `Room "${room.id}": no door evaluated as correct. Each room must have exactly one correct door.`,
    };
  }

  return {
    valid: false,
    correctDoor: 'A',
    error: `Room "${room.id}": ${correctDoors.length} doors evaluated as correct (${correctDoors.join(', ')}). Each room must have exactly one correct door.`,
  };
}

export function validateAllRooms(catalogue: RoomDefinition[]): void {
  if (catalogue.length === 0) {
    throw new Error('RoomCatalogue is empty. At least one room must be defined.');
  }

  for (const room of catalogue) {
    const result = validateRoom(room);
    if (!result.valid) {
      throw new Error(result.error);
    }
  }
}
