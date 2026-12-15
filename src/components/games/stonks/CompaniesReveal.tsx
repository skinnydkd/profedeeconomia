/** @jsxImportSource preact */
import type { GameState } from '@/lib/games/stonks/types';
import { priceSeries, profit, TOTAL_ROUNDS } from '@/lib/games/stonks/engine';
import { assetMeta } from '@/lib/games/stonks/data/assets';
import { cardFor } from '@/lib/games/stonks/data/cards';
import { useGameLocale } from '../locale-context';
import { localizeAsset, localizeCard } from '@/i18n/games/stonks-ca';
import { CompanyChart } from './PriceCharts';
import { euros, signedEuros, tone } from './format';

// The payoff of playing blind: the five companies get their names back, with
// what happened to each and what the player made or lost on it.

export const COPY = {
  es: {
    title: 'Las empresas eran estas',
    lede:
      'Durante la partida solo has visto el sector, el país y el año de salida a bolsa: ' +
      'la misma información que tiene cualquiera antes de que la historia ocurra.',
    scale:
      'Los gráficos usan escala logarítmica: la misma altura es siempre el mismo porcentaje de subida o de bajada.',
    seen: (what: string) => `Tú veías: ${what}.`,
    yours: 'En tu partida:',
    result: (put: string, back: string) => `pusiste ${put} y has sacado o conservas ${back}`,
    never: 'no la compraste nunca.',
    hypo: (n: string) =>
      `1.000 € puestos el primer semestre en que se podía comprar, sin tocarlos y sin contar comisiones, habrían acabado en ${n}.`,
  },
  ca: {
    title: 'Les empreses eren estes',
    lede:
      'Durant la partida només has vist el sector, el país i l’any d’eixida a borsa: ' +
      'la mateixa informació que té qualsevol abans que la història passe.',
    scale:
      'Els gràfics usen escala logarítmica: la mateixa alçària és sempre el mateix percentatge de pujada o de baixada.',
    seen: (what: string) => `Tu veies: ${what}.`,
    yours: 'En la teua partida:',
    result: (put: string, back: string) => `hi vas posar ${put} i has tret o conserves ${back}`,
    never: 'no la vas comprar mai.',
    hypo: (n: string) =>
      `1.000 € posats el primer semestre en què es podia comprar, sense tocar-los i sense comptar comissions, haurien acabat en ${n}.`,
  },
};

export function CompaniesReveal({ state }: { state: GameState }) {
  const locale = useGameLocale();
  const c = COPY[locale];

  return (
    <section>
      <h2 class="serif">{c.title}</h2>
      <p>{c.lede} {c.scale}</p>
      {state.stocks.map((id) => {
        const meta = localizeAsset(assetMeta[id], locale);
        const name = assetMeta[id].realName!;
        const flow = state.flows[id];
        const { gain } = profit(state, id);
        const series = priceSeries(id, state.startYear, TOTAL_ROUNDS);
        return (
          <article class="kf-company" key={id}>
            <div>
              <h3 class="serif">{name}</h3>
              <p>{c.seen(`${meta.label} · ${meta.profile}`)}</p>
              <p>
                <strong>{c.yours}</strong>{' '}
                {flow ? (
                  <>
                    {c.result(euros(flow.in), euros(flow.in + gain))}{' '}
                    (<span class={`num ${tone(gain)}`}>{signedEuros(gain)}</span>).
                  </>
                ) : c.never}
              </p>
              {series.length > 1 && <p>{c.hypo(euros((1000 * series.at(-1)!.price) / series[0].price))}</p>}
            </div>
            <CompanyChart id={id} name={name} startYear={state.startYear} trades={state.trades} />
            <div class="kf-story">
              {localizeCard(cardFor(`${id}_reveal`), locale)?.body.map((p) => <p key={p}>{p}</p>)}
            </div>
          </article>
        );
      })}
    </section>
  );
}
