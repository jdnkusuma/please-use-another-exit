import type { RoomDefinition } from '../engine/types';

export const securityDesk: RoomDefinition = {
  id: 'security-desk',
  title: 'The Security Desk',
  theme: 'security',
  clues: [
    { id: 'notice', label: 'Wall Notice', content: 'Exactly one intercom statement is true.' },
    { id: 'transcript-1', label: 'Intercom Statement 1', content: 'The way forward is through A.' },
    { id: 'transcript-2', label: 'Intercom Statement 2', content: 'The way forward is through A or B.' },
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
  solutionExplanation: 'When Door B is the exit: Statement 1 ("through A") is false, Statement 2 ("through A or B") is true. Exactly one statement is true. Door B is correct.',
  atmosphericDetails: [
    'The intercom light is green.',
    'The intercom light is amber.',
    'The intercom light is red.',
    'The intercom light is off.',
  ],
};
