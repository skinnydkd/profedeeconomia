// src/lib/games/stonks/advance.test.ts
// Buying, selling, bank products and the semester advance. The draws and the
// calendar are in engine.test.ts.
import { describe, it, expect } from 'vitest';
import {
  createInitialState, advanceSemester, availableAssets, finalize, buy, sell, openDeposit,
  cancelDeposit, depositRate, setAutoInvest, netWorth, realNetWorth, inflate, marketWorth,
  profit, priceSeries, spendable, taxDue, needsAttention, TOTAL_ROUNDS,
} from './engine';
import { ANNUAL, INCOME_PER_SEMESTER, LIFE_EVENT_CHANCE, LIFE_EVENTS } from './data';
import { semesterReturn } from './data/market';
import { capitalGainsTax } from './money';
import type { AssetId, GameState } from './types';

/** rng above LIFE_EVENT_CHANCE: no life event ever fires. */
const quiet = () => 0.99;

/** Fires the life event, then selects `id` from the table. */
const firesEvent = (id: string) => {
  const i = LIFE_EVENTS.findIndex((e) => e.id === id);
  if (i < 0) throw new Error(`no life event ${id}`);
  let call = 0;
  return () => (call++ === 0 ? 0.01 : (i + 0.5) / LIFE_EVENTS.length);
};

/** A game parked in a known window with a known board and `cash` in hand. */
const game = (over: Partial<GameState> = {}, cash = 10000): GameState => {
  const s = createInitialState(quiet);
  s.holdings.efectivo = { value: cash, cost: cash };
  return { ...s, startYear: 2001, stocks: ['e_itx'], phase: 'board', received: cash, ...over };
};

/** `game` already holding `value` € of an asset bought for `cost` €. */
const holding = (id: AssetId, value: number, cost = value, over: Partial<GameState> = {}, cash = 0): GameState => {
  const s = game(over, cash);
  s.holdings[id] = { value, cost };
  s.flows = { [id]: { in: cost, out: 0, peak: cost } };
  return s;
};

describe('buying', () => {
  it('takes the commission out of the amount and books the purchase', () => {
    const s = buy(game(), 'mundial', 4000);             // 2001 is in the 0,5 % tier
    expect(s.holdings.efectivo.value).toBeCloseTo(6000, 6);
    expect(s.holdings.mundial.value).toBeCloseTo(3980, 6);
    expect(s.totalCosts).toBeCloseTo(20, 6);
    expect(profit(s, 'mundial').gain).toBeCloseTo(-20, 6);
    expect(s.trades).toEqual([{ round: 0, id: 'mundial', kind: 'buy' }]);
  });

  it('never spends more than the cash in hand', () => {
    const s = buy(game(), 'oro', 999999);
    expect(s.holdings.efectivo.value).toBeCloseTo(0, 6);
    expect(s.flows.oro!.in).toBeCloseTo(10000, 6);
  });

  it('ignores an amount that is not a positive number', () => {
    const s = game();
    for (const bad of [0, -50, NaN]) expect(buy(s, 'oro', bad)).toBe(s);
  });

  it('refuses what the board does not offer, and deposits without a term', () => {
    const s = game({ startYear: 1971, stocks: [] });
    expect(buy(s, 'bitcoin', 100)).toBe(s);
    expect(buy(s, 'deposito', 100)).toBe(s);
    expect(buy(s, 'efectivo', 100)).toBe(s);
  });

  it('charges nothing to move money into the savings account and back', () => {
    const s = sell(buy(game(), 'cuenta', 3000), 'cuenta', 3000);
    expect(s.totalCosts).toBe(0);
    expect(s.holdings.efectivo.value).toBeCloseTo(10000, 6);
  });
});

describe('selling', () => {
  it('returns the proceeds at once and collects the tax when the semester is played', () => {
    const s = sell(holding('oro', 10000, 4000), 'oro', 10000);
    const proceeds = 10000 * 0.995;
    const tax = 6000 * 0.19;
    expect(s.holdings.efectivo.value).toBeCloseTo(proceeds, 6);
    expect(taxDue(s)).toBeCloseTo(tax, 6);
    expect(spendable(s)).toBeCloseTo(proceeds - tax, 6);  // the tax cannot be spent by mistake
    const next = advanceSemester(s, quiet);
    expect(next.report!.tax).toBeCloseTo(tax, 6);
    expect(next.totalTax).toBeCloseTo(tax, 6);
    expect(taxDue(next)).toBe(0);
  });

  it('lets a loss offset a gain, also one made in a later semester', () => {
    let s = sell(holding('deuda', 2000, 8000), 'deuda', 2000);
    expect(taxDue(s)).toBe(0);
    s = advanceSemester(s, quiet);
    s.holdings.oro = { value: 10000, cost: 4000 };
    expect(taxDue(sell(s, 'oro', 10000))).toBe(0);
  });

  it('does not tax a holding that merely went up while untouched', () => {
    expect(advanceSemester(holding('oro', 10000, 1000), quiet).totalTax).toBe(0);
  });

  it('keeps counting the profit of what was already sold', () => {
    const s = sell(holding('oro', 10000, 4000), 'oro', 10000);
    expect(profit(s, 'oro').gain).toBeCloseTo(9950 - 4000, 6);
    expect(profit(s, 'oro').pct).toBeCloseTo(5950 / 4000, 6);
  });
});

