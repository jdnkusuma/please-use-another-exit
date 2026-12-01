import type { RouteParams, DoorId } from '../types';

export function evaluate(params: RouteParams, candidate: DoorId): boolean {
  const route = params.routes[candidate];
  return route.closed !== true && route.destination === params.exitDestination;
}
