/** @jsxImportSource preact */
import type { GameState } from '@/lib/games/stonks/types';
import { finalize, WINDOW_YEARS, TOTAL_ROUNDS } from '@/lib/games/stonks/engine';
import { buildLessons } from '@/lib/games/stonks/lessons';
import { cpiIndex, toReal } from '@/lib/games/stonks/money';
import {
  REFERENCES, runReference, maxDrawdown, CONTRIBUTED_REAL, type ReferenceId,
} from '@/lib/games/stonks/references';
import { EvolucionChart } from './EvolucionChart';
import { useGameLocale } from '../locale-context';

// Final card: what the 25 years came to after tax, in euros and in purchasing
// power, against a benchmark that made no decisions at all.

export const COPY = {
  es: {
    eyebrow: (from: number, to: number) => `${from} — ${to} · ${WINDOW_YEARS} años`,
    verdictPre: 'Has',
    won: 'ganado a',
    lost: 'perdido contra',
    verdictPost: '«El Mercado»',
    patrimonio: 'Tu patrimonio',
    ai: '«El Mercado»',
    settle: 'Cifras después de liquidar y pagar los impuestos sobre las plusvalías.',
    legendYou: 'Tú, en euros',
    legendReal: 'Tú, en poder adquisitivo',
    legendAi: '«El Mercado»',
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
      `Entre el capital inicial y los ingresos habéis puesto ${total} € en euros de ${y}. ` +
      'Quien acaba por debajo de esa cifra en la tercera columna ha perdido poder de compra, aunque tenga más euros.',
    caidaNote:
      'Mayor caída: lo máximo que llegó a bajar el patrimonio desde un máximo anterior, con los ingresos ya sumados.',
    dataNote:
      'Rendimientos anuales históricos redondeados y no auditados; el reparto por semestres ' +
      'sigue el método documentado en el código.',
    restart: 'Jugar otra vez',
  },
  ca: {
    eyebrow: (from: number, to: number) => `${from} — ${to} · ${WINDOW_YEARS} anys`,
    verdictPre: 'Has',
    won: 'guanyat',
    lost: 'perdut contra',
    verdictPost: '«El Mercat»',
    patrimonio: 'El teu patrimoni',
    ai: '«El Mercat»',
    settle: 'Xifres després de liquidar i pagar els impostos sobre les plusvàlues.',
    legendYou: 'Tu, en euros',
    legendReal: 'Tu, en poder adquisitiu',
    legendAi: '«El Mercat»',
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
      `Entre el capital inicial i els ingressos heu posat ${total} € en euros de ${y}. ` +
      'Qui acaba per davall d’eixa xifra en la tercera columna ha perdut poder de compra, encara que tinga més euros.',
    caidaNote:
      'Major caiguda: el màxim que va arribar a baixar el patrimoni des d’un màxim anterior, amb els ingressos ja sumats.',
    dataNote:
      'Rendiments anuals històrics arredonits i no auditats; el repartiment per semestres ' +
      'segueix el mètode documentat al codi.',
    restart: 'Torna a jugar',
  },
};

interface Props {
  state: GameState;
  onRestart: () => void;
}

const euros = (n: number) => Math.round(n).toLocaleString('es-ES');

export function FinalScreen({ state, onRestart }: Props) {
  const locale = useGameLocale();
  const c = COPY[locale];
  const { player, ai } = finalize(state);
  const won = player >= ai;
  const from = state.history[0]?.year ?? state.startYear;
  const to = state.history.at(-1)?.year ?? state.startYear + WINDOW_YEARS - 1;

  const deflate = (n: number) => toReal(n, cpiIndex(state.startYear, TOTAL_ROUNDS));
  const pct = (n: number) => (Math.round(n * 100) ? `−${Math.round(n * 100)} %` : '0 %');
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
      <div class="kf-eyebrow">
        {c.eyebrow(from, to)}
        {state.classCode && ` · ${c.classCode(state.classCode)}`}
      </div>

      <div class="kf-verdict serif">
        {c.verdictPre} <span class="ac">{won ? c.won : c.lost}</span> {c.verdictPost}
      </div>

      <div class="kf-scores">
        <div class="kf-score you">
          <div class="l">{c.patrimonio}</div>
          <div class="v">{euros(player)} €</div>
        </div>
        <div class="kf-score ai">
          <div class="l">{c.ai}</div>
          <div class="v">{euros(ai)} €</div>
        </div>
      </div>
      <p class="kf-settle">{c.settle}</p>

      <div class="kf-chart">
        <EvolucionChart history={state.history} />
        <div class="kf-legend">
          <span>
            <i style={{ background: '#C44E2C' }} />
            {c.legendYou}
          </span>
          <span>
            <i class="dashed" style={{ background: '#C44E2C' }} />
            {c.legendReal}
          </span>
          <span>
            <i style={{ background: '#8A7868' }} />
            {c.legendAi}
          </span>
        </div>
      </div>

      <div class="kf-lessons">
        <h3 class="serif">{c.lessonsTitle}</h3>
        <ul>
          {buildLessons(state, locale).map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
        <p class="kf-note">{c.dataNote}</p>
      </div>

      <div class="kf-whatif">
        <h3 class="serif">{c.whatIf}</h3>
        <p>{c.whatIfIntro}</p>
        <div class="kf-scroll">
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
                  <td>{euros(row.final)} €</td>
                  <td>{euros(row.real)} €</td>
                  <td>{pct(row.fall)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p class="kf-note">{c.contributed(euros(CONTRIBUTED_REAL), state.startYear)}</p>
        <p class="kf-note">{c.caidaNote}</p>
      </div>

      <p class="kf-datanote">{c.dataNote}</p>

      <div class="kf-cta">
        <button class="kf-cta-primary" onClick={onRestart}>
          {c.restart}
        </button>
      </div>
    </div>
  );
}