describe('time deposits', () => {
  it('fix the rate of the day they are opened, and pay back on their own', () => {
    // 2001-2003: the average rate falls from 3,8 % to 2,5 %.
    let s = openDeposit(game(), 6, 5000);
    const rate = depositRate(s, 6);
    expect(rate).toBeCloseTo(ANNUAL[2001].deposito! * 1.1, 10);
    for (let i = 0; i < 5; i++) {
      s = advanceSemester(s, quiet);
      expect(s.lots).toHaveLength(1);
      expect(s.report!.matured).toBe(0);
    }
    s = advanceSemester(s, quiet);
    const back = 5000 * (1 + rate) ** 3;
    expect(s.lots).toHaveLength(0);
    expect(s.report!.matured).toBeCloseTo(back, 4);
    expect(s.holdings.deposito.value).toBe(0);
    expect(profit(s, 'deposito').gain).toBeCloseTo(back - 5000, 4);
    expect(taxDue(s)).toBeCloseTo(capitalGainsTax(back - 5000), 4);
  });

  it('lose the interest, never the principal, when cancelled early', () => {
    let s = openDeposit(game(), 6, 5000);
    s = advanceSemester(s, quiet);
    expect(s.holdings.deposito.value).toBeGreaterThan(5000);
    const cash = s.holdings.efectivo.value;
    s = cancelDeposit(s, s.lots[0].id);
    expect(s.holdings.efectivo.value - cash).toBeCloseTo(5000, 6);
    expect(profit(s, 'deposito').gain).toBeCloseTo(0, 6);
    expect(taxDue(s)).toBe(0);
  });

  it('are measured against the money at work, not against every renewal', () => {
    let s = game();
    for (let i = 0; i < 4; i++) s = advanceSemester(openDeposit(s, 1, 1000), quiet);
    expect(s.flows.deposito!.in).toBeCloseTo(4000, 6);
    expect(profit(s, 'deposito').pct).toBeGreaterThan(0.05);   // about 3 % a year for two years
  });

  it('always pay more than the savings account', () => {
    for (let y = 1971; y <= 2025; y++) {
      expect(ANNUAL[y].cuenta!, `${y}`).toBeLessThan(ANNUAL[y].deposito! * 0.85);
    }
  });
});

describe('automatic investment', () => {
  it('puts every pay packet to work and ends level with «El Mercado»', () => {
    let s = game({ startYear: 1990, stocks: [] }, 0);
    s.holdings.mundial = { value: marketWorth(s), cost: marketWorth(s) };
    s.ai = { ...s.ai };
    s = setAutoInvest(s, 'mundial');
    while (s.round < TOTAL_ROUNDS) s = advanceSemester(s, quiet);
    const { player, ai } = finalize(s);
    expect(player / ai).toBeCloseTo(1, 4);
  });

  it('only accepts something that can be bought without more decisions', () => {
    expect(setAutoInvest(game(), 'deposito').autoInvest).toBeNull();
    expect(setAutoInvest(game(), 'bitcoin').autoInvest).toBeNull();   // 2001
    expect(setAutoInvest(game(), 'oro').autoInvest).toBe('oro');
  });

  it('stops when the company it was buying disappears', () => {
    let s = setAutoInvest(game({ stocks: ['e_enron'], round: 1 }), 'e_enron');
    s = advanceSemester(s, quiet);
    expect(s.autoInvest).toBeNull();
    expect(s.holdings.efectivo.value).toBeGreaterThan(10000);
  });
});

describe('the semester', () => {
  it('costs nothing to leave alone', () => {
    const s = advanceSemester(holding('mundial', 500000), quiet);
    expect(s.totalCosts).toBe(0);
    expect(s.holdings.mundial.cost).toBe(500000);
    expect(s.holdings.mundial.value).toBeCloseTo(500000 * (1 + s.lastReturns.mundial!), 4);
  });

  it('pays an inflation-linked packet into cash at the start of the next one', () => {
    const s = advanceSemester(game(), quiet);
    expect(s.holdings.efectivo.value).toBeCloseTo(10000 + inflate(INCOME_PER_SEMESTER, s), 6);
    const late = game({ startYear: 1971, round: 40 });   // 1991
    expect(inflate(INCOME_PER_SEMESTER, late)).toBeGreaterThan(INCOME_PER_SEMESTER * 3);
  });

  it('closes the books before that packet lands, and pays none after the last semester', () => {
    let s = advanceSemester(game(), quiet);
    expect(s.history[0].nominal).toBeCloseTo(10000, 6);
    while (s.round < TOTAL_ROUNDS) s = advanceSemester(s, quiet);
    expect(s.phase).toBe('finished');
    expect(netWorth(s)).toBeCloseTo(s.history.at(-1)!.nominal, 6);
    expect(advanceSemester(s, quiet)).toBe(s);
  });

  it('reports net worth in start-year purchasing power too', () => {
    expect(realNetWorth(game())).toBeCloseTo(10000, 6);
    expect(realNetWorth(game({ round: 2 }))).toBeLessThan(10000);
  });

  it('announces a product the first time it is offered', () => {
    const s = advanceSemester(game({ startYear: 2001, round: 0 }), quiet);   // Inditex lists in 2001 H2
    expect(s.report!.arrivals).toEqual(['e_itx']);
    expect(needsAttention(s)).toBe(true);
    expect(needsAttention(advanceSemester(s, quiet))).toBe(false);
  });
});

