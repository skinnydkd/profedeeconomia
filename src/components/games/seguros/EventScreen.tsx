/** @jsxImportSource preact */
import type { Dispatch, StateUpdater } from 'preact/hooks';
import type { GameState } from '@/lib/games/seguros/types';
import { revealEvent, nextRound, settle, countsAsClaim, type Settlement } from '@/lib/games/seguros/engine';
import { RECARGO_POR_PARTE, MAX_PARTES_RECARGO } from '@/lib/games/seguros/data';
import { useGameLocale } from '../locale-context';
import { localizeEventLabel, localizeClause, localizeTeamName } from '@/i18n/games/seguros-ca';
import Scoreboard from './Scoreboard';

interface Props {
  state: GameState;
  setState: Dispatch<StateUpdater<GameState | null>>;
}

export const COPY = {
  es: {
    kicker: 'Imprevisto',
    ronda: 'Ronda',
    de: 'de',
    primasCobradas: 'Primas cobradas. El azar decide qué pasa esta ronda…',
    revelar: 'Revelar imprevisto',
    clasificacion: 'Clasificación',
    imprevisto: 'Imprevisto',
    sinNovedad: 'Sin novedad',
    dano: (n: number) => `Daño: ${n} € si no estabas cubierto`,
    danoCompleto: (n: number) => `Daño: ${n} €`,
    loQueDice: 'Lo que dice la póliza',
    cubierto: 'Cubierto: no paga',
    paga: (n: number) => `Paga ${n} €`,
    sinSeguro: (n: number) => `Sin seguro: paga ${n} €`,
    parcial: (n: number, aseg: number) => `Paga ${n} €; la aseguradora, ${aseg} €`,
    modalidad: (n: number) => `Su modalidad no lo cubre: paga ${n} €`,
    excluido: (n: number) => `Tiene póliza, pero acaba pagando ${n} €`,
    consorcio: (n: number) => `No paga: el Consorcio abona ${n} €`,
    notaRecargo: (pct: number, max: number) =>
      `A quien ha cobrado de la aseguradora le sube un ${pct} % la prima de este seguro desde la próxima ronda (tope: ${max} %).`,
    verResultados: 'Ver resultados finales →',
    siguienteRonda: 'Siguiente ronda →',
  },
  ca: {
    kicker: 'Imprevist',
    ronda: 'Ronda',
    de: 'de',
    primasCobradas: 'Primes cobrades. L\'atzar decidix què passa esta ronda…',
    revelar: 'Revela l\'imprevist',
    clasificacion: 'Classificació',
    imprevisto: 'Imprevist',
    sinNovedad: 'Sense novetat',
    dano: (n: number) => `Dany: ${n} € si no estaves cobert`,
    danoCompleto: (n: number) => `Dany: ${n} €`,
    loQueDice: 'El que diu la pòlissa',
    cubierto: 'Cobert: no paga',
    paga: (n: number) => `Paga ${n} €`,
    sinSeguro: (n: number) => `Sense segur: paga ${n} €`,
    parcial: (n: number, aseg: number) => `Paga ${n} €; l'asseguradora, ${aseg} €`,
    modalidad: (n: number) => `La seua modalitat no ho cobrix: paga ${n} €`,
    excluido: (n: number) => `Té pòlissa, però acaba pagant ${n} €`,
    consorcio: (n: number) => `No paga: el Consorcio abona ${n} €`,
    notaRecargo: (pct: number, max: number) =>
      `A qui ha cobrat de l'asseguradora li puja un ${pct} % la prima d'este segur des de la ronda següent (límit: ${max} %).`,
    verResultados: 'Veure els resultats finals →',
    siguienteRonda: 'Ronda següent →',
  },
};

const PCT = Math.round(RECARGO_POR_PARTE * 100);

function outcome(r: Settlement, completo: boolean, c: typeof COPY['es']): string {
  if (!completo) return r.paga === 0 ? c.cubierto : c.paga(r.paga);
  switch (r.motivo) {
    case 'cubierto': return c.cubierto;
    case 'parcial': return c.parcial(r.paga, r.aseguradora);
    case 'modalidad': return c.modalidad(r.paga);
    case 'excluido': return c.excluido(r.paga);
    case 'consorcio': return c.consorcio(r.consorcio);
    case 'sinSeguro': return c.sinSeguro(r.paga);
  }
}

export default function EventScreen({ state, setState }: Props) {
  const locale = useGameLocale();
  const c = COPY[locale];
  const ev = state.currentEvent;
  const { mode } = state.config;
  const completo = mode === 'completo';
  const clause = ev && completo ? localizeClause(ev, locale) : undefined;
  // Coverage does not change between the reveal and the next round, so the
  // settlement shown here is the one revealEvent() already charged.
  const results = ev?.cubre && ev.dano > 0
    ? state.teams.map((t) => ({ team: t, r: settle(t.coverage[ev.cubre!], ev, mode) }))
    : [];

  return (
    <div class="sg">
      <span class="sg__kicker">{c.kicker}</span>
      <h1>{c.ronda} {state.round} <span class="sg__round">{c.de} {state.config.rounds}</span></h1>

      {state.phase === 'event' && (
        <>
          <p>{c.primasCobradas}</p>
          <button class="sg-btn" onClick={() => setState((prev) => (prev ? revealEvent(prev) : prev))}>{c.revelar}</button>
          <h2>{c.clasificacion}</h2>
          <Scoreboard state={state} />
        </>
      )}

      {state.phase === 'resolved' && ev && (
        <>
          <div class="sg-event">
            <span class="sg__kicker">{ev.cubre ? c.imprevisto : c.sinNovedad}</span>
            <h2>{localizeEventLabel(ev, locale)}</h2>
            {ev.dano > 0 && <p class="dano">{completo ? c.danoCompleto(ev.dano) : c.dano(ev.dano)}</p>}
            {clause && <p class="sg-clause"><strong>{c.loQueDice}.</strong> {clause}</p>}
          </div>

          {results.length > 0 && (
            <ul class="sg-score">
              {results.map(({ team, r }) => (
                <li key={team.id}>
                  <span class="name">{localizeTeamName(team.name, locale)}</span>
                  <span class={r.paga === 0 ? 'sg-outcome--safe' : 'sg-outcome--hit'}>{outcome(r, completo, c)}</span>
                  <span class="cash">{team.cash} €</span>
                </li>
              ))}
            </ul>
          )}
          {completo && results.some(({ r }) => countsAsClaim(ev!.cubre!, r)) && (
            <p class="sg-note">{c.notaRecargo(PCT, PCT * MAX_PARTES_RECARGO)}</p>
          )}

          <h2>{c.clasificacion}</h2>
          <Scoreboard state={state} />

          <button class="sg-btn" onClick={() => setState((prev) => (prev ? nextRound(prev) : prev))}>
            {state.round >= state.config.rounds ? c.verResultados : c.siguienteRonda}
          </button>
        </>
      )}
    </div>
  );
}
