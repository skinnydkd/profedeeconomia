export const euros = (n: number): string => `${(Math.round(n) || 0).toLocaleString('es-ES', { useGrouping: 'always' })}\u00a0€`;
/** Signed, with a real minus sign: '+1.250 €' / '−340 €'. */
export const signedEuros = (n: number): string =>
  Math.round(n) === 0 ? '0 €' : `${n > 0 ? '+' : '−'}${euros(Math.abs(n))}`;
export const percent = (r: number): string => `${(r * 100).toFixed(1).replace('.', ',')} %`;
export const signedPercent = (r: number): string => `${r >= 0 ? '+' : '−'}${percent(Math.abs(r))}`;
/** Class for a figure that can be a gain or a loss; nothing at zero. */
export const tone = (n: number): string => (Math.round(n) === 0 ? '' : n > 0 ? 'pos' : 'neg');