describe('a company that leaves the board', () => {
  it('pays its holders the final price in cash when it is bought out', () => {
    // Telefónica absorbed Terra in 2005 at a little over 3 EUR a share.
    const s = advanceSemester(holding('e_terra', 10000, 10000, { stocks: ['e_terra'], round: 9 }), quiet);
    expect(s.report!.deaths).toEqual([{ id: 'e_terra', paid: 6500 }]);
    expect(s.holdings.e_terra.value).toBe(0);
    expect(s.holdings.efectivo.value).toBeCloseTo(6500 + inflate(INCOME_PER_SEMESTER, s), 4);
    expect(profit(s, 'e_terra').gain).toBeCloseTo(-3500, 4);
    expect(availableAssets(s).map((a) => a.id)).not.toContain('e_terra');
  });

  it('pays nothing when it goes bust, and the loss offsets later gains', () => {
    const s = advanceSemester(holding('e_popular', 4000, 3000, { stocks: ['e_popular'], round: 32 }), quiet);
    expect(s.report!.deaths).toEqual([{ id: 'e_popular', paid: 0 }]);
    expect(s.deaths).toEqual(['e_popular']);
    expect(profit(s, 'e_popular').gain).toBeCloseTo(-3000, 6);
    expect(s.pendingGain).toBeCloseTo(-3000, 6);
  });
});

describe('life events', () => {
  it('has at least one expense a semester of income cannot absorb', () => {
    // Otherwise the forced-sale path is unreachable and the cushion lesson dies.
    expect(-Math.min(...LIFE_EVENTS.map((e) => e.amount))).toBeGreaterThan(INCOME_PER_SEMESTER);
  });

  it('force a sale only when cash and savings run out', () => {
    const invested = holding('oro', 20000);
    const hit = advanceSemester(invested, firesEvent('paro'));
    expect(hit.report!.forced).toBe(true);
    expect(hit.report!.eventAmount).toBeCloseTo(-6000, 6);
    expect(hit.flows.oro!.out).toBeCloseTo(6000, 6);

    const cushion = holding('oro', 20000);
    cushion.holdings.cuenta = { value: 7000, cost: 7000 };
    const safe = advanceSemester(cushion, firesEvent('paro'));
    expect(safe.report!.forced).toBe(false);
    expect(safe.flows.oro!.out).toBe(0);
  });

  it('break a deposit, at the cost of its interest, when nothing else is left', () => {
    const s = openDeposit(game(), 6, 10000);
    const next = advanceSemester(s, firesEvent('paro'));
    expect(next.lots).toHaveLength(0);
    expect(next.report!.forced).toBe(true);
    expect(next.history[0].nominal).toBeCloseTo(4000, 6);
  });

  it('take only what there is from someone who cannot pay', () => {
    const s = advanceSemester(game({}, 1000), firesEvent('paro'));
    expect(s.report!.eventAmount).toBeCloseTo(-1000, 6);
    expect(s.history[0].nominal).toBeCloseTo(0, 6);
  });

  it('happen roughly one semester in five', () => {
    let fired = 0;
    for (let i = 0; i < 1000; i++) if (advanceSemester(game(), Math.random).report!.event) fired++;
    expect(fired / 1000).toBeGreaterThan(LIFE_EVENT_CHANCE - 0.06);
    expect(fired / 1000).toBeLessThan(LIFE_EVENT_CHANCE + 0.06);
  });
});

describe('priceSeries', () => {
  it('starts at 100 when the product lists and follows the market data', () => {
    const p = priceSeries('e_itx', 2001, 4);
    expect(p.map((x) => x.round)).toEqual([1, 2, 3, 4]);
    expect(p[0].price).toBe(100);
    expect(p[1].price).toBeCloseTo(100 * (1 + semesterReturn('e_itx', 2001, 1)!), 6);
  });

  it('shows nothing from a semester that has not been played', () => {
    expect(priceSeries('oro', 2001, 0)).toEqual([]);
    expect(priceSeries('oro', 2001, 3).at(-1)!.round).toBe(3);
  });
});

describe('finalize', () => {
  it('settles the deferred tax on both sides', () => {
    const s = holding('mundial', 20000, 10000, { round: TOTAL_ROUNDS });
    s.ai = { value: 20000, cost: 10000 };
    const { player, ai } = finalize(s);
    expect(player).toBeLessThan(20000);
    expect(player).toBeCloseTo(ai, 6);
  });
});
