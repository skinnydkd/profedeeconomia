/** @jsxImportSource preact */
import type { GameState } from '@/lib/games/stonks/types';
import { assetMeta } from '@/lib/games/stonks/data/assets';
import { useGameLocale } from '../locale-context';
import { localizeAsset, localizeLifeEvent } from '@/i18n/games/stonks-ca';
import { euros, signedEuros } from './format';

// What happened while the last semester was played. Only what actually
// happened is said: a quiet semester shows nothing.

export const COPY = {
  es: {
    forced:
      'No te llegaba con el efectivo y la cuenta de ahorro, y has tenido que vender otras cosas o cancelar un depósito para pagarlo. ' +
      'Sin colchón, se vende cuando toca, no cuando conviene.',
    matured: (n: string) => `Ha vencido un depósito: ${n} vuelven a tu dinero disponible.`,
    absorbed: (label: string) => `${label}: otra compañía ha absorbido la empresa, que deja de cotizar.`,
    paid: (n: string) => ` Por tus acciones te han pagado ${n}.`,
    bust: (label: string) => `${label}: la empresa ha desaparecido y sus acciones valen 0 €.`,
    tax: (n: string) => `Has pagado ${n} de impuestos por lo que ganaste al vender o al vencer un depósito.`,
    arrival: (labels: string) => `Nuevo en el tablero: ${labels}.`,
  },
  ca: {
    forced:
      'No t’arribava amb l’efectiu i el compte d’estalvi, i has hagut de vendre altres coses o cancel·lar un depòsit per a pagar-ho. ' +
      'Sense coixí, es ven quan toca, no quan convé.',
    matured: (n: string) => `Ha vençut un depòsit: ${n} tornen als teus diners disponibles.`,
    absorbed: (label: string) => `${label}: una altra companyia ha absorbit l’empresa, que deixa de cotitzar.`,
    paid: (n: string) => ` Per les teues accions t’han pagat ${n}.`,
    bust: (label: string) => `${label}: l’empresa ha desaparegut i les seues accions valen 0 €.`,
    tax: (n: string) => `Has pagat ${n} d’impostos pel que vas guanyar en vendre o en vèncer un depòsit.`,
    arrival: (labels: string) => `Nou al tauler: ${labels}.`,
  },
};

export function SemesterNotices({ state }: { state: GameState }) {
  const locale = useGameLocale();
  const c = COPY[locale];
  const r = state.report;
  const label = (id: keyof typeof assetMeta) => localizeAsset(assetMeta[id], locale).label;

  const lines: { text: string; alert?: boolean }[] = [];
  if (r) {
    for (const d of r.deaths) {
      const absorbed = (assetMeta[d.id].finalReturn ?? -1) > -1;
      lines.push({
        alert: true,
        text: absorbed ? c.absorbed(label(d.id)) + (d.paid > 0 ? c.paid(euros(d.paid)) : '') : c.bust(label(d.id)),
      });
    }
    if (r.event) lines.push({ text: `${localizeLifeEvent(r.event, locale)} ${signedEuros(r.eventAmount)}` });
    if (r.forced) lines.push({ alert: true, text: c.forced });
    if (r.matured > 0) lines.push({ text: c.matured(euros(r.matured)) });
    if (r.tax >= 1) lines.push({ text: c.tax(euros(r.tax)) });
    if (r.arrivals.length) lines.push({ text: c.arrival(r.arrivals.map(label).join(', ')) });
  }

  // The region is always in the page: a live region added together with its
  // text is not announced by every screen reader.
  return (
    <div role="status">
      {lines.length > 0 && (
        <ul class="sk-notices">
          {lines.map((l) => <li key={l.text} class={l.alert ? 'alert' : undefined}>{l.text}</li>)}
        </ul>
      )}
    </div>
  );
}
