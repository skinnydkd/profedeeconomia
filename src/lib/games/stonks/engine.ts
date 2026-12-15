// src/lib/games/stonks/engine.ts
import type { AssetId, AssetMeta, GameState, Position, StockId } from './types';
import { capitalGainsTax, commissionRate, cpiIndex, toReal } from './money';
import { semesterReturn } from './data/market';
import {
  ASSETS, ASSET_IDS, assetMeta, isAvailable, STAR_STOCKS,
  INITIAL_CASH, INCOME_PER_SEMESTER, LIFE_EVENTS, LIFE_EVENT_CHANCE,
} from './data';
import { aiAdvance } from './ai';
import { credit, offeredIds, payFrom, rebalance, sumCosts, sumValues } from './advance-core';

export const WINDOW_YEARS = 25;
export const TOTAL_ROUNDS = WINDOW_YEARS * 2;
export const FIRST_START_YEAR = 1971;
export const LAST_START_YEAR = 2025 - WINDOW_YEARS + 1;   // 2001
export const STOCKS_PER_GAME = 5;

/** Clamped so a finished game still reports its last playable semester. */
export const currentYear = (s: GameState): number =>
  s.startYear + Math.floor(Math.min(s.round, TOTAL_ROUNDS - 1) / 2);

export const currentHalf = (s: GameState): 0 | 1 =>
  (Math.min(s.round, TOTAL_ROUNDS - 1) % 2) as 0 | 1;

// ── Class games ───────────────────────────────────────────────────────────

/** What a typed class code is reduced to: 'aula 3 ' and 'AULA3' are the same game. */
export const normalizeCode = (raw: string): string =>
  raw.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12);

