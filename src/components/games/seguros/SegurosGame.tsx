/** @jsxImportSource preact */
import { useState, useEffect } from 'preact/hooks';
import type { GameState, GameConfig } from '@/lib/games/seguros/types';
import { createInitialState } from '@/lib/games/seguros/engine';
import { makeGameStorage } from '@/lib/games/storage';
import SetupScreen from './SetupScreen';
import CoverageScreen from './CoverageScreen';
import EventScreen from './EventScreen';
import DebriefScreen from './DebriefScreen';
import { GameLocaleContext } from '../locale-context';
import { DEFAULT_LOCALE, type Locale } from '@/i18n/locale';
import './seguros.css';

const store = makeGameStorage<GameState>('seguros');

// Saves from before the game had modes lack `config.mode` and a compatible
// coverage shape: they are ignored rather than migrated.
const loadSave = (): GameState | null => {
  const s = store.load();
  return s?.config?.mode ? s : null;
};

export default function SegurosGame({ locale = DEFAULT_LOCALE }: { locale?: Locale }) {
  return (
    <GameLocaleContext.Provider value={locale}>
      <SegurosGameInner />
    </GameLocaleContext.Provider>
  );
}

function SegurosGameInner() {
  const [state, setState] = useState<GameState | null>(null);
  const [hasSave, setHasSave] = useState(false);

  useEffect(() => { setHasSave(!!loadSave()); }, []);

  useEffect(() => {
    if (!state) return;
    if (state.phase === 'debrief') store.clear();
    else store.save(state);
  }, [state]);

  if (!state) {
    return (
      <SetupScreen
        hasSave={hasSave}
        onStart={(cfg: GameConfig) => setState(createInitialState(cfg))}
        onResume={() => { const s = loadSave(); if (s) setState(s); }}
      />
    );
  }
  if (state.phase === 'coverage') return <CoverageScreen state={state} setState={setState} />;
  if (state.phase === 'event' || state.phase === 'resolved') return <EventScreen state={state} setState={setState} />;
  return <DebriefScreen state={state} onRestart={() => { store.clear(); setHasSave(false); setState(null); }} />;
}
