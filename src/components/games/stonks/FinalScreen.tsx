/** @jsxImportSource preact */
import type { AssetId, GameState } from '@/lib/games/stonks/types';
import { finalize, profit, WINDOW_YEARS, TOTAL_ROUNDS } from '@/lib/games/stonks/engine';
import { buildLessons } from '@/lib/games/stonks/lessons';
import { cpiIndex, toReal } from '@/lib/games/stonks/money';
import {
  REFERENCES, runReference, maxDrawdown, CONTRIBUTED_REAL, type ReferenceId,
} from '@/lib/games/stonks/references';
import { assetMeta } from '@/lib/games/stonks/data/assets';
import { localizeAsset } from '@/i18n/games/stonks-ca';
import { CompaniesReveal } from './CompaniesReveal';
import { EvolucionChart } from './EvolucionChart';
import { euros, signedEuros, tone } from './format';
import { useGameLocale } from '../locale-context';

// Final card: what the 25 years came to after tax, in euros and in purchasing
// power, against a benchmark that made no decisions at all.

export const COPY = {
  es: {
    won: (from: number, to: number, gap: string) =>
      `Has jugado de ${from} a ${to} y has ganado a «El Mercado» por ${gap}`,
    lost: (from: number, to: number, gap: string) =>
      `Has jugado de ${from} a ${to} y «El Mercado» te ha ganado por ${gap}`,
    patrimonio: 'Tu patrimonio',
    ai: '«El Mercado»',
    settle: 'Cifras después de liquidar y pagar los impuestos sobre las plusvalías.',
    legendYou: 'Tú, en euros',
    legendReal: 'Tú, en poder adquisitivo',
    legendAi: '«El Mercado»',
    productsTitle: 'Qué ha hecho cada producto',
    productsIntro: (best: string, gain: string, worst: string | null, loss: string) =>
      `Lo que más te ha dado: ${best} (${gain}).` + (worst ? ` Lo que peor ha salido: ${worst} (${loss}).` : ''),
    noProducts: 'No has invertido en nada: todo ha estado en efectivo los 25 años.',
    colProduct: 'Producto',
    colIn: 'Has puesto',
    colOut: 'Has sacado',
    colValue: 'Valor final',
    colGain: 'Ganancia',
    productsNote:
      'La ganancia es lo que has sacado más el valor final, menos lo que has puesto. Ya descuenta las comisiones, no los impuestos.',
    sumTitle: 'De dónde sale tu dinero',
    sum: {
      received: 'Capital inicial e ingresos',
      events: 'Imprevistos',
      products: 'Ganancia de los productos',
      tax: 'Impuestos',
      total: 'Tu patrimonio',
    },
    lessonsTitle: 'Lo que ha pasado en tu partida',
    classCode: (code: string) => `Partida de clase ${code}`,
    whatIf: '¿Y si no hubieras tocado nada?',
    whatIfIntro:
      'Los mismos 25 años con carteras que compran con cada ingreso y no venden nunca. ' +
      'No han tenido imprevistos, así que salen con algo de ventaja.',
    colCartera: 'Cartera',
    colFinal: 'Final',
    colReal: (y: number) => `En euros de ${y}`,
    colCaida: 'Mayor caída',
    you: 'Tú',
    refs: {
      mundial: '«El Mercado» (bolsa mundial)',
      depositos: 'Todo en depósitos',
      mixta: '60 % bolsa mundial, 40 % deuda',
      bolsa_es: 'Todo en bolsa española',
    },
    contributed: (total: string, y: number) =>
      `Entre el capital inicial y los ingresos habéis puesto ${total} en euros de ${y}. ` +
      'Quien acaba por debajo de esa cifra en la tercera columna ha perdido poder de compra, aunque tenga más euros.',
    caidaNote:
      'Mayor caída: lo máximo que llegó a bajar el patrimonio desde un máximo anterior, con los ingresos ya sumados.',
    dataNote:
      'Rendimientos anuales históricos redondeados y no auditados. El interés de la cuenta de ahorro sale del ' +
      'Banco de España para 1974-1993 y 2015-2025, y es una estimación en el resto. Lo que paga de más o de ' +
      'menos cada plazo de los depósitos es una hipótesis del juego.',
    restart: 'Jugar otra vez',
  },
  ca: {
    won: (from: number, to: number, gap: string) =>
      `Has jugat de ${from} a ${to} i has guanyat «El Mercat» per ${gap}`,
    lost: (from: number, to: number, gap: string) =>
      `Has jugat de ${from} a ${to} i «El Mercat» t’ha guanyat per ${gap}`,
    patrimonio: 'El teu patrimoni',
    ai: '«El Mercat»',
    settle: 'Xifres després de liquidar i pagar els impostos sobre les plusvàlues.',
    legendYou: 'Tu, en euros',
    legendReal: 'Tu, en poder adquisitiu',
    legendAi: '«El Mercat»',
    productsTitle: 'Què ha fet cada producte',
    productsIntro: (best: string, gain: string, worst: string | null, loss: string) =>
      `El que més t’ha donat: ${best} (${gain}).` + (worst ? ` El que pitjor ha eixit: ${worst} (${loss}).` : ''),
    noProducts: 'No has invertit en res: tot ha estat en efectiu els 25 anys.',
    colProduct: 'Producte',
    colIn: 'Hi has posat',
    colOut: 'N’has tret',
    colValue: 'Valor final',
    colGain: 'Guany',
    productsNote:
      'El guany és el que n’has tret més el valor final, menys el que hi has posat. Ja descompta les comissions, no els impostos.',
    sumTitle: 'D’on ixen els teus diners',
    sum: {
      received: 'Capital inicial i ingressos',
      events: 'Imprevistos',
      products: 'Guany dels productes',
      tax: 'Impostos',
      total: 'El teu patrimoni',
    },
    lessonsTitle: 'El que ha passat en la teua partida',
    classCode: (code: string) => `Partida de classe ${code}`,
    whatIf: 'I si no hagueres tocat res?',
    whatIfIntro:
      'Els mateixos 25 anys amb carteres que compren amb cada ingrés i no venen mai. ' +
      'No han tingut imprevistos, així que ixen amb un poc d’avantatge.',
    colCartera: 'Cartera',
    colFinal: 'Final',
    colReal: (y: number) => `En euros de ${y}`,
    colCaida: 'Major caiguda',
    you: 'Tu',
    refs: {
      mundial: '«El Mercat» (borsa mundial)',
      depositos: 'Tot en depòsits',
      mixta: '60 % borsa mundial, 40 % deute',
      bolsa_es: 'Tot en borsa espanyola',
    },
    contributed: (total: string, y: number) =>
      `Entre el capital inicial i els ingressos heu posat ${total} en euros de ${y}. ` +
      'Qui acaba per davall d’eixa xifra en la tercera columna ha perdut poder de compra, encara que tinga més euros.',
    caidaNote:
      'Major caiguda: el màxim que va arribar a baixar el patrimoni des d’un màxim anterior, amb els ingressos ja sumats.',
    dataNote:
      'Rendiments anuals històrics arredonits i no auditats. L’interés del compte d’estalvi ix del ' +
      'Banc d’Espanya per a 1974-1993 i 2015-2025, i és una estimació en la resta. El que paga de més o de ' +
      'menys cada termini dels depòsits és una hipòtesi del joc.',
    restart: 'Torna a jugar',
  },
};

