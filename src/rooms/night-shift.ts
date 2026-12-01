import { validateAllRooms } from '../engine/room-engine';
import type { DoorId, RoomDefinition } from '../engine/types';

const doors = ['A', 'B', 'C'] as const;
export interface ShiftRoom extends RoomDefinition {
  plates: string[];
  recording?: string[];
  readout: string;
  notice: string;
}

export function nightShift(timestamp: number): ShiftRoom[] {
  const day = Math.floor(timestamp / 86400000);
  const makeRoom = (
    theme: string, title: string, notice: string, readout: string,
    evidence: string, plates: string[], valid: (index: number) => boolean,
    recording?: string[],
  ): ShiftRoom => {
    const options = Object.fromEntries(doors.map((label, index) =>
      [label, { label, description: plates[index]! }])) as RoomDefinition['doors'];
    return {
      id: theme, title, theme, plates, notice, readout, doors: options,
      ...(recording ? { recording } : {}),
      clues: [{ id: 'log', label: 'Shift log', content: evidence }],
      evaluatorType: 'truth-count',
      evaluatorParams: { requiredTrueCount: 1, statements: [{
        text: evidence, evaluate: (candidate: DoorId) => valid(doors.indexOf(candidate)),
      }] },
      atmosphericDetails: ['The building is quiet.', 'Something followed you back.'],
      solutionExplanation: evidence,
    };
  };
  const rotate = (items: string[], offset: number) =>
    items.map((_, index) => items[(index + offset) % items.length]!);

  const minute = (day * 7) % 60;
  const delay = [4, 7, 12][day % 3]!;
  const time = (offset: number) => new Date(Date.UTC(2000, 0, 1, 2, minute + offset)).toISOString().slice(11, 16);
  const stamps = rotate([time(-delay), time(0), time(delay)], day % 3);
  const lobby = makeRoom('lobby', 'Last punch', 'THE ORPHEUM', time(0),
    `The clock stopped when the power died. The usher took the door stamped ${delay} minutes earlier.`,
    stamps, index => stamps[index] === time(-delay));

  const plates = rotate(['219', '314', '407'], Math.floor(day / 3) % 3);
  const archive = [...plates];
  const changed = (day + Math.floor(day / 5)) % 3;
  archive[changed] = plates[changed]!.split('').reverse().join('');
  const security = makeRoom('security', 'The replacement', 'PROJECTION', 'REC',
    'One door was renumbered after closing. Roll back the film. Find the number that changed.',
    plates, index => plates[index] !== archive[index], archive);

  const branches = ['ASH', 'ELM', 'YEW'];
  const live = branches[(day + 1) % 3]!;
  const blocked = (day % 2) + 1;
  const other = branches.find(branch => branch !== live)!;
  const tags = rotate([`${live} / ${3-blocked}`, `${live} / ${blocked}`, `${other} / ${3-blocked}`], Math.floor(day / 2) % 3);
  const stairs = makeRoom('stairwell', 'Service return', 'FLY GALLERY', live,
    `The lit gauge marks the line to the street. Duct ${blocked} on that line was sealed. Take the open passage.`,
    tags, index => tags[index] === `${live} / ${3-blocked}`);
  const rooms = [lobby, security, stairs];
  validateAllRooms(rooms);
  return rooms;
}
