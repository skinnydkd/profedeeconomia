// src/lib/games/stonks/references.ts
// "What if": the same 25 years played by portfolios that never change their mind.
import type { AssetId, Half } from './types';
import { capitalGainsTax, commissionRate, cpiIndex, toReal } from './money';
import { semesterReturn } from './data/market';
import { INITIAL_CASH, INCOME_PER_SEMESTER } from './data';
import { TOTAL_ROUNDS } from './engine';

export type ReferenceId = 'depositos' | 'mixta' | 'bolsa_es';

/** Shares must sum to 1. */
export const REFERENCES: Record<ReferenceId, Partial<Record<AssetId, number>>> = {
  depositos: { deposito: 1 },
  mixta: { mundial: 0.6, deuda: 0.4 },
  bolsa_es: { bolsa_es: 1 },
};

export interface ReferenceResult {
  series: number[];  // net worth at the end of each semester, before the final tax
  final: number;     // after liquidating and paying tax on the gains
  real: number;      // `final` in purchasing power of the window's start year
}

/**
 * Buys by fixed shares with every pay packet and never sells: exactly what
 * «El Mercat» does (ai.ts), so { mundial: 1 } must reproduce it to the cent.
 * Like it, a reference portfolio gets the same income and pays the same
 * commission as the player, and meets no life events.
 */
export function runReference(startYear: number, shares: Partial<Record<AssetId, number>>): ReferenceResult {
  const ids = Object.keys(shares) as AssetId[];
  const value = Object.fromEntries(ids.map((id) => [id, INITIAL_CASH * shares[id]!])) as Record<AssetId, number>;
  let cost = INITIAL_CASH;
  const series: number[] = [];

  for (let round = 0; round < TOTAL_ROUNDS; round++) {
    const year = startYear + Math.floor(round / 2);
    const half = (round % 2) as Half;
    const invested = INCOME_PER_SEMESTER * cpiIndex(startYear, round) * (1 - commissionRate(year));
    cost += invested;
    for (const id of ids) {
      value[id] = (value[id] + invested * shares[id]!) * (1 + (semesterReturn(id, year, half) ?? 0));
    }
    series.push(ids.reduce((sum, id) => sum + value[id], 0));
  }

  const gross = series[series.length - 1];
  const final = gross - capitalGainsTax(gross - cost);
  return { series, final, real: toReal(final, cpiIndex(startYear, TOTAL_ROUNDS)) };
}

/**
 * Largest fall from a previous high, as a fraction (0.35 = it once stood 35 %
 * below its peak). Measured on net worth with the pay packets already in it, so
 * it understates what the investments alone lost: it is what the saver saw.
 */
export function maxDrawdown(series: number[]): number {
  let peak = 0;
  let worst = 0;
  for (const v of series) {
    peak = Math.max(peak, v);
    if (peak > 0) worst = Math.max(worst, (peak - v) / peak);
  }
  return worst;
}

/** Everything paid in over the game, in euros of the window's start year. */
export const CONTRIBUTED_REAL = INITIAL_CASH + TOTAL_ROUNDS * INCOME_PER_SEMESTER;
