import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import type { DoorId, RoomDefinition } from './types';
import { evaluateDoor, validateRoom } from './room-engine';

// ---------------------------------------------------------------------------
// Minimal inline catalogue — representative rooms used for Properties 1 & 2.
// The full ROOM_CATALOGUE is authored in task 4.2; these fixtures replicate
// the authored room specs from the design document exactly.
// ---------------------------------------------------------------------------

/** Room 1 — The Lobby (TruthCountEvaluator, requiredTrueCount: 1, correct: C) */
const LOBBY_ROOM: RoomDefinition = {
  id: 'lobby',
  title: 'The Lobby',
  theme: 'lobby',
  clues: [
    {
      id: 'notice',
      label: 'Wall Notice',
      content: 'Exactly one of the three door signs is telling the truth.',
    },
    { id: 'sign-a', label: 'Door A', content: 'The exit is behind Door B.' },
    { id: 'sign-b', label: 'Door B', content: 'The exit is not behind Door C.' },
    { id: 'sign-c', label: 'Door C', content: 'The exit is not behind Door B.' },
  ],
  doors: {
    A: { label: 'A', description: 'A plain door with a printed sign.' },
    B: { label: 'B', description: 'A door with a smudged sign.' },
    C: { label: 'C', description: 'A door with a hand-written sign.' },
  },
  evaluatorType: 'truth-count',
  evaluatorParams: {
    statements: [
      { text: 'The exit is behind Door B.',     evaluate: (c) => c === 'B' },
      { text: 'The exit is not behind Door C.', evaluate: (c) => c !== 'C' },
      { text: 'The exit is not behind Door B.', evaluate: (c) => c !== 'B' },
    ],
    requiredTrueCount: 1,
  },
  solutionExplanation:
    'Only Sign C is true when Door C is the exit (Sign C: "not behind B" is true; Sign A and Sign B are both false). Door C is correct.',
  atmosphericDetails: [
    'The clock on the wall reads 9:14.',
    'The clock on the wall reads 8:47.',
    'The clock on the wall reads 11:02.',
    'The clock has stopped.',
  ],
};

/** Room 2 — The Security Desk (TruthCountEvaluator, requiredTrueCount: 1, correct: B) */
const SECURITY_DESK_ROOM: RoomDefinition = {
  id: 'security-desk',
  title: 'The Security Desk',
  theme: 'security',
  clues: [
    {
      id: 'notice',
      label: 'Wall Notice',
      content: 'Exactly one intercom statement is true.',
    },
    {
      id: 'transcript-1',
      label: 'Intercom Statement 1',
      content: 'The way forward is through A.',
    },
    {
      id: 'transcript-2',
      label: 'Intercom Statement 2',
      content: 'The way forward is through A or B.',
    },
  ],
  doors: {
    A: { label: 'A', description: 'A heavy fire door.' },
    B: { label: 'B', description: 'A corridor marked with a faded exit sign.' },
    C: { label: 'C', description: 'A door to a service area.' },
  },
  evaluatorType: 'truth-count',
  evaluatorParams: {
    statements: [
      { text: 'The way forward is through A.',      evaluate: (c) => c === 'A' },
      { text: 'The way forward is through A or B.', evaluate: (c) => c === 'A' || c === 'B' },
    ],
    requiredTrueCount: 1,
  },
  solutionExplanation:
    'When Door B is the exit: Statement 1 ("through A") is false, Statement 2 ("through A or B") is true. Exactly one statement is true. Door B is correct.',
  atmosphericDetails: [
    'The intercom light is green.',
    'The intercom light is amber.',
    'The intercom light is red.',
    'The intercom light is off.',
  ],
};

/** Room 3 — The Stairwell (RouteEvaluator, correct: C) */
const STAIRWELL_ROOM: RoomDefinition = {
  id: 'stairwell',
  title: 'The Stairwell',
  theme: 'stairwell',
  clues: [
    {
      id: 'floor-map',
      label: 'Floor Map',
      content: '[Floor map diagram]',
      altText:
        'A simple floor map. Door A leads north to the stairwell. Door B leads down to the basement. Door C leads east through a service passage to the street.',
    },
    {
      id: 'maintenance-notice',
      label: 'Maintenance Notice',
      content: 'North stair closed for maintenance.',
    },
  ],
  doors: {
    A: { label: 'A', description: 'Leads to the north stair.' },
    B: { label: 'B', description: 'Leads down to the basement.' },
    C: { label: 'C', description: 'Leads through the service passage.' },
  },
  evaluatorType: 'route',
  evaluatorParams: {
    routes: {
      A: { description: 'North stair',                    destination: 'north-stair', closed: true },
      B: { description: 'Basement',                       destination: 'basement',    closed: false },
      C: { description: 'Service passage → street',       destination: 'street',      closed: false },
    },
    exitDestination: 'street',
  },
  solutionExplanation:
    'Door A leads to the closed north stair. Door B leads to the basement, not the street. Door C leads through the open service passage to the street. Door C is correct.',
  atmosphericDetails: [
    'A distant door echoes shut.',
    'The echo comes again, closer.',
    'Silence.',
    'The lights flicker once.',
  ],
};

/** The minimal inline catalogue used by both property tests. */
const INLINE_CATALOGUE: RoomDefinition[] = [
  LOBBY_ROOM,
  SECURITY_DESK_ROOM,
  STAIRWELL_ROOM,
];

const ALL_DOORS: DoorId[] = ['A', 'B', 'C'];

// ---------------------------------------------------------------------------
// Property 1: Every authored room has exactly one correct door.
//
// For every room in the catalogue and all doors d ∈ {A, B, C}:
// exactly one d satisfies evaluateDoor(room, d) === true.
// ---------------------------------------------------------------------------

// Feature: please-use-another-exit, Property 1
describe('RoomEngine — Property 1: every room has exactly one correct door', () => {
  it('evaluateDoor returns true for exactly one door across all catalogue rooms', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...INLINE_CATALOGUE),
        (room) => {
          const correctDoors = ALL_DOORS.filter(d => evaluateDoor(room, d));
          expect(correctDoors).toHaveLength(1);
        },
      ),
      { numRuns: 100 },
    );
  });
});

// ---------------------------------------------------------------------------
// Property 2: validateRoom derives the correct door consistently.
//
// For any room r: the door returned by validateRoom(r).correctDoor satisfies
// evaluateDoor(r, door) === true, and all other doors return false.
// ---------------------------------------------------------------------------

// Feature: please-use-another-exit, Property 2
describe('RoomEngine — Property 2: validateRoom derives the correct door consistently', () => {
  it('correctDoor from validateRoom passes evaluateDoor; all others fail', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...INLINE_CATALOGUE),
        (room) => {
          const result = validateRoom(room);

          expect(result.valid).toBe(true);

          // The derived correctDoor must evaluate as true.
          expect(evaluateDoor(room, result.correctDoor)).toBe(true);

          // All other doors must evaluate as false.
          for (const door of ALL_DOORS) {
            if (door !== result.correctDoor) {
              expect(evaluateDoor(room, door)).toBe(false);
            }
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});
