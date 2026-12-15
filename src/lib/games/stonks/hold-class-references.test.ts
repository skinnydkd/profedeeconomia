// src/lib/games/stonks/hold-class-references.test.ts
// Class games seeded by a code, and the reference portfolios of the closing screen.
import { describe, it, expect } from 'vitest';
import { createInitialState, advanceSemester, finalize, normalizeCode, roundRng, TOTAL_ROUNDS } from './engine';
import { REFERENCES, runReference, maxDrawdown, CONTRIBUTED_REAL } from './references';
import type { GameState } from './types';

/** rng above LIFE_EVENT_CHANCE: no life event ever fires. */
const quiet = () => 0.99;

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
        s = advanceSemester(s, roundRng(s));
        out.push(s.report!.event?.id ?? null);
      }
      return out;
    };
    const first = events(false);
    expect(events(true)).toEqual(first);
    expect(first.filter(Boolean).length).toBeGreaterThan(2);
  });

  it('leaves an ordinary game on Math.random', () => {
    expect(roundRng(createInitialState(quiet))).toBe(Math.random);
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
      s = advanceSemester(s, quiet);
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
