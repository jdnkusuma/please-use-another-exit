import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import {
  STATION_IDS,
  backControlVisible,
  goBack,
  navigateTo,
  popStation,
  pushStation,
  type Navigation,
  type StationId,
} from './stations';

const stationArb = fc.constantFrom<StationId>(...STATION_IDS);
const visitsArb = fc.array(stationArb, { maxLength: 40 });
const start: Navigation = { station: 'door', history: [] };

describe('stations back navigation (Property 7)', () => {
  it('back control is shown iff the current station is not the door', () => {
    // Feature: the-last-showing, Property 7: Back control and back navigation are a round trip
    fc.assert(
      fc.property(visitsArb, fc.array(fc.boolean(), { maxLength: 40 }), (visits, backs) => {
        let nav = start;
        expect(backControlVisible(nav.station)).toBe(false);
        visits.forEach((t, i) => {
          nav = backs[i] ? goBack(nav) : navigateTo(nav, t);
          expect(backControlVisible(nav.station)).toBe(nav.station !== 'door');
        });
      }),
      { numRuns: 100 },
    );
  });

  it('activating back after a glide returns to the station before that glide', () => {
    // Feature: the-last-showing, Property 7: Back control and back navigation are a round trip
    fc.assert(
      fc.property(visitsArb, stationArb, (visits, target) => {
        let nav = start;
        for (const t of visits) nav = navigateTo(nav, t);
        const before = nav.station;
        const after = navigateTo(nav, target);
        fc.pre(after.station !== before);
        expect(backControlVisible(after.station)).toBe(after.station !== 'door');
        const back = goBack(after);
        expect(back.station).toBe(before);
        expect(back.history).toEqual(nav.history);
      }),
      { numRuns: 100 },
    );
  });

  it('push then pop returns the pushed station and the original history', () => {
    // Feature: the-last-showing, Property 7: Back control and back navigation are a round trip
    fc.assert(
      fc.property(visitsArb, stationArb, (history, current) => {
        const popped = popStation(pushStation(history, current));
        expect(popped).not.toBeNull();
        expect(popped!.station).toBe(current);
        expect(popped!.history).toEqual(history);
      }),
      { numRuns: 100 },
    );
  });
});
