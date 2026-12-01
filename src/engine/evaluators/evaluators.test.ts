import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import type { DoorId, RouteParams, TruthCountParams } from '../types';
import { evaluate as routeEvaluate } from './route';
import { evaluate as truthCountEvaluate } from './truth-count';

const DOOR_IDS: DoorId[] = ['A', 'B', 'C'];

// Arbitrary for DoorId
const doorIdArb = fc.constantFrom<DoorId>('A', 'B', 'C');

// Arbitrary for a string destination (non-empty, simple alphanumeric)
const destinationArb = fc.stringMatching(/^[a-z][a-z0-9-]{0,15}$/);

// Feature: please-use-another-exit, Property 5
describe('RouteEvaluator — Property 5', () => {
  it(
    'returns true for exactly the one open door reaching exitDestination, false for all others',
    () => {
      // Build RouteParams where exactly one door is the correct route.
      // We pick which door is correct, give it an open route to exitDestination,
      // and give the other two doors routes that are either closed or lead elsewhere.
      const routeParamsArb = fc
        .tuple(
          doorIdArb,                        // correctDoor
          destinationArb,                   // exitDestination
          destinationArb,                   // altDestination1 (must differ)
          destinationArb,                   // altDestination2 (must differ)
          fc.boolean(),                     // wrong door 1: closed?
          fc.boolean(),                     // wrong door 2: closed?
        )
        .filter(([, exitDest, alt1, alt2]) =>
          // The two wrong-door destinations must not equal exitDestination
          alt1 !== exitDest && alt2 !== exitDest,
        )
        .map(([correctDoor, exitDestination, alt1, alt2, closed1, closed2]) => {
          const otherDoors = DOOR_IDS.filter(d => d !== correctDoor) as [DoorId, DoorId];

          const routes: RouteParams['routes'] = {
            A: { description: 'route A', destination: '', closed: false },
            B: { description: 'route B', destination: '', closed: false },
            C: { description: 'route C', destination: '', closed: false },
          };

          // Correct door: open and reaches exitDestination
          routes[correctDoor] = {
            description: `route ${correctDoor}`,
            destination: exitDestination,
            closed: false,
          };

          // Wrong door 1: either closed or leads elsewhere
          routes[otherDoors[0]] = {
            description: `route ${otherDoors[0]}`,
            destination: alt1,
            closed: closed1,
          };

          // Wrong door 2: either closed or leads elsewhere
          routes[otherDoors[1]] = {
            description: `route ${otherDoors[1]}`,
            destination: alt2,
            closed: closed2,
          };

          const params: RouteParams = { routes, exitDestination };
          return { params, correctDoor };
        });

      fc.assert(
        fc.property(routeParamsArb, ({ params, correctDoor }) => {
          for (const door of DOOR_IDS) {
            const result = routeEvaluate(params, door);
            if (door === correctDoor) {
              expect(result).toBe(true);
            } else {
              expect(result).toBe(false);
            }
          }
        }),
        { numRuns: 100 },
      );
    },
  );
});

// Feature: please-use-another-exit, Property 6
describe('TruthCountEvaluator — Property 6', () => {
  it(
    'returns true iff the number of true statements equals requiredTrueCount',
    () => {
      // Build TruthCountParams with 1–5 statements. Each statement is a fixed boolean
      // per door (represented as three booleans: for A, B, C). requiredTrueCount is
      // chosen from [0, numStatements].
      const statementArb = fc.record({
        forA: fc.boolean(),
        forB: fc.boolean(),
        forC: fc.boolean(),
      });

      const paramsArb = fc
        .tuple(
          fc.array(statementArb, { minLength: 1, maxLength: 5 }),
          doorIdArb,
        )
        .chain(([rawStatements, candidate]) => {
          // Count how many raw statements are true for the candidate, so we can
          // generate a requiredTrueCount that is either exactly that (expect true)
          // or something else (expect false).
          const countForCandidate = rawStatements.filter(s => {
            if (candidate === 'A') return s.forA;
            if (candidate === 'B') return s.forB;
            return s.forC;
          }).length;

          return fc
            .integer({ min: 0, max: rawStatements.length })
            .map(requiredTrueCount => ({ rawStatements, candidate, requiredTrueCount, countForCandidate }));
        });

      fc.assert(
        fc.property(paramsArb, ({ rawStatements, candidate, requiredTrueCount, countForCandidate }) => {
          const params: TruthCountParams = {
            statements: rawStatements.map((s, i) => ({
              text: `statement ${i}`,
              evaluate: (c: DoorId) => {
                if (c === 'A') return s.forA;
                if (c === 'B') return s.forB;
                return s.forC;
              },
            })),
            requiredTrueCount,
          };

          const result = truthCountEvaluate(params, candidate);
          const expected = countForCandidate === requiredTrueCount;
          expect(result).toBe(expected);
        }),
        { numRuns: 100 },
      );
    },
  );
});
