import { describe, it, expect } from 'vitest';
import { COPY } from './FinalScreen';

describe('the final verdict', () => {
  it('names the benchmark the same way the scoreboard and the legend do', () => {
    for (const c of [COPY.es, COPY.ca]) {
      for (const verdict of [c.won, c.lost]) {
        expect(verdict(1996, 2020, '1.000 €')).toContain(c.ai);
        expect(verdict(1996, 2020, '1.000 €')).toMatch(/1996.*2020.*1\.000 €$/);
      }
      expect(c.legendAi).toBe(c.ai);
    }
  });
});
