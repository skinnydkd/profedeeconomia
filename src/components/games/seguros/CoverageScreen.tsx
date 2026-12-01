/** @jsxImportSource preact */
import type { Dispatch, StateUpdater } from 'preact/hooks';
import type { GameState, InsuranceKey } from '@/lib/games/seguros/types';
import { setCoverage, lockCoverage, premiumFor, premiumsFor } from '@/lib/games/seguros/engine';
import { RECARGO_POR_PARTE, MAX_PARTES_RECARGO } from '@/lib/games/seguros/data';
import { useGameLocale } from '../locale-context';
import { localizeInsurances, localizeTeamName } from '@/i18n/games/seguros-ca';
import Scoreboard from './Scoreboard';

interface Props {
  state: GameState;
  setState: Dispatch<StateUpdater<GameState | null>>;
}

export const COPY = {
  es: {
    kicker: 'Cobertura',
    ronda: 'Ronda',
    de: 'de',
    cobraPre: 'Cada equipo cobra',
    cobraPost:
      'esta ronda. Marca qué seguros contrata cada equipo (se mantiene lo de la ronda anterior). Al confirmar se cobran las primas.',
    cobraPostCompleto:
      'esta ronda. Cada clic en una casilla cambia la modalidad: sin seguro, básica, completa (el de coche no se puede quitar). Se mantiene lo de la ronda anterior y al confirmar se cobran las primas.',
    equipo: 'Equipo',
    primaTotal: 'Prima total',
    coverAria: (team: string, ins: string, covered: boolean) =>
      `${team} · ${ins}${covered ? ' (cubierto)' : ''}`,
    tierAria: (team: string, ins: string, tier: string) => `${team} · ${ins}: ${tier}. Cambiar modalidad`,
    sinSeguro: 'sin seguro',
    obligatorio: 'obligatorio',
    recargo: (pct: number) => `+${pct} % por siniestros`,
    condiciones: 'Condiciones de las pólizas',
    porRonda: 'por ronda',
    notaRecargo: (pct: number, max: number) =>
      `Cada siniestro que paga la aseguradora sube un ${pct} % la prima de ese seguro para ese equipo, hasta un ${max} %. Darse de baja no borra el historial. El de salud no sube por usarlo.`,
    clasificacion: 'Clasificación',
    confirmar: 'Confirmar cobertura y cobrar primas →',
  },
  ca: {
    kicker: 'Cobertura',
    ronda: 'Ronda',
    de: 'de',
    cobraPre: 'Cada equip cobra',
    cobraPost:
      'esta ronda. Marca quins segurs contracta cada equip (es manté el de la ronda anterior). En confirmar es cobren les primes.',
    cobraPostCompleto:
      'esta ronda. Cada clic en una casella canvia la modalitat: sense segur, bàsica, completa (el de cotxe no es pot llevar). Es manté el de la ronda anterior i en confirmar es cobren les primes.',
    equipo: 'Equip',
    primaTotal: 'Prima total',
    coverAria: (team: string, ins: string, covered: boolean) =>
      `${team} · ${ins}${covered ? ' (cobert)' : ''}`,
    tierAria: (team: string, ins: string, tier: string) => `${team} · ${ins}: ${tier}. Canvia la modalitat`,
    sinSeguro: 'sense segur',
    obligatorio: 'obligatori',
    recargo: (pct: number) => `+${pct} % per sinistres`,
    condiciones: 'Condicions de les pòlisses',
    porRonda: 'per ronda',
    notaRecargo: (pct: number, max: number) =>
      `Cada sinistre que paga l'asseguradora puja un ${pct} % la prima d'eixe segur per a eixe equip, fins a un ${max} %. Donar-se de baixa no esborra l'historial. El de salut no puja per fer-lo servir.`,
    clasificacion: 'Classificació',
    confirmar: 'Confirma la cobertura i cobra les primes →',
  },
};

const PCT = Math.round(RECARGO_POR_PARTE * 100);

