import type { RoomDefinition } from '../engine/types';
import { validateAllRooms } from '../engine/room-engine';
import { lobby } from './lobby';
import { securityDesk } from './security-desk';
import { stairwell } from './stairwell';

export const ROOM_CATALOGUE: RoomDefinition[] = [lobby, securityDesk, stairwell];

validateAllRooms(ROOM_CATALOGUE);
