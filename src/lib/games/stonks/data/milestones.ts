import type { Half, StockId } from '../types';

/**
 * Two dates per company for the closing price charts. The mark sits on the
 * price at the END of that semester, so the early-2000 peak is 1999 H2.
 * Every claim is either in the company's reveal card or visible in market.ts.
 */
export interface Milestone { year: number; half: Half; text: string; }

export const MILESTONES: Record<StockId, Milestone[]> = {
  e_apple: [{ year: 1997, half: 1, text: '1997: a punto de desaparecer' }, { year: 2007, half: 0, text: '2007: llega el iPhone' }],
  e_msft: [{ year: 1999, half: 1, text: '2000: estalla la burbuja' }, { year: 2014, half: 0, text: '2014: apuesta por la nube' }],
  e_amzn: [{ year: 1998, half: 1, text: '1998: se multiplica por diez' }, { year: 2001, half: 1, text: '2001: ha perdido más del 80 %' }],
  e_nvda: [{ year: 2002, half: 1, text: '2002: cae un 90 % en un año' }, { year: 2016, half: 0, text: '2016: los chips de la IA' }],
  e_itx: [{ year: 2001, half: 1, text: '2001: sale a bolsa' }, { year: 2020, half: 0, text: '2020: la pandemia cierra tiendas' }],
  e_nokia: [{ year: 1999, half: 1, text: '2000: el máximo' }, { year: 2007, half: 0, text: '2007: llega el iPhone' }],
  e_terra: [{ year: 1999, half: 1, text: '2000: estalla la burbuja' }, { year: 2005, half: 1, text: '2005: la absorbe Telefónica' }],
  e_enron: [{ year: 2000, half: 1, text: '2000: el máximo' }, { year: 2001, half: 1, text: '2001: la quiebra' }],
  e_popular: [{ year: 2007, half: 1, text: '2007: estalla la crisis' }, { year: 2017, half: 0, text: '2017: vendido por un euro' }],
};
