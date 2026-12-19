import { describe, it, expect } from 'vitest';
import { INSIDER_ERROR_REASONS } from '../../../lib/games-multi/insider/types';
import { COPY as PlayerCopy } from './PlayerApp';
import { COPY as HostCopy } from './HostApp';

// Every code the server can send must read well in both languages: a missing
// entry used to show the raw English sentence to the students.
describe('Insider error codes have ES and CA copy', () => {
  for (const [name, copy] of [['PlayerApp', PlayerCopy], ['HostApp', HostCopy]] as const) {
    for (const lang of ['es', 'ca'] as const) {
      it(`${name} ${lang}`, () => {
        const errors = (copy[lang] as { errors: Record<string, string> }).errors;
        for (const reason of INSIDER_ERROR_REASONS) expect(errors[reason], reason).toBeTruthy();
      });
    }
  }
});
