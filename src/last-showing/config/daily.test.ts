import { expect, it } from 'vitest';
import { allDrawerIds, validateNightConfig } from '../core/night-config';
import { dailyNight, drawerShowtime, isOnLoan, showtimes } from './daily';

it('leaves exactly one reel consistent with the physical evidence every day for a year', () => {
  const kinds = new Set<string>();
  for (let day=0; day<365; day++) {
    const midnight=Date.UTC(2026,0,day+1);
    const night=dailyNight(midnight);
    expect(dailyNight(midnight+86_399_999)).toEqual(night);
    expect(validateNightConfig(night).ok).toBe(true);
    const { row, column } = night.ticketHoles;
    const candidates=allDrawerIds(night.rowLegend,night.columnLegend).filter(id => {
      const symbols=id.split('-');
      if (!symbols.includes(row)) return false;
      return night.lastShow === undefined ? symbols.includes(column) : drawerShowtime(night,id) === showtimes[night.lastShow];
    });
    expect(candidates.length).toBeGreaterThan(1);
    expect(candidates.filter(id => !isOnLoan(night,id))).toEqual([night.reelDrawer]);
    kinds.add(night.lastShow === undefined ? 'double punch' : 'programme');
  }
  expect(kinds.size).toBe(2);
});
