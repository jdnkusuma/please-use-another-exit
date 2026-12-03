// Pure Night_Config helpers (Requirements 7.1, 7.2, 7.4-7.6, 7.9, 8.2, 8.14, 20.3-20.5). No three, no DOM.
import type { DrawerId, NightConfig, SymbolId } from '../types';

export const SYMBOLS: readonly SymbolId[] = ['moon', 'bell', 'star'];

export type Legend = readonly [SymbolId, SymbolId, SymbolId];

export interface ValidationResult {
  ok: boolean;
  errors: string[];
}

export interface TicketLight {
  row: SymbolId;
  column: SymbolId;
}

export interface CabinetLabels {
  /** Labels down the left edge, top to bottom. */
  rows: SymbolId[];
  /** Labels along the top edge, left to right. */
  columns: SymbolId[];
}

const isSymbol = (s: unknown): s is SymbolId => typeof s === 'string' && (SYMBOLS as readonly string[]).includes(s);

/** All nine Drawer ids, row-major by the legends' order. */
export function allDrawerIds(rowLegend: Legend, columnLegend: Legend): DrawerId[] {
  const out: DrawerId[] = [];
  for (const r of rowLegend) for (const c of columnLegend) out.push(`${r}-${c}` as DrawerId);
  return out;
}

/**
 * A legend has exactly three distinct known symbols, including moon and bell.
 * A symbol may appear in both legends (it is the same shape); legends are
 * identified by position, so no further cross-legend restriction applies
 * beyond both being valid on their own.
 */
export function validateLegend(legend: readonly unknown[], name = 'legend'): ValidationResult {
  const errors: string[] = [];
  if (!Array.isArray(legend) || legend.length !== 3) {
    return { ok: false, errors: [`${name} must contain exactly three symbols`] };
  }
  for (const s of legend) if (!isSymbol(s)) errors.push(`${name} contains unknown symbol ${String(s)}`);
  if (new Set(legend).size !== 3) errors.push(`${name} symbols must be distinct`);
  if (!legend.includes('moon')) errors.push(`${name} must contain moon`);
  if (!legend.includes('bell')) errors.push(`${name} must contain bell`);
  return { ok: errors.length === 0, errors };
}

/** Startup validation (20.3). Refuses a missing drawer or a symbol absent from the legends. */
export function validateNightConfig(config: NightConfig): ValidationResult {
  const errors: string[] = [];
  const row = validateLegend(config.rowLegend, 'rowLegend');
  const col = validateLegend(config.columnLegend, 'columnLegend');
  errors.push(...row.errors, ...col.errors);

  if (row.ok && col.ok) {
    const { row: hr, column: hc } = config.ticketHoles;
    if (!config.rowLegend.includes(hr)) errors.push(`ticket row hole symbol ${String(hr)} is absent from rowLegend`);
    if (!config.columnLegend.includes(hc)) errors.push(`ticket column hole symbol ${String(hc)} is absent from columnLegend`);
    if (!allDrawerIds(config.rowLegend, config.columnLegend).includes(config.reelDrawer)) {
      errors.push(`reelDrawer ${String(config.reelDrawer)} does not exist`);
    } else if (config.reelDrawer !== `${hr}-${hc}`) {
      errors.push(`reelDrawer ${config.reelDrawer} does not match ticket holes ${hr}-${hc}`);
    }
  }

  const { track, focus } = config;
  if (!(track.min < track.max)) errors.push('track.min must be less than track.max');
  if (!(track.alignedAt >= track.min && track.alignedAt <= track.max)) errors.push('track.alignedAt must lie on the track');
  if (!(track.toleranceMm > 0)) errors.push('track.toleranceMm must be positive');
  if (!(focus.toleranceDeg > 0)) errors.push('focus.toleranceDeg must be positive');

  return { ok: errors.length === 0, errors };
}

/**
 * Corners are indexed 0..3. The four candidate orientations (identity, 180 deg
 * rotation, horizontal and vertical reflection) put the clipped corner on four
 * different corners, so exactly one equals the guide corner (7.1, 7.5).
 */
export function ticketOrientationFits(cornerIndex: number, guideCornerIndex: number): boolean {
  return cornerIndex === guideCornerIndex;
}

/** Ticket_Light symbols, or null when hidden (not on the counter, or not fitted). */
export function resolveTicketLight(
  config: NightConfig,
  ticketOnCounter: boolean,
  cornerIndex: number,
  guideCornerIndex: number,
): TicketLight | null {
  if (!ticketOnCounter || !ticketOrientationFits(cornerIndex, guideCornerIndex)) return null;
  return { row: config.ticketHoles.row, column: config.ticketHoles.column };
}

/** Contents of a Drawer: a pure function of (id, reelDrawer), independent of open history (8.14). */
export function drawerContents(id: DrawerId, reelDrawer: DrawerId): 'reel' | 'ordinary' {
  return id === reelDrawer ? 'reel' : 'ordinary';
}

/** Cabinet_Labels generated from the same legend data as the Light_Counter (8.2, 20.4). */
export function legendToLabels(config: Pick<NightConfig, 'rowLegend' | 'columnLegend'>): CabinetLabels {
  return { rows: [...config.rowLegend], columns: [...config.columnLegend] };
}