export default function CoverageScreen({ state, setState }: Props) {
  const locale = useGameLocale();
  const c = COPY[locale];
  const insurances = localizeInsurances(locale);
  const { mode } = state.config;
  const completo = mode === 'completo';

  // Functional updater: derive from the latest state, not the closed-over
  // `state`. Otherwise several quick toggles between renders clobber each other
  // (each handler would start from the same stale snapshot).
  const toggle = (teamId: number, key: InsuranceKey) =>
    setState((prev) => (prev ? setCoverage(prev, teamId, key) : prev));

  return (
    <div class="sg">
      <span class="sg__kicker">{c.kicker}</span>
      <h1>{c.ronda} {state.round} <span class="sg__round">{c.de} {state.config.rounds}</span></h1>
      <p>{c.cobraPre} <strong>{state.config.income} €</strong> {completo ? c.cobraPostCompleto : c.cobraPost}</p>

      <div class="sg-scroll">
        <table class="sg-grid">
          <thead>
            <tr>
              <th>{c.equipo}</th>
              {insurances.map((ins) => (
                <th key={ins.key}>
                  {ins.label}
                  <span class="prima">
                    {completo ? `${ins.niveles[0].prima} / ${ins.niveles[1].prima} €` : `${ins.prima} €`}
                  </span>
                  {completo && ins.obligatorio && <span class="sg-must">{c.obligatorio}</span>}
                </th>
              ))}
              <th>{c.primaTotal}</th>
            </tr>
          </thead>
          <tbody>
            {state.teams.map((t) => {
              const team = localizeTeamName(t.name, locale);
              return (
                <tr key={t.id}>
                  <td>{team}<span class="prima">{t.cash} €</span></td>
                  {insurances.map((ins) => {
                    const level = t.coverage[ins.key];
                    const partes = Math.min(t.claims[ins.key], MAX_PARTES_RECARGO);
                    return (
                      <td key={ins.key}>
                        {completo ? (
                          <>
                            <button
                              class="sg-cell sg-cell--tier"
                              data-level={level}
                              aria-label={c.tierAria(team, ins.label, level ? ins.niveles[level - 1].label : c.sinSeguro)}
                              onClick={() => toggle(t.id, ins.key)}
                            >{level ? ins.niveles[level - 1].label : '—'}</button>
                            {level > 0 && (
                              <span class="prima">
                                {premiumFor(t, ins.key, mode)} €{partes > 0 && ` · ${c.recargo(PCT * partes)}`}
                              </span>
                            )}
                          </>
                        ) : (
                          <button
                            class="sg-cell"
                            aria-pressed={level ? 'true' : 'false'}
                            aria-label={c.coverAria(team, ins.label, level > 0)}
                            onClick={() => toggle(t.id, ins.key)}
                          >{level ? '✓' : ''}</button>
                        )}
                      </td>
                    );
                  })}
                  <td class="prima">{premiumsFor(t, mode)} €</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {completo && (
        <details class="sg-terms" open>
          <summary>{c.condiciones}</summary>
          <dl>
            {insurances.map((ins) => (
              <div key={ins.key}>
                <dt>{ins.label}{ins.obligatorio && <span class="sg-must">{c.obligatorio}</span>}</dt>
                {ins.niveles.map((tier) => (
                  <dd key={tier.label}>
                    <strong>{tier.label}</strong> · {tier.prima} € {c.porRonda}. {tier.desc}
                  </dd>
                ))}
              </div>
            ))}
          </dl>
          <p>{c.notaRecargo(PCT, PCT * MAX_PARTES_RECARGO)}</p>
        </details>
      )}

      <h2 style="margin-top:1.4rem">{c.clasificacion}</h2>
      <Scoreboard state={state} />

      <p style="margin-top:1.2rem">
        <button class="sg-btn" onClick={() => setState((prev) => (prev ? lockCoverage(prev) : prev))}>
          {c.confirmar}
        </button>
      </p>
    </div>
  );
}
