// src/lib/games/stonks/hold-class-references.test.ts
// Holding without selling, class games seeded by a code, the per-asset result
// of a semester, and the reference portfolios of the closing screen.
import { describe, it, expect } from 'vitest';
import {
  createInitialState, advanceSemester, finalize, previewCost, canHold, openingAllocation,
  normalizeCode, roundRng, inflate, netWorth, TOTAL_ROUNDS,
} from './engine';
import { INCOME_PER_SEMESTER, INITIAL_CASH } from './data';
import { commissionRate } from './money';
import { REFERENCES, runReference, maxDrawdown, CONTRIBUTED_REAL } from './references';
import type { GameState } from './types';

/** rng above LIFE_EVENT_CHANCE: no life event ever fires. */
const quiet = () => 0.99;

const game = (over: Partial<GameState> = {}): GameState => ({
  ...createInitialState(quiet),
  startYear: 2001,
  stocks: ['e_itx'],
  phase: 'allocate',
  ...over,
});

/** One confirmed semester with the given split. */
const confirm = (s: GameState, split: Record<string, number>): GameState =>
  advanceSemester({ ...s, allocation: { ...s.allocation, ...split } }, quiet);

describe('hold', () => {
  it('is not offered before a first split has been confirmed', () => {
    const s = game();
    expect(canHold(s)).toBe(false);
    expect(canHold(confirm(s, { mundial: 100 }))).toBe(true);
  });

  it('sells nothing and pays no tax, even with a large latent gain', () => {
    let s = confirm(game(), { mundial: 50, oro: 50 });
    s.holdings.mundial = { value: 50000, cost: 1000 }; // a winner that rebalancing would sell
    const before = { mundial: s.holdings.mundial.cost, oro: s.holdings.oro.cost };

    expect(previewCost(s, true).tax).toBe(0);
    // Confirming the same 50/50 instead would sell the winner and be taxed.
    expect(previewCost({ ...s, allocation: { ...s.allocation, mundial: 50, oro: 50 } }).tax).toBeGreaterThan(0);

    s = advanceSemester(s, quiet, true);
    expect(s.lastCosts?.tax).toBe(0);
    // Cost basis only grows: nothing left either position.
    expect(s.holdings.mundial.cost).toBeGreaterThan(before.mundial);
    expect(s.holdings.oro.cost).toBeGreaterThan(before.oro);
  });

  it('buys with the income by the last split and charges commission on that purchase only', () => {
    const s0 = confirm(game(), { mundial: 60, efectivo: 40 });
    const income = inflate(INCOME_PER_SEMESTER, s0);
    const rate = commissionRate(2001);
    const { commission, tax } = previewCost(s0, true);
    expect(commission).toBeCloseTo(income * 0.6 * rate, 6);
    expect(tax).toBe(0);

    const s1 = advanceSemester(s0, quiet, true);
    expect(s1.holdings.mundial.cost - s0.holdings.mundial.cost).toBeCloseTo((income - commission) * 0.6, 6);
    expect(s1.holdings.efectivo.value - s0.holdings.efectivo.value).toBeCloseTo((income - commission) * 0.4, 6);
    expect(s1.totalCosts - s0.totalCosts).toBeCloseTo(commission, 6);
  });

  it('keeps the split it buys by, so several holds in a row behave the same', () => {
    let s = confirm(game(), { mundial: 100 });
    s = advanceSemester(s, quiet, true);
    s = advanceSemester(s, quiet, true);
    expect(s.lastAllocation?.mundial).toBe(100);
  });

  it('leaves in cash the share of a company that no longer trades', () => {
    // Enron's last semester is 2001 H2 (round 1 of a 2001 window).
    let s = confirm(game({ stocks: ['e_enron'] }), { e_enron: 50, mundial: 50 });
    s = advanceSemester(s, quiet, true); // 2001 H2: Enron dies
    expect(s.deaths).toContain('e_enron');
    const cash = s.holdings.efectivo.value;
    const income = inflate(INCOME_PER_SEMESTER, s);
    s = advanceSemester(s, quiet, true);
    expect(s.holdings.e_enron.value).toBe(0);
    expect(s.holdings.efectivo.value - cash).toBeGreaterThan(income * 0.49);
  });

  it('pays out of the income the tax a forced sale left pending, and loses no money', () => {
    const s0 = { ...confirm(game(), { mundial: 100 }), pendingGain: 5000 };
    const income = inflate(INCOME_PER_SEMESTER, s0);
    const { commission, tax } = previewCost(s0, true);
    expect(tax).toBeGreaterThan(0);
    expect(commission).toBeCloseTo((income - tax) * commissionRate(2001), 6);

    const s1 = advanceSemester(s0, quiet, true);
    expect(s1.holdings.mundial.cost - s0.holdings.mundial.cost).toBeCloseTo(income - tax - commission, 6);
    expect(s1.holdings.efectivo.value).toBeCloseTo(s0.holdings.efectivo.value, 6);
    expect(s1.pendingGain).toBe(0);
  });

  it('is not offered when the pending tax is larger than the income', () => {
    const s = { ...confirm(game(), { mundial: 100 }), pendingGain: 1e6 };
    expect(canHold(s)).toBe(false);
    // Asking for a hold anyway plays an ordinary semester, which sells to pay.
    expect(advanceSemester(s, quiet, true).lastCosts!.tax).toBeGreaterThan(0);
  });

  it('holding 100 % world index ends level with «El Mercat»', () => {
    let s = game({ startYear: 1990, stocks: [] });
    s.holdings.efectivo = { value: 0, cost: 0 };
    s.holdings.mundial = { value: s.ai.value, cost: s.ai.cost };
    s = confirm(s, { mundial: 100 });
    while (s.round < TOTAL_ROUNDS) s = advanceSemester(s, quiet, true);
    const { player, ai } = finalize(s);
    expect(player / ai).toBeCloseTo(1, 6);
  });
});

