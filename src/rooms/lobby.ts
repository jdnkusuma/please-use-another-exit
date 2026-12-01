import type { RoomDefinition } from '../engine/types';

export const lobby: RoomDefinition = {
  id: 'lobby',
  title: 'The Lobby',
  theme: 'lobby',
  clues: [
    { id: 'notice', label: 'Wall Notice', content: 'Exactly one of the three door signs is telling the truth.' },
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
      { text: 'The exit is behind Door B.',    evaluate: (c) => c === 'B' },
      { text: 'The exit is not behind Door C.', evaluate: (c) => c !== 'C' },
      { text: 'The exit is not behind Door B.', evaluate: (c) => c !== 'B' },
    ],
    requiredTrueCount: 1,
  },
  solutionExplanation: 'Only Sign C is true when Door C is the exit (Sign C: "not behind B" is true; Sign A and Sign B are both false). Door C is correct.',
  atmosphericDetails: [
    'The clock on the wall reads 9:14.',
    'The clock on the wall reads 8:47.',
    'The clock on the wall reads 11:02.',
    'The clock has stopped.',
  ],
};
