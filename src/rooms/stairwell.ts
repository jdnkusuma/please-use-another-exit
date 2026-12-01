import type { RoomDefinition } from '../engine/types';

export const stairwell: RoomDefinition = {
  id: 'stairwell',
  title: 'The Stairwell',
  theme: 'stairwell',
  clues: [
    {
      id: 'floor-map',
      label: 'Floor Map',
      content: 'A → North stair → Street\nB → Basement → Dead end\nC → Service passage → Street',
    },
    { id: 'maintenance-notice', label: 'Maintenance Notice', content: 'North stair closed for maintenance.' },
  ],
  doors: {
    A: { label: 'A', description: 'Leads to the north stair.' },
    B: { label: 'B', description: 'Leads down to the basement.' },
    C: { label: 'C', description: 'Leads through the service passage.' },
  },
  evaluatorType: 'route',
  evaluatorParams: {
    routes: {
      A: { description: 'North stair', destination: 'north-stair', closed: true },
      B: { description: 'Basement',    destination: 'basement',    closed: false },
      C: { description: 'Service passage → street', destination: 'street', closed: false },
    },
    exitDestination: 'street',
  },
  solutionExplanation: 'Door A leads to the closed north stair. Door B leads to the basement, not the street. Door C leads through the open service passage to the street. Door C is correct.',
  atmosphericDetails: [
    'A distant door echoes shut.',
    'The echo comes again, closer.',
    'Silence.',
    'The lights flicker once.',
  ],
};
