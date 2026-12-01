/** @jsxImportSource preact */
import { useState } from 'preact/hooks';
import type { GameConfig, Mode } from '@/lib/games/seguros/types';
import { DEFAULT_CONFIG, INCOME_BY_MODE } from '@/lib/games/seguros/data';
import { useGameLocale } from '../locale-context';

interface Props {
  hasSave: boolean;
  onStart: (config: GameConfig) => void;
  onResume: () => void;
}

const MODES: Mode[] = ['completo', 'rapido'];

export const COPY = {
  es: {
    kicker: 'Juego de clase · proyector',
    title: 'Asegurados',
    intro:
      'Cada equipo decide qué seguros paga cada ronda. Cuando llega un imprevisto, la póliza decide quién paga: la aseguradora, el equipo o los dos. Gana quien acabe con más dinero… si la suerte acompaña.',
    resume: 'Reanudar partida guardada',
    modo: 'Tipo de partida',
    modos: {
      completo: {
        title: 'Contrato completo',
        desc: 'Cada seguro tiene dos modalidades, con franquicias, límites y exclusiones. El de coche es obligatorio y cada siniestro pagado encarece la prima.',
      },
      rapido: {
        title: 'Partida rápida',
        desc: 'Quien tiene el seguro no paga nada; quien no, paga el daño entero. Para una primera toma de contacto.',
      },
    },
    numTeams: 'Número de equipos (2–8)',
    rounds: 'Rondas',
    startingCash: 'Saldo inicial (€)',
    income: 'Ingreso por ronda (€)',
    start: 'Empezar partida',
  },
  ca: {
    kicker: 'Joc de classe · projector',
    title: 'Assegurats',
    intro:
      'Cada equip decidix quins segurs paga cada ronda. Quan arriba un imprevist, la pòlissa decidix qui paga: l\'asseguradora, l\'equip o tots dos. Guanya qui acabe amb més diners… si la sort acompanya.',
    resume: 'Reprén la partida guardada',
    modo: 'Tipus de partida',
    modos: {
      completo: {
        title: 'Contracte complet',
        desc: 'Cada segur té dos modalitats, amb franquícies, límits i exclusions. El de cotxe és obligatori i cada sinistre pagat encarix la prima.',
      },
      rapido: {
        title: 'Partida ràpida',
        desc: 'Qui té el segur no paga res; qui no, paga el dany sencer. Per a una primera presa de contacte.',
      },
    },
    numTeams: 'Nombre d\'equips (2–8)',
    rounds: 'Rondes',
    startingCash: 'Saldo inicial (€)',
    income: 'Ingrés per ronda (€)',
    start: 'Comença la partida',
  },
};

export default function SetupScreen({ hasSave, onStart, onResume }: Props) {
  const c = COPY[useGameLocale()];
  const [mode, setMode] = useState<Mode>(DEFAULT_CONFIG.mode);
  const [numTeams, setNumTeams] = useState(DEFAULT_CONFIG.numTeams);
  const [rounds, setRounds] = useState(DEFAULT_CONFIG.rounds);
  const [startingCash, setStartingCash] = useState(DEFAULT_CONFIG.startingCash);
  const [income, setIncome] = useState(DEFAULT_CONFIG.income);

  const num = (v: number, fallback: number) => (Number.isFinite(v) ? v : fallback);

  // Each mode is balanced for its own income, so switching mode resets it.
  const pickMode = (m: Mode) => { setMode(m); setIncome(INCOME_BY_MODE[m]); };

  const start = () => {
    const n = Math.max(2, Math.min(8, num(numTeams, DEFAULT_CONFIG.numTeams)));
    onStart({
      ...DEFAULT_CONFIG,
      mode,
      numTeams: n,
      teamNames: DEFAULT_CONFIG.teamNames.slice(0, n),
      rounds: Math.max(1, num(rounds, DEFAULT_CONFIG.rounds)),
      startingCash: Math.max(0, num(startingCash, DEFAULT_CONFIG.startingCash)),
      income: Math.max(0, num(income, INCOME_BY_MODE[mode])),
    });
  };

  return (
    <div class="sg">
      <span class="sg__kicker">{c.kicker}</span>
      <h1>{c.title}</h1>
      <p>{c.intro}</p>

      {hasSave && (
        <p><button class="sg-btn sg-btn--ghost" onClick={onResume}>{c.resume}</button></p>
      )}

      <fieldset class="sg-modes">
        <legend>{c.modo}</legend>
        {MODES.map((m) => (
          <label class="sg-mode" key={m}>
            <input type="radio" name="sg-mode" checked={mode === m} onChange={() => pickMode(m)} />
            <span>
              <strong>{c.modos[m].title}</strong>
              <span class="sg-mode__desc">{c.modos[m].desc}</span>
            </span>
          </label>
        ))}
      </fieldset>

      <div class="sg-field">
        <label>{c.numTeams}</label>
        <input type="number" min={2} max={8} value={numTeams}
          onInput={(e) => setNumTeams(parseInt((e.target as HTMLInputElement).value || '4', 10))} />
      </div>
      <div class="sg-field">
        <label>{c.rounds}</label>
        <input type="number" min={1} value={rounds}
          onInput={(e) => setRounds(parseInt((e.target as HTMLInputElement).value || '10', 10))} />
      </div>
      <div class="sg-field">
        <label>{c.startingCash}</label>
        <input type="number" min={0} value={startingCash}
          onInput={(e) => setStartingCash(parseInt((e.target as HTMLInputElement).value || '1000', 10))} />
      </div>
      <div class="sg-field">
        <label>{c.income}</label>
        <input type="number" min={0} value={income}
          onInput={(e) => setIncome(parseInt((e.target as HTMLInputElement).value || String(INCOME_BY_MODE[mode]), 10))} />
      </div>

      <button class="sg-btn" onClick={start}>{c.start}</button>
    </div>
  );
}
