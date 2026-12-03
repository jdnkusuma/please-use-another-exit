import { NIGHT_ONE } from './night-one';
import type { DrawerId, NightConfig, SymbolId } from '../types';

const symbols: SymbolId[] = ['moon', 'star', 'bell'];

function legend(index: number): NightConfig['rowLegend'] {
  const start = index % 3;
  const step = index % 6 < 3 ? 1 : 2;
  return [symbols[start]!, symbols[(start + step) % 3]!, symbols[(start + 2 * step) % 3]!];
}

export function dailyNight(time: number): NightConfig {
  const day = Math.floor(time / 86_400_000);
  const rows = legend(Math.floor(day / 3));
  const columns = legend(Math.floor(day / 7));
  const [row, column] = legend(day);
  const track = { ...NIGHT_ONE.track, alignedAt: 180 + (day % 8)*45 };
  const focus = { ...NIGHT_ONE.focus, sharpAngleDeg: 66 + (day % 11)*12 };
  return { ...NIGHT_ONE, track, focus, ...(day % 2 === 0 ? {lastShow: Math.floor(day/2) % 3} : {}), rowLegend: rows, columnLegend: columns, ticketHoles: {row, column}, reelDrawer: `${row}-${column}` };
}

// The two ticket punches have no reading order. Of the two matching files, one is signed out.
// Other shelves have loan slips too, so a slip alone cannot identify the reel.
export function isOnLoan(config: NightConfig, drawer: DrawerId): boolean {
  const [a, b] = drawer.split('-');
  if (drawer === config.reelDrawer || a === b) return false;
  if (`${b}-${a}` === config.reelDrawer) return true;
  return config.rowLegend.indexOf(a as SymbolId) < config.rowLegend.indexOf(b as SymbolId);
}

export const showtimes = ['7:15', '8:40', '9:55'] as const;

export function drawerShowtime(config: NightConfig, drawer: DrawerId): string {
  const [a,b] = drawer.split('-') as [SymbolId,SymbolId];
  const {row,column} = config.ticketHoles;
  const show = config.lastShow ?? 0;
  if ((a === row && b === column) || (b === row && a === column)) return showtimes[show]!;
  // Files with the surviving punch can only be eliminated by the programme or loan slip.
  const offset = a === row || b === row ? 1 + (symbols.indexOf(b)%2) : symbols.indexOf(a);
  return showtimes[(show + offset)%3]!;
}
