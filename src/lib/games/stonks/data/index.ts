// src/lib/games/stonks/data/index.ts
export * from './assets';
export * from './market';
export * from './inflation';
export * from './life-events';
export * from './milestones';

/**
 * Both are expressed in euros of the WINDOW'S START YEAR; the engine inflates
 * them each semester. That way every window opens with the same 5.000 € on
 * screen and the same purchasing power, whichever 25 years you were dealt.
 */
export const INITIAL_CASH = 5000;
export const INCOME_PER_SEMESTER = 3000;

/**
 * Time deposits. The rate is the year's average deposit rate (market.ts) times
 * a term factor, fixed when the deposit is opened. The factors are a game
 * ASSUMPTION, not data: they only say that a longer commitment pays more.
 */
export const DEPOSIT_TERMS = [
  { semesters: 1, factor: 0.85 },
  { semesters: 2, factor: 1 },
  { semesters: 6, factor: 1.1 },
] as const;

/** What «El Mercat» buys: the world, not one country's stock market. */
export const INDEX_ASSET = 'mundial' as const;

export * from './news';
export * from './cards';
