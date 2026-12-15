/** @jsxImportSource preact */
import { useState, useEffect } from 'preact/hooks';
import type { GameState } from '@/lib/games/stonks/types';
import {
  createInitialState, advanceSemester, needsAttention, roundRng, netWorth,
} from '@/lib/games/stonks/engine';
import { makeGameStorage } from '@/lib/games/storage';
import { StartScreen } from './StartScreen';
import { WindowIntro } from './WindowIntro';
import { BoardScreen } from './BoardScreen';
import { AssetCardModal } from './AssetCardModal';
import { FinalScreen } from './FinalScreen';
import { GameLocaleContext } from '../locale-context';
import { DEFAULT_LOCALE, type Locale } from '@/i18n/locale';
import './stonks.css';

// Root Preact island: start → intro → board (50 semesters) → finished → start.

const store = makeGameStorage<GameState>('stonks');

/** Long enough to read the headline before the next semester plays. */
const PLAY_INTERVAL_MS = 2500;

/** Saves written before the single board have no product ledger and cannot be migrated. */
const usable = (s: GameState | null): s is GameState => !!s?.flows && Array.isArray(s.lots);

/** Plays up to `n` semesters, stopping early if one of them needs a look. */
function advance(s: GameState, n: number): GameState {
  for (let i = 0; i < n && s.phase === 'board'; i++) {
    s = advanceSemester(s, roundRng(s));
    if (needsAttention(s)) break;
  }
  return s;
}

export default function StonksGame({ locale = DEFAULT_LOCALE }: { locale?: Locale }) {
  return (
    <GameLocaleContext.Provider value={locale}>
      <StonksGameInner />
    </GameLocaleContext.Provider>
  );
}

function StonksGameInner() {
  // Initialized unconditionally (never reading storage during server render)
  // to avoid an SSR/client hydration mismatch — mirrors QuizPlayer pattern.
  const [state, setState] = useState<GameState>(createInitialState);
  const [hasSave, setHasSave] = useState(false);
  const [card, setCard] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => setHasSave(usable(store.load())), []);

  useEffect(() => {
    if (state.phase === 'finished') {
      store.setBest(netWorth(state));
      store.clear();
      setHasSave(false);
    } else if (state.phase !== 'start') {
      store.save(state);
    }
  }, [state]);

  // A new screen starts at its top, not where the last one was scrolled to.
  useEffect(() => {
    if (state.phase !== 'start') window.scrollTo(0, 0);
  }, [state.phase]);

  useEffect(() => {
    if (!playing) return;
    if (state.phase !== 'board') {
      setPlaying(false);
      return;
    }
    const timer = setTimeout(() => {
      const next = advance(state, 1);
      setState(next);
      if (needsAttention(next)) setPlaying(false);
    }, PLAY_INTERVAL_MS);
    return () => clearTimeout(timer);
  }, [playing, state]);

  const start = (code: string) => {
    setHasSave(false);
    setState({ ...createInitialState(Math.random, code || null), phase: 'intro' });
  };

  const cont = () => {
    const saved = store.load();
    if (usable(saved)) setState(saved);
  };

  const openCard = (id: string) => {
    setPlaying(false);
    setCard(id);
  };

  return (
    <div class="sk">
      {state.phase === 'start' && (
        <StartScreen hasSave={hasSave} onStart={start} onContinue={cont} />
      )}
      {state.phase === 'intro' && (
        <WindowIntro
          startYear={state.startYear}
          classCode={state.classCode}
          onContinue={() => setState((s) => ({ ...s, phase: 'board' }))}
        />
      )}
      {state.phase === 'board' && (
        <BoardScreen
          state={state}
          playing={playing}
          onChange={setState}
          onAdvance={(n) => setState((s) => advance(s, n))}
          onTogglePlay={() => setPlaying((p) => !p)}
          onOpenCard={openCard}
        />
      )}
      {/* Back to the start screen, where a class can type its code again. */}
      {state.phase === 'finished' && (
        <FinalScreen state={state} onRestart={() => setState(createInitialState())} />
      )}

      {card && <AssetCardModal id={card} onClose={() => setCard(null)} />}
    </div>
  );
}
