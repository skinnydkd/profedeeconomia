/** @jsxImportSource preact */
import { useGameLocale } from '../locale-context';
import { WINDOW_YEARS } from '@/lib/games/stonks/engine';

// Shown once, right after the window is drawn. Frames the 25 years the player
// was dealt and states the rule that makes the game a game: no hindsight.

interface Props {
  startYear: number;
  classCode?: string | null;
  onContinue: () => void;
}

export const COPY = {
  es: {
    title: (from: number, to: number) => `Te han tocado los años ${from} a ${to}`,
    lede:
      'Empiezas con 8.000 € y cada seis meses cobras más. En el tablero tienes el banco, los mercados y empresas sin nombre. ' +
      'Compra, vende o no toques nada, y avanza cuando quieras. No sabes lo que viene: solo verás la noticia del momento.',
    note: 'Cada partida sortea 25 años distintos y cinco empresas distintas.',
    classNote: (code: string) =>
      `Partida de clase ${code}: todo el que use este código juega estos mismos años, con las mismas empresas y los mismos imprevistos.`,
    start: 'Empezar',
  },
  ca: {
    title: (from: number, to: number) => `T’han tocat els anys ${from} a ${to}`,
    lede:
      'Comences amb 8.000 € i cada sis mesos en cobres més. Al tauler tens el banc, els mercats i empreses sense nom. ' +
      'Compra, ven o no toques res, i avança quan vulgues. No saps què ve: només veuràs la notícia del moment.',
    note: 'Cada partida sorteja 25 anys distints i cinc empreses distintes.',
    classNote: (code: string) =>
      `Partida de classe ${code}: tots els que usen este codi juguen estos mateixos anys, amb les mateixes empreses i els mateixos imprevistos.`,
    start: 'Comença',
  },
};

export function WindowIntro({ startYear, classCode, onContinue }: Props) {
  const c = COPY[useGameLocale()];
  const endYear = startYear + WINDOW_YEARS - 1;

  return (
    <div class="sk-phone sk-start">
      <h1 class="sk-window serif">{c.title(startYear, endYear)}</h1>
      <p class="sk-intro">{c.lede}</p>
      <p class="sk-note">{classCode ? c.classNote(classCode) : c.note}</p>
      <button class="sk-cta" onClick={onContinue}>
        {c.start}
      </button>
    </div>
  );
}
