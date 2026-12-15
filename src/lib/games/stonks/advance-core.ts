// src/lib/games/stonks/advance-core.ts
// The money-moving rules, kept apart from the semester orchestration in
// engine.ts so they can be read and tested on their own.
import type { AssetId, Flow, GameState, Position } from './types';
import { ASSET_IDS } from './data';
import { sellFrom } from './money';

/** Add money to a position with no latent gain attached (income, a windfall). */
export const credit = (p: Position, amount: number): Position =>
  ({ value: p.value + amount, cost: p.cost + amount });

export const sumValues = (h: Record<AssetId, Position>): number =>
  ASSET_IDS.reduce((sum, id) => sum + h[id].value, 0);

export const sumCosts = (h: Record<AssetId, Position>): number =>
  ASSET_IDS.reduce((sum, id) => sum + h[id].cost, 0);

/** Book euros put into (positive) or taken out of (negative) a product. */
export function bookFlow(flows: GameState['flows'], id: AssetId, amount: number): GameState['flows'] {
  const f: Flow = flows[id] ?? { in: 0, out: 0, peak: 0 };
  const next = amount >= 0 ? { ...f, in: f.in + amount } : { ...f, out: f.out - amount };
  next.peak = Math.max(f.peak, next.in - next.out);
  return { ...flows, [id]: next };
}

/** Keep `holdings.deposito` equal to the sum of the open deposits. */
export const withLots = (s: GameState, lots: GameState['lots']): GameState => ({
  ...s,
  lots,
  holdings: {
    ...s.holdings,
    deposito: {
      value: lots.reduce((sum, l) => sum + l.value, 0),
      cost: lots.reduce((sum, l) => sum + l.principal, 0),
    },
  },
});

export const addCash = (s: GameState, amount: number): GameState =>
  ({ ...s, holdings: { ...s.holdings, efectivo: credit(s.holdings.efectivo, amount) } });

/** Sell `amount` € of a traded product at no commission: the caller bills it if it applies. */
export function liquidate(s: GameState, id: AssetId, amount: number): GameState {
  const { position, realised } = sellFrom(s.holdings[id], amount);
  return {
    ...s,
    holdings: { ...s.holdings, [id]: position },
    pendingGain: s.pendingGain + realised,
  };
}

/** Break a deposit early: the principal comes back and the interest is lost. */
export function breakLot(s: GameState, lotId: number): GameState {
  const lot = s.lots.find((l) => l.id === lotId);
  if (!lot) return s;
  const next = addCash(withLots(s, s.lots.filter((l) => l.id !== lotId)), lot.principal);
  return { ...next, flows: bookFlow(next.flows, 'deposito', -lot.principal) };
}

/**
 * Take `amount` € from the player. Cash pays first, then the savings account,
 * which is what it is there for. Only when both run out is anything FORCED:
 * the traded products are sold in proportion, and after them the deposits are
 * broken one by one.
 *
 * Gains realised this way go to `pendingGain` rather than being taxed here.
 * Taxing them on the spot would recurse: tax → forced sale → gain → more tax.
 */
export function payFrom(s: GameState, amount: number): { state: GameState; paid: number; forced: boolean } {
  let next = s;
  let forced = false;
  const short = () => amount - next.holdings.efectivo.value;
  const raise = (id: AssetId, euros: number) => {
    next = addCash(liquidate(next, id, euros), euros);
    next = { ...next, flows: bookFlow(next.flows, id, -euros) };
  };

  if (short() > 1e-9 && next.holdings.cuenta.value > 0) {
    raise('cuenta', Math.min(short(), next.holdings.cuenta.value));
  }
  if (short() > 1e-9) {
    const ids = ASSET_IDS.filter((id) => id !== 'efectivo' && id !== 'deposito' && next.holdings[id].value > 0);
    const pool = ids.reduce((sum, id) => sum + next.holdings[id].value, 0);
    const take = Math.min(short(), pool);
    for (const id of ids) raise(id, take * (next.holdings[id].value / pool));
    forced = pool > 0;
  }
  while (short() > 1e-9 && next.lots.length > 0) {
    next = breakLot(next, next.lots[0].id);
    forced = true;
  }
  const paid = Math.min(amount, next.holdings.efectivo.value);
  return { state: addCash(next, -paid), paid, forced };
}