describe('openingAllocation', () => {
  it('starts empty, then reopens on the last confirmed split', () => {
    expect(Object.values(openingAllocation(game())).every((v) => v === 0)).toBe(true);
    const s = confirm(game(), { mundial: 70, oro: 30 });
    expect(openingAllocation(s).mundial).toBe(70);
    expect(openingAllocation(s).oro).toBe(30);
  });

  it('drops the share of an asset that is gone, leaving the total short of 100', () => {
    let s = confirm(game({ stocks: ['e_enron'] }), { e_enron: 50, mundial: 50 });
    s = confirm(s, { e_enron: 50, mundial: 50 }); // Enron dies this semester
    const opening = openingAllocation(s);
    expect(opening.e_enron).toBe(0);
    expect(Object.values(opening).reduce((a, b) => a + b, 0)).toBe(50);
  });
});

describe('semester gains per asset', () => {
  it('records what was held and what it made, only for assets held', () => {
    const s = confirm(game(), { mundial: 50, oro: 50 });
    const g = s.lastGains!;
    expect(Object.keys(g).sort()).toEqual(['mundial', 'oro']);
    expect(g.mundial!.gain).toBeCloseTo(g.mundial!.held * s.lastReturns!.mundial!, 6);
    // The gains add up to the change in net worth beyond what was put in.
    const putIn = INITIAL_CASH + inflate(INCOME_PER_SEMESTER, game()) - s.lastCosts!.commission;
    expect(g.mundial!.gain + g.oro!.gain).toBeCloseTo(netWorth(s) - putIn, 4);
  });

  it('books the whole position as lost when the company dies', () => {
    let s = confirm(game({ stocks: ['e_enron'] }), { e_enron: 100 });
    s = advanceSemester(s, quiet, true);
    expect(s.lastGains!.e_enron!.gain).toBeCloseTo(-s.lastGains!.e_enron!.held, 6);
  });
});

describe('class games', () => {
  it('normalizes what a student types', () => {
    expect(normalizeCode(' aula 3-b! ')).toBe('AULA3-B');
    expect(normalizeCode('')).toBe('');
  });

  it('deals the same window and companies to everyone with the same code', () => {
    const a = createInitialState(Math.random, 'AULA3');
    const b = createInitialState(() => 0.5, 'AULA3');
    expect(a.classCode).toBe('AULA3');
    expect([a.startYear, a.stocks]).toEqual([b.startYear, b.stocks]);
  });

  it('spreads different codes over different windows', () => {
    const years = new Set(Array.from({ length: 200 }, (_, i) => createInitialState(quiet, `C${i}`).startYear));
    expect(years.size).toBeGreaterThan(20);
  });

  it('gives the same life events to two players, also after one of them reloads', () => {
    const events = (reload: boolean): (string | null)[] => {
      let s = createInitialState(quiet, 'AULA3');
      const out: (string | null)[] = [];
      for (let i = 0; i < TOTAL_ROUNDS; i++) {
        if (reload) s = JSON.parse(JSON.stringify(s)) as GameState;
        s = advanceSemester({ ...s, allocation: { ...s.allocation, efectivo: 100 } }, roundRng(s));
        out.push(s.lastEvent?.id ?? null);
      }
      return out;
    };
    const first = events(false);
    expect(events(true)).toEqual(first);
    expect(first.filter(Boolean).length).toBeGreaterThan(2);
  });

  it('leaves an ordinary game on Math.random', () => {
    expect(roundRng(game())).toBe(Math.random);
  });
});

describe('reference portfolios', () => {
  it('have shares that sum to 1', () => {
    for (const shares of Object.values(REFERENCES)) {
      expect(Object.values(shares).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
    }
  });

  it('reproduce «El Mercat» when all the money goes to the world index', () => {
    let s = createInitialState(quiet, 'AULA3');
    while (s.round < TOTAL_ROUNDS) {
      s = advanceSemester({ ...s, allocation: { ...s.allocation, efectivo: 100 } }, quiet);
    }
    const ref = runReference(s.startYear, { mundial: 1 });
    expect(ref.final).toBeCloseTo(finalize(s).ai, 4);
    expect(ref.series).toHaveLength(TOTAL_ROUNDS);
    expect(ref.series.at(-1)).toBeCloseTo(s.ai.value, 4);
  });

  it('produce finite money on every window, with real below nominal', () => {
    for (let year = 1971; year <= 2001; year++) {
      for (const shares of Object.values(REFERENCES)) {
        const r = runReference(year, shares);
        expect(Number.isFinite(r.final) && r.final > 0, `${year}`).toBe(true);
        expect(r.real, `${year}`).toBeLessThan(r.final);
      }
    }
  });

  it('measures the largest fall from a previous high', () => {
    expect(maxDrawdown([100, 120, 60, 90, 150, 135])).toBeCloseTo(0.5, 9);
    expect(maxDrawdown([1, 2, 3])).toBe(0);
    expect(maxDrawdown([])).toBe(0);
  });

  it('counts what was paid in, in start-year euros', () => {
    expect(CONTRIBUTED_REAL).toBe(155000);
  });
});