interface Props {
  state: GameState;
  onRestart: () => void;
}

export function FinalScreen({ state, onRestart }: Props) {
  const locale = useGameLocale();
  const c = COPY[locale];
  const { player, ai, tax } = finalize(state);
  const from = state.startYear;
  const to = from + WINDOW_YEARS - 1;

  const products = (Object.keys(state.flows) as AssetId[])
    .map((id) => {
      const { label } = localizeAsset(assetMeta[id], locale);
      const { realName } = assetMeta[id];
      return {
        id,
        label: realName ? `${realName} (${label})` : label,
        flow: state.flows[id]!,
        value: state.holdings[id].value,
        gain: profit(state, id).gain,
      };
    })
    .sort((a, b) => b.gain - a.gain);
  const widest = Math.max(...products.map((p) => Math.abs(p.gain)), 1);
  const best = products[0];
  const worst = products.length > 1 ? products.at(-1)! : null;
  const sum = [
    { label: c.sum.received, value: state.received },
    { label: c.sum.events, value: state.eventsNet },
    { label: c.sum.products, value: products.reduce((total, p) => total + p.gain, 0) },
    { label: c.sum.tax, value: -(state.totalTax + tax) },
  ];

  const deflate = (n: number) => toReal(n, cpiIndex(state.startYear, TOTAL_ROUNDS));
  const fallOf = (n: number) => (Math.round(n * 100) ? `−${Math.round(n * 100)} %` : '0 %');
  const refIds = Object.keys(REFERENCES) as ReferenceId[];
  const table = [
    { key: 'you', label: c.you, final: player, real: deflate(player), fall: maxDrawdown(state.history.map((h) => h.nominal)) },
    { key: 'mundial', label: c.refs.mundial, final: ai, real: deflate(ai), fall: maxDrawdown(state.history.map((h) => h.ai)) },
    ...refIds.map((id) => {
      const r = runReference(state.startYear, REFERENCES[id]);
      return { key: id, label: c.refs[id], final: r.final, real: r.real, fall: maxDrawdown(r.series) };
    }),
  ].sort((a, b) => b.final - a.final);

  return (
    <div class="kf-card">
      <header>
        <h1 class="serif">{(player >= ai ? c.won : c.lost)(from, to, euros(Math.abs(player - ai)))}</h1>
        {state.classCode && <p>{c.classCode(state.classCode)}</p>}
        <dl class="kf-scores">
          <div><dt>{c.patrimonio}</dt><dd>{euros(player)}</dd></div>
          <div><dt>{c.ai}</dt><dd>{euros(ai)}</dd></div>
        </dl>
        <p class="kf-note">{c.settle}</p>
      </header>

      <div>
        <EvolucionChart history={state.history} />
        <div class="kf-legend">
          <span><i style={{ background: '#C44E2C' }} />{c.legendYou}</span>
          <span><i class="dashed" />{c.legendReal}</span>
          <span><i style={{ background: '#8A7868' }} />{c.legendAi}</span>
        </div>
      </div>

      <section>
        <h2 class="serif">{c.productsTitle}</h2>
        {best ? (
          <>
            <p>{c.productsIntro(best.label, signedEuros(best.gain), worst?.label ?? null, signedEuros(worst?.gain ?? 0))}</p>
            <div class="kf-scroll" tabIndex={0} role="region" aria-label={c.productsTitle}>
              <table>
                <thead>
                  <tr>
                    <th scope="col">{c.colProduct}</th>
                    <td aria-hidden="true" />
                    <th scope="col">{c.colIn}</th>
                    <th scope="col">{c.colOut}</th>
                    <th scope="col">{c.colValue}</th>
                    <th scope="col">{c.colGain}</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p) => (
                    <tr key={p.id}>
                      <th scope="row">{p.label}</th>
                      <td aria-hidden="true">
                        <div class="kf-bar">
                          <i class={p.gain < 0 ? 'neg' : 'pos'} style={{ width: `${(Math.abs(p.gain) / widest) * 100}%` }} />
                        </div>
                      </td>
                      <td>{euros(p.flow.in)}</td>
                      <td>{euros(p.flow.out)}</td>
                      <td>{euros(p.value)}</td>
                      <td class={tone(p.gain)}>{signedEuros(p.gain)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p class="kf-note">{c.productsNote}</p>
          </>
        ) : <p>{c.noProducts}</p>}
      </section>

      <section>
        <h2 class="serif">{c.sumTitle}</h2>
        <dl class="kf-sum">
          {sum.map((r, i) => (
            <div key={r.label}><dt>{r.label}</dt><dd>{i === 0 ? euros(r.value) : signedEuros(r.value)}</dd></div>
          ))}
          <div class="total"><dt>{c.sum.total}</dt><dd>{euros(player)}</dd></div>
        </dl>
      </section>

      <CompaniesReveal state={state} />

      <section>
        <h2 class="serif">{c.lessonsTitle}</h2>
        <ul class="kf-lessons">
          {buildLessons(state, locale).map((l) => <li key={l}>{l}</li>)}
        </ul>
      </section>

      <section>
        <h2 class="serif">{c.whatIf}</h2>
        <p>{c.whatIfIntro}</p>
        <div class="kf-scroll" tabIndex={0} role="region" aria-label={c.whatIf}>
          <table>
            <thead>
              <tr>
                <th scope="col">{c.colCartera}</th>
                <th scope="col">{c.colFinal}</th>
                <th scope="col">{c.colReal(state.startYear)}</th>
                <th scope="col">{c.colCaida}</th>
              </tr>
            </thead>
            <tbody>
              {table.map((row) => (
                <tr key={row.key} class={row.key === 'you' ? 'you' : undefined}>
                  <th scope="row">{row.label}</th>
                  <td>{euros(row.final)}</td>
                  <td>{euros(row.real)}</td>
                  <td>{fallOf(row.fall)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p class="kf-note">{c.contributed(euros(CONTRIBUTED_REAL), state.startYear)}</p>
        <p class="kf-note">{c.caidaNote}</p>
      </section>

      <p class="kf-note">{c.dataNote}</p>
      <button class="sk-cta" onClick={onRestart}>{c.restart}</button>
    </div>
  );
}
