// src/lib/games/stonks/engine.ts
import type { AssetId, AssetMeta, GameState, Position, SemesterReport, StockId } from './types';
import { capitalGainsTax, commissionRate, cpiIndex, toReal } from './money';
import { ANNUAL, semesterReturn } from './data/market';
import {
  ASSETS, ASSET_IDS, assetMeta, isAvailable, STAR_STOCKS,
  INITIAL_CASH, INCOME_PER_SEMESTER, LIFE_EVENTS, LIFE_EVENT_CHANCE, DEPOSIT_TERMS,
} from './data';
import { aiAdvance } from './ai';
import { addCash, bookFlow, breakLot, credit, liquidate, payFrom, sumCosts, sumValues, withLots } from './advance-core';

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

/** With a class code the window and the companies come from the code, not from `rng`. */
export function createInitialState(rng: () => number = Math.random, classCode: string | null = null): GameState {
  if (classCode) rng = seededRng(seedFromCode(classCode));
  const startYear = drawWindow(rng);
  const holdings = emptyHoldings();
  // Initial capital is defined in start-year euros, so every window opens the
  // same. The first pay packet is already in it: income lands at the START of
  // each semester, or the player would lose one semester of return on every
  // euro they earn against a benchmark that invests on payday.
  const cash = INITIAL_CASH + INCOME_PER_SEMESTER;
  holdings.efectivo = { value: cash, cost: cash };
  return {
    startYear,
    round: 0,
    stocks: drawStocks(startYear, rng),
    holdings,
    lots: [],
    nextLotId: 1,
    flows: {},
    trades: [],
    autoInvest: null,
    classCode,
    pendingGain: 0,
    received: cash,
    eventsNet: 0,
    totalTax: 0,
    totalCosts: 0,
    peakStockShare: 0,
    ai: { value: INITIAL_CASH, cost: INITIAL_CASH },
    lastReturns: {},
    report: null,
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

// ── Figures for the board ─────────────────────────────────────────────────

export const netWorth = (s: GameState): number => sumValues(s.holdings);

export const realNetWorth = (s: GameState): number =>
  toReal(netWorth(s), cpiIndex(s.startYear, s.round));

/** A start-year euro amount expressed in the current semester's euros. */
export const inflate = (amount: number, s: GameState): number =>
  amount * cpiIndex(s.startYear, s.round);

/** «El Mercado» with this semester's pay packet invested, so it compares with `netWorth`. */
export const marketWorth = (s: GameState): number =>
  s.round >= TOTAL_ROUNDS
    ? s.ai.value
    : s.ai.value + inflate(INCOME_PER_SEMESTER, s) * (1 - commissionRate(currentYear(s)));

/** Tax already owed for what has been sold; it is collected when the semester is played. */
export const taxDue = (s: GameState): number => capitalGainsTax(s.pendingGain);

/** Cash the player may spend: what is in hand minus the tax set aside. */
export const spendable = (s: GameState): number =>
  Math.max(0, s.holdings.efectivo.value - taxDue(s));

/** Accumulated profit of a product, in euros and over the most money ever put in it. */
export function profit(s: GameState, id: AssetId): { gain: number; pct: number } {
  const f = s.flows[id];
  if (!f) return { gain: 0, pct: 0 };
  const gain = f.out + s.holdings[id].value - f.in;
  return { gain, pct: f.peak > 0 ? gain / f.peak : 0 };
}

/**
 * Price of a product since the window opened (or since it was listed), 100 at
 * the first point. `round` is the semester the price OPENS, so nothing beyond
 * `untilRound` is ever shown to a player who is still in it.
 */
export function priceSeries(id: AssetId, startYear: number, untilRound: number): { round: number; price: number }[] {
  const out: { round: number; price: number }[] = [];
  let price = 100;
  for (let r = 0; r < untilRound; r++) {
    const ret = semesterReturn(id, startYear + Math.floor(r / 2), (r % 2) as 0 | 1);
    if (ret === null) continue;
    if (out.length === 0) out.push({ round: r, price });
    price *= 1 + ret;
    out.push({ round: r + 1, price });
  }
  return out;
}

// ── Buying and selling ────────────────────────────────────────────────────

/** The bank charges nothing to move money in and out of its own accounts. */
export const tradeRate = (s: GameState, id: AssetId): number =>
  id === 'cuenta' ? 0 : commissionRate(currentYear(s));

const tradeable = (s: GameState, id: AssetId): boolean =>
  id !== 'efectivo' && id !== 'deposito' && availableAssets(s).some((a) => a.id === id);

/** Put `amount` € of cash into a product. The commission comes out of that amount. */
export function buy(s: GameState, id: AssetId, amount: number): GameState {
  const spent = Math.min(amount, spendable(s));
  if (!(spent > 0) || !tradeable(s, id)) return s;
  const commission = spent * tradeRate(s, id);
  const paid = addCash(s, -spent);
  return {
    ...paid,
    holdings: { ...paid.holdings, [id]: credit(paid.holdings[id], spent - commission) },
    flows: bookFlow(s.flows, id, spent),
    trades: [...s.trades, { round: s.round, id, kind: 'buy' }],
    totalCosts: s.totalCosts + commission,
  };
}

/** Sell `amount` € of a product. The gain is taxed when the semester is played. */
export function sell(s: GameState, id: AssetId, amount: number): GameState {
  const sold = Math.min(amount, s.holdings[id].value);
  if (!(sold > 0) || !tradeable(s, id)) return s;
  const commission = sold * tradeRate(s, id);
  const next = addCash(liquidate(s, id, sold), sold - commission);
  return {
    ...next,
    flows: bookFlow(s.flows, id, -(sold - commission)),
    trades: [...s.trades, { round: s.round, id, kind: 'sell' }],
    totalCosts: s.totalCosts + commission,
  };
}

/** Yearly rate a deposit of `term` semesters would fix if opened today. */
export function depositRate(s: GameState, term: number): number {
  const t = DEPOSIT_TERMS.find((x) => x.semesters === term);
  return t ? (ANNUAL[currentYear(s)].deposito ?? 0) * t.factor : 0;
}

export const accountRate = (s: GameState): number => ANNUAL[currentYear(s)].cuenta ?? 0;

export function openDeposit(s: GameState, term: number, amount: number): GameState {
  const principal = Math.min(amount, spendable(s));
  if (!(principal > 0) || !DEPOSIT_TERMS.some((t) => t.semesters === term)) return s;
  const lot = { id: s.nextLotId, principal, value: principal, rate: depositRate(s, term), term, left: term };
  return {
    ...withLots(addCash(s, -principal), [...s.lots, lot]),
    nextLotId: s.nextLotId + 1,
    flows: bookFlow(s.flows, 'deposito', principal),
  };
}

export const cancelDeposit = breakLot;

/** Deposits are left out: they need a term, which is a decision of its own. */
export const setAutoInvest = (s: GameState, id: AssetId | null): GameState =>
  id === null || tradeable(s, id) ? { ...s, autoInvest: id } : s;

// ── Semester advance ──────────────────────────────────────────────────────

/** The semester's pay packet, and its automatic purchase if the player set one up. */
function payday(s: GameState): GameState {
  const income = inflate(INCOME_PER_SEMESTER, s);
  const paid = { ...addCash(s, income), received: s.received + income };
  return paid.autoInvest ? buy(paid, paid.autoInvest, income) : paid;
}

/**
 * One semester. The order is load-bearing:
 *   1. tax on what was sold, 2. the market moves and deposits accrue, 3. deposits
 *   that reach their term pay back, 4. any company whose final semester this is
 *   leaves the board, 5. life event, 6. the books close, 7. next pay packet.
 */
export function advanceSemester(s: GameState, rng: () => number = Math.random): GameState {
  if (s.round >= TOTAL_ROUNDS) return s;
  const year = currentYear(s);
  const half = currentHalf(s);

  // 1. Tax. A net loss is kept to offset later gains.
  // ponytail: no expiry, Spanish law allows four years; track it by year if it ever matters.
  const due = payFrom({ ...s, pendingGain: Math.min(0, s.pendingGain) }, taxDue(s));
  let next = due.state;
  let forced = due.forced;

  // 2. The market moves. Value changes; cost basis never does.
  const lastReturns: GameState['lastReturns'] = {};
  const holdings = { ...next.holdings };
  for (const id of ASSET_IDS) {
    if (id === 'deposito') continue;               // deposits follow their own contract
    const r = semesterReturn(id, year, half);
    if (r === null) continue;
    lastReturns[id] = r;
    holdings[id] = { ...holdings[id], value: holdings[id].value * (1 + r) };
  }
  next = { ...next, holdings };

  // 3. Deposits: half a year of the rate they were signed at.
  const grown = next.lots.map((l) => ({ ...l, value: l.value * Math.sqrt(1 + l.rate), left: l.left - 1 }));
  const done = grown.filter((l) => l.left <= 0);
  const matured = done.reduce((sum, l) => sum + l.value, 0);
  next = withLots(next, grown.filter((l) => l.left > 0));
  if (matured > 0) {
    next = addCash(next, matured);
    next = {
      ...next,
      pendingGain: next.pendingGain + matured - done.reduce((sum, l) => sum + l.principal, 0),
      flows: bookFlow(next.flows, 'deposito', -matured),
    };
  }

  // 4. A company leaves the board. Its final return is already in the value, and
  //    whatever is left (a buy-out price, or nothing at all) is paid in cash.
  const deaths: SemesterReport['deaths'] = [];
  for (const id of s.stocks) {
    const m = assetMeta[id];
    if (m.untilYear !== year || (m.untilHalf ?? 1) !== half) continue;
    const paid = next.holdings[id].value;
    const realised = paid - next.holdings[id].cost;
    next = addCash(next, paid);
    next = {
      ...next,
      holdings: { ...next.holdings, [id]: { value: 0, cost: 0 } },
      pendingGain: next.pendingGain + realised,
      flows: paid > 0 ? bookFlow(next.flows, id, -paid) : next.flows,
      autoInvest: next.autoInvest === id ? null : next.autoInvest,
    };
    deaths.push({ id, paid });
  }

  // 5. Life event. An expense larger than cash and savings forces a sale at
  //    whatever price the market is offering, which is exactly the point.
  let event: SemesterReport['event'] = null;
  let eventAmount = 0;
  if (rng() < LIFE_EVENT_CHANCE) {
    event = LIFE_EVENTS[Math.min(Math.floor(rng() * LIFE_EVENTS.length), LIFE_EVENTS.length - 1)];
    const amount = inflate(event.amount, s);
    if (amount >= 0) {
      next = addCash(next, amount);
      eventAmount = amount;
    } else {
      const bill = payFrom(next, -amount);
      next = bill.state;
      eventAmount = -bill.paid;
      forced = forced || bill.forced;
    }
  }

  // 6. Close the books.
  const round = s.round + 1;
  const nominal = sumValues(next.holdings);
  const ai = aiAdvance(s.ai, year, half, inflate(INCOME_PER_SEMESTER, s));
  const biggestStock = s.stocks.reduce((max, id) => Math.max(max, next.holdings[id].value), 0);
  const before = new Set(availableAssets(s).map((a) => a.id));
  next = {
    ...next,
    round,
    ai,
    lastReturns,
    eventsNet: s.eventsNet + eventAmount,
    totalTax: s.totalTax + due.paid,
    totalCosts: s.totalCosts + due.paid,
    peakStockShare: nominal > 0 ? Math.max(s.peakStockShare, biggestStock / nominal) : s.peakStockShare,
    deaths: [...s.deaths, ...deaths.map((d) => d.id)],
    history: [...s.history, {
      year, half, nominal,
      real: toReal(nominal, cpiIndex(s.startYear, round)),
      ai: ai.value,
    }],
    phase: round >= TOTAL_ROUNDS ? 'finished' : s.phase,
  };
  next.report = {
    event, eventAmount, forced, tax: due.paid, matured, deaths,
    arrivals: round >= TOTAL_ROUNDS
      ? []
      : availableAssets(next).map((a) => a.id).filter((id) => !before.has(id)),
  };

  // 7. The next pay packet, already on the table when the board opens.
  return round >= TOTAL_ROUNDS ? next : payday(next);
}

/** True when the semester left something the player should see before going on. */
export function needsAttention(s: GameState): boolean {
  const r = s.report;
  return !!r && (!!r.event || r.forced || r.matured > 0 || r.deaths.length > 0 || r.arrivals.length > 0);
}

/**
 * End of the game: both sides liquidate and settle the deferred tax on their
 * latent gains, so a player who traded all the way through is compared fairly
 * against a benchmark that never sold.
 */
export function finalize(s: GameState): { player: number; ai: number; tax: number } {
  const value = netWorth(s);
  const tax = capitalGainsTax(value - sumCosts(s.holdings) + s.pendingGain);
  return {
    player: value - tax,
    ai: s.ai.value - capitalGainsTax(s.ai.value - s.ai.cost),
    tax,
  };
}
