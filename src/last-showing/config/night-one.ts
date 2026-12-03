import type { NightConfig } from '../types';

/**
 * The single Night_Config record for night one (Requirements 8.3, 20.1).
 * Moon row, bell column selects the reel drawer; the ticket's two holes show the same pair.
 * Legends use the same three symbols in different orders, so a symbol is identified by position.
 */
export const NIGHT_ONE: NightConfig = {
  reelDrawer: 'moon-bell',
  ticketHoles: { row: 'moon', column: 'bell' },
  rowLegend: ['star', 'moon', 'bell'],
  columnLegend: ['moon', 'star', 'bell'],
  // Millimetres on the wall plane. The Projected_Doorway is aligned at 380 mm along the track.
  track: { min: 0, max: 600, alignedAt: 380, toleranceMm: 25 },
  // Degrees on the focus collar. Sharp at 140, focused within 8 degrees.
  focus: { sharpAngleDeg: 140, toleranceDeg: 8 },
};