/** FNV-1a: any text a teacher invents becomes a seed, so no code has to be issued or stored. */
function seedFromCode(code: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < code.length; i++) h = Math.imul(h ^ code.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/** mulberry32. */
function seededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The randomness for the semester about to be played. A class game derives it
 * from the code and the round, never from a running generator, so a student who
 * reloads and resumes still gets the life events the rest of the class got.
 */
export function roundRng(s: GameState): () => number {
  if (!s.classCode) return Math.random;
  return seededRng(seedFromCode(s.classCode) ^ Math.imul(s.round + 1, 0x9E3779B1));
}

const pick = <T>(xs: T[], rng: () => number): T =>
  xs[Math.min(Math.floor(rng() * xs.length), xs.length - 1)];

export function drawWindow(rng: () => number): number {
  const span = LAST_START_YEAR - FIRST_START_YEAR + 1;
  return FIRST_START_YEAR + Math.min(Math.floor(rng() * span), span - 1);
}

/**
 * Five companies drawn from those that trade inside the window.
 *
 * Guarantees, in priority order:
 *   1. one that actually DIES inside the window — a collapse falling after the
 *      final semester is a fact the player never gets to see;
 *   2. one star.
 *
 * Both decay silently when the window makes them impossible (nobody dies
 * between 1971 and 1995) rather than looping or throwing.
 */
export function drawStocks(startYear: number, rng: () => number): StockId[] {
  const endYear = startYear + WINDOW_YEARS - 1;
  const candidates = ASSETS
    .filter((a) => a.group === 'empresa' && a.fromYear <= endYear)
    .map((a) => a.id as StockId);
  if (candidates.length <= STOCKS_PER_GAME) return candidates;

  const diesInside = (id: StockId): boolean => {
    const u = assetMeta[id].untilYear;
    return u !== undefined && u >= startYear && u <= endYear;
  };

  const chosen: StockId[] = [];
  const takeOne = (pool: StockId[]) => {
    const free = pool.filter((id) => !chosen.includes(id));
    if (free.length) chosen.push(pick(free, rng));
  };

  takeOne(candidates.filter(diesInside));
  takeOne(candidates.filter((id) => STAR_STOCKS.includes(id)));
  while (chosen.length < STOCKS_PER_GAME) takeOne(candidates);
  return chosen;
}

export const emptyHoldings = (): Record<AssetId, Position> =>
  Object.fromEntries(ASSET_IDS.map((id) => [id, { value: 0, cost: 0 }])) as Record<AssetId, Position>;

export const zeroAllocation = (): Record<AssetId, number> =>
  Object.fromEntries(ASSET_IDS.map((id) => [id, 0])) as Record<AssetId, number>;

/** With a class code the window and the companies come from the code, not from `rng`. */
export function createInitialState(rng: () => number = Math.random, classCode: string | null = null): GameState {
  if (classCode) rng = seededRng(seedFromCode(classCode));
  const startYear = drawWindow(rng);
  const holdings = emptyHoldings();
  // Initial capital is defined in start-year euros, so every window opens the same.
  holdings.efectivo = { value: INITIAL_CASH, cost: INITIAL_CASH };
  return {
    startYear,
    round: 0,
    stocks: drawStocks(startYear, rng),
    seenCards: [],
    holdings,
    allocation: zeroAllocation(),
    lastAllocation: null,
    classCode,
    pendingGain: 0,
    totalCosts: 0,
    peakStockShare: 0,
    ai: { value: INITIAL_CASH, cost: INITIAL_CASH },
    lastEvent: null,
    lastReturns: null,
    lastGains: null,
    lastCosts: null,
    lastDeath: null,
    deaths: [],
    history: [],
    phase: 'start',
  };
}

/** What the board shows this semester: base assets plus only the drawn companies. */
export function availableAssets(s: GameState): AssetMeta[] {
  const year = currentYear(s);
  const half = currentHalf(s);
  return ASSETS.filter((a) => {
    if (a.group === 'empresa' && !s.stocks.includes(a.id as StockId)) return false;
    return isAvailable(a, year, half);
  });
}

// ── Semester advance ──────────────────────────────────────────────────────

export const netWorth = (s: GameState): number => sumValues(s.holdings);

export const realNetWorth = (s: GameState): number =>
  toReal(netWorth(s), cpiIndex(s.startYear, s.round));

/** A start-year euro amount expressed in the current semester's euros. */
export const inflate = (amount: number, s: GameState): number =>
  amount * cpiIndex(s.startYear, s.round);

export const allocationSum = (s: GameState): number =>
  availableAssets(s).reduce((sum, a) => sum + (s.allocation[a.id] || 0), 0);

export const isAllocationValid = (s: GameState): boolean => allocationSum(s) === 100;

/**
 * The semester's pay packet, in the player's cash before they allocate.
 *
 * Income arrives at the START of the semester on purpose. Paying it at the end
 * would cost the player one semester of return on every euro they earn, and a
 * benchmark that invests on payday would then beat a perfectly passive player
 * by about 2 % over 25 years for a reason no student could ever discover.
 */
const withIncome = (s: GameState): Record<AssetId, Position> => ({
  ...s.holdings,
  efectivo: credit(s.holdings.efectivo, inflate(INCOME_PER_SEMESTER, s)),
});

interface Plan {
  holdings: Record<AssetId, Position>;
  commission: number;
  tax: number;
}

/**
 * Price the move, then execute it against what is left after paying for it.
 *
 * Two passes: the first prices the trade against the whole pot, the second
 * allocates the pot minus that bill. The alternative — allocate everything,
 * then bill — leaves a player who chose 100 % equities with no cash to pay
 * with, forcing a sale and a phantom tax charge every single semester.
 *
 * The second pass moves marginally less than the first, so the bill is a
 * hair's breadth high. It is quoted from the first pass either way, which is
 * what keeps previewCost honest: the figure shown is the figure charged.
 */
function planSemester(s: GameState, holdings: Record<AssetId, Position>): Plan {
  const offered = offeredIds(availableAssets(s));
  const total = sumValues(holdings);

  const priced = rebalance(holdings, s.allocation, offered, total);
  const commission = priced.turnover * commissionRate(currentYear(s));
  const tax = capitalGainsTax(priced.realised + s.pendingGain);

  const executed = rebalance(holdings, s.allocation, offered, Math.max(0, total - commission - tax));
  return { holdings: executed.holdings, commission, tax };
}

/**
 * A hold needs a previous split to buy by, so the first semester cannot be one.
 * Nor can a semester whose pending tax bill (left by a forced sale) is larger
 * than the income: paying it would mean selling, and a hold never sells.
 */
export const canHold = (s: GameState): boolean =>
  !!s.lastAllocation && capitalGainsTax(s.pendingGain) <= inflate(INCOME_PER_SEMESTER, s);

/**
 * The board as it opens: the last confirmed split, minus whatever can no longer
 * be bought. A company that died leaves its share unassigned on purpose, so the
 * player has to decide where that money goes.
 */
export function openingAllocation(s: GameState): Record<AssetId, number> {
  const next = zeroAllocation();
  if (!s.lastAllocation) return next;
  for (const a of availableAssets(s)) next[a.id] = s.lastAllocation[a.id] || 0;
  return next;
}

/**
 * Hold: sell nothing, and buy with this semester's income by the last confirmed
 * split. Whatever that split kept in cash, or pointed at an asset that no longer
 * trades, stays in cash.
 *
 * Nothing is sold, so no gain is realised and the only cost is the commission
 * on what is bought. This is the buy-and-hold the benchmark plays, and the two
 * must cost the same: a holder of 100 % world index stays level with it.
 */
function planHold(s: GameState, holdings: Record<AssetId, Position>): Plan {
  const last = s.lastAllocation ?? zeroAllocation();
  const income = inflate(INCOME_PER_SEMESTER, s);
  const targets = availableAssets(s).filter((a) => a.id !== 'efectivo' && (last[a.id] || 0) > 0);
  const share = (id: AssetId): number => (last[id] || 0) / 100;

  // Only gains left over from a forced sale: a hold realises none. It comes out
  // of the income first (canHold guarantees it fits), and the rest is invested.
  const tax = capitalGainsTax(s.pendingGain);
  const toInvest = income - tax;
  const commission = toInvest * targets.reduce((sum, a) => sum + share(a.id), 0) * commissionRate(currentYear(s));
  const budget = toInvest - commission;

  const next = { ...holdings };
  let spent = commission + tax;
  for (const a of targets) {
    const amount = budget * share(a.id);
    next[a.id] = credit(next[a.id], amount);
    spent += amount;
  }
  // `holdings` already includes the income, so cash always covers `spent`.
  next.efectivo = { value: next.efectivo.value - spent, cost: next.efectivo.cost - spent };
  return { holdings: next, commission, tax };
}

const plan = (s: GameState, hold: boolean): Plan =>
  hold && canHold(s) ? planHold(s, withIncome(s)) : planSemester(s, withIncome(s));

/** What confirming the current allocation (or holding) would cost, shown before committing. */
export function previewCost(s: GameState, hold = false): { commission: number; tax: number } {
  const { commission, tax } = plan(s, hold);
  return { commission, tax };
}

/**
 * One semester. The order is load-bearing:
 *   1. income lands, 2. the allocation is priced and executed, 3. the market
 *   moves, 4. any company whose final semester this is collapses, 5. life event.
 * Pricing BEFORE the returns is what makes a still portfolio cost nothing.
 */
export function advanceSemester(s: GameState, rng: () => number = Math.random, hold = false): GameState {
  const year = currentYear(s);
  const half = currentHalf(s);
  const income = inflate(INCOME_PER_SEMESTER, s);

  // 1-2. Income arrives, then the allocation is priced and executed.
  const held = hold && canHold(s);
  const done = plan(s, held);
  let holdings = done.holdings;
  let pendingGain = 0;
  let forced = false;

  // 3. The market moves. Value changes; cost basis never does.
  const lastReturns: Partial<Record<AssetId, number>> = {};
  const lastGains: NonNullable<GameState['lastGains']> = {};
  for (const id of ASSET_IDS) {
    const r = semesterReturn(id, year, half);
    if (r === null) continue;
    lastReturns[id] = r;
    if (holdings[id].value > 0) lastGains[id] = { held: holdings[id].value, gain: holdings[id].value * r };
    holdings[id] = { ...holdings[id], value: holdings[id].value * (1 + r) };
  }

  // 4. A company dies: the position is gone; whatever is left is paid out in cash.
  let lastDeath: StockId | null = null;
  const deaths = [...s.deaths];
  for (const id of s.stocks) {
    const m = assetMeta[id];
    if (m.untilYear === year && (m.untilHalf ?? 1) === half) {
      lastDeath = id;
      deaths.push(id);
      pendingGain += holdings[id].value - holdings[id].cost;
      // A buyout (finalReturn > -1) pays out what is left; value is already post-return.
      holdings.efectivo = credit(holdings.efectivo, holdings[id].value);
      holdings[id] = { value: 0, cost: 0 };
    }
  }

  // 5. Life event. An expense larger than cash forces a sale at whatever price
  //    the market happens to be offering, which is exactly the point.
  let lastEvent: GameState['lastEvent'] = null;
  if (rng() < LIFE_EVENT_CHANCE) {
    const ev = LIFE_EVENTS[Math.min(Math.floor(rng() * LIFE_EVENTS.length), LIFE_EVENTS.length - 1)];
    const amount = inflate(ev.amount, s);
    lastEvent = ev;
    if (amount >= 0) {
      holdings.efectivo = credit(holdings.efectivo, amount);
    } else {
      const paid = payFrom(holdings, -amount);
      holdings = paid.holdings;
      pendingGain += paid.realised;
      forced = paid.forced;
    }
  }

  // 6. Book the semester.
  const nextRound = s.round + 1;
  const nominal = sumValues(holdings);
  const ai = aiAdvance(s.ai, year, half, income);
  const biggestStock = s.stocks.reduce((max, id) => Math.max(max, holdings[id].value), 0);

  return {
    ...s,
    round: nextRound,
    holdings,
    allocation: zeroAllocation(),
    lastAllocation: held ? s.lastAllocation : { ...s.allocation },
    pendingGain,
    totalCosts: s.totalCosts + done.commission + done.tax,
    peakStockShare: nominal > 0
      ? Math.max(s.peakStockShare, biggestStock / nominal)
      : s.peakStockShare,
    ai,
    lastEvent,
    lastReturns,
    lastGains,
    lastCosts: { commission: done.commission, tax: done.tax, forced },
    lastDeath,
    deaths,
    history: [...s.history, {
      year, half, nominal,
      real: toReal(nominal, cpiIndex(s.startYear, nextRound)),
      ai: ai.value,
    }],
    phase: nextRound >= TOTAL_ROUNDS ? 'reveal' : 'results',
  };
}

/**
 * End of the game: both sides liquidate and settle the deferred tax on their
 * latent gains, so a player who traded all the way through is compared fairly
 * against a benchmark that never sold.
 */
export function finalize(s: GameState): { player: number; ai: number } {
  const value = netWorth(s);
  return {
    player: value - capitalGainsTax(value - sumCosts(s.holdings) + s.pendingGain),
    ai: s.ai.value - capitalGainsTax(s.ai.value - s.ai.cost),
  };
}
