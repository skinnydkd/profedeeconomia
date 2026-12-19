// src/components/games/cajut/PlayerApp.tsx
import { useEffect, useState } from 'preact/hooks';
import { createCajutClient, type CajutClient } from '../../../lib/games-multi/cajut/client';
import type { PublicState, PrivateState } from '../../../lib/games-multi/cajut/types';
import { PlayerJoin } from './screens/PlayerJoin';
import { PlayerName } from './screens/PlayerName';
import { PlayerWaiting } from './screens/PlayerWaiting';
import { PlayerAnswer } from './screens/PlayerAnswer';
import { PlayerWaitOthers } from './screens/PlayerWaitOthers';
import { PlayerRevealLocal } from './screens/PlayerRevealLocal';
import { PlayerLeaderboardMini } from './screens/PlayerLeaderboardMini';
import { PlayerFinal } from './screens/PlayerFinal';
import './cajut.css';
import { GameLocaleContext, useGameLocale } from '../locale-context';
import { DEFAULT_LOCALE, type Locale } from '@/i18n/locale';
import { loadString, removeKey, saveString } from '@/lib/storage';
import { getOrCreateSecret } from '../../../lib/games-multi/secret';

interface Props { partykitHost: string; locale?: Locale; }

// Private token (never shown): the server derives the public player id from it, and a
// reload of this tab keeps it, so the player gets their seat back. Storage may be
// blocked by the browser: then it lasts for this page load.
const SECRET_KEY = 'pde:cajut:secret';
const NICK_KEY = 'pde:cajut:nick';

export const COPY = {
  es: {
    backToJoin: 'Volver a entrar',
    connecting: 'Conectando…',
    connectionLost: 'No se puede conectar con el servidor del juego. Comprueba tu conexión o avisa al profe; reintentamos solos.',
    kicked: 'El profe te ha expulsado de la sala.',
    errorGeneric: 'Ha ocurrido un error.',
    errors: {
      'invalid-nick': 'El nick no es válido.',
      'nick-taken': 'Ya hay un alumno con ese nick.',
      'already-joined': 'Ya estás en la sala.',
      'too-many': 'Esta sala ya tiene 40 jugadores.',
      'match-started': 'La partida ya ha comenzado. Espera la próxima.',
      'room-not-found': 'Este código de sala no existe.',
      'invalid-message': 'El servidor no ha entendido la acción.',
    } as Record<string, string>,
  },
  ca: {
    backToJoin: 'Torna a entrar',
    connecting: 'Connectant…',
    connectionLost: "No es pot connectar amb el servidor del joc. Comprova la teua connexió o avisa el profe; ho reintentem soles.",
    kicked: "El profe t'ha expulsat de la sala.",
    errorGeneric: "S'ha produït un error.",
    errors: {
      'invalid-nick': 'El nick no és vàlid.',
      'nick-taken': 'Ja hi ha un alumne amb eixe nick.',
      'already-joined': 'Ja estàs a la sala.',
      'too-many': 'Esta sala ja té 40 jugadors.',
      'match-started': 'La partida ja ha començat. Espera la pròxima.',
      'room-not-found': 'Este codi de sala no existix.',
      'invalid-message': "El servidor no ha entés l'acció.",
    } as Record<string, string>,
  },
};

export default function PlayerApp({ partykitHost, locale = DEFAULT_LOCALE }: Props) {
  return (
    <GameLocaleContext.Provider value={locale}>
      <PlayerAppInner partykitHost={partykitHost} />
    </GameLocaleContext.Provider>
  );
}

function PlayerAppInner({ partykitHost }: { partykitHost: string }) {
  const [secret, setSecret] = useState<string | null>(null);
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [nick, setNick] = useState<string | null>(null);
  const [client, setClient] = useState<CajutClient | null>(null);
  const [publicState, setPublicState] = useState<PublicState | null>(null);
  const [privateState, setPrivateState] = useState<PrivateState | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorReason, setErrorReason] = useState<string | null>(null);
  const [connIssue, setConnIssue] = useState(false);
  const [kicked, setKicked] = useState(false);
  const copy = COPY[useGameLocale()];

  // SSR-safe: all storage/URL reads deferred to useEffect
  useEffect(() => {
    setSecret(getOrCreateSecret(SECRET_KEY, 'session'));
    const url = new URL(window.location.href);
    const code = url.searchParams.get('room');
    if (code) setRoomCode(code.toUpperCase());
    const savedNick = loadString(NICK_KEY);
    if (savedNick) setNick(savedNick);
  }, []);

  // Create client only when secret + roomCode + nick are all available
  useEffect(() => {
    if (!secret || !roomCode || !nick) return;
    const c = createCajutClient({
      host: partykitHost,
      roomCode,
      secret,
      nick,
      onStatus: (s) => setConnIssue(s !== 'connected'),
    });
    c.on('public', (m) => setPublicState(m.state));
    c.on('private', (m) => setPrivateState(m.state));
    c.on('error', (m) => {
      setErrorReason(m.reason);
      setErrorMsg(reasonToMessage(m.reason, copy));
    });
    // The client stops reconnecting by itself; rejoining with this id is refused.
    c.on('kicked', () => setKicked(true));
    setClient(c);
    return () => c.close();
  }, [secret, roomCode, nick, partykitHost, copy]);

  // --- Routing ---

  if (!roomCode) {
    return (
      <PlayerJoin
        onSubmit={(code) => {
          const url = new URL(window.location.href);
          url.searchParams.set('room', code.toUpperCase());
          window.history.replaceState({}, '', url.toString());
          setRoomCode(code.toUpperCase());
        }}
      />
    );
  }

  if (!nick) {
    return (
      <PlayerName
        onSubmit={(n) => {
          saveString(NICK_KEY, n);
          setNick(n);
        }}
      />
    );
  }

  if (kicked) {
    return (
      <div class="cajut-player" style={{ justifyContent: 'center', textAlign: 'center' }}>
        <p style={{ color: 'var(--color-terra)', fontSize: 16 }}>{copy.kicked}</p>
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div class="cajut-player" style={{ justifyContent: 'center', textAlign: 'center' }}>
        <p style={{ color: 'var(--color-terra)', fontSize: 16 }}>{errorMsg}</p>
        <button
          onClick={() => {
            setErrorMsg(null);
            if (errorReason === 'room-not-found') {
              // Wrong code: ask for the code again (the nick is fine).
              const url = new URL(window.location.href);
              url.searchParams.delete('room');
              window.history.replaceState({}, '', url.toString());
              setRoomCode(null);
            } else {
              setNick(null);
              removeKey(NICK_KEY);
            }
          }}
          style={{
            marginTop: 16,
            padding: '10px 20px',
            border: '1px solid var(--color-line)',
            borderRadius: 6,
            background: 'var(--color-paper)',
            fontSize: 14,
            cursor: 'pointer',
          }}
        >
          {copy.backToJoin}
        </button>
      </div>
    );
  }

  if (!publicState || !privateState) {
    return (
      <div class="cajut-player" style={{ justifyContent: 'center', textAlign: 'center' }}>
        <p class="subtle">{connIssue ? copy.connectionLost : copy.connecting}</p>
      </div>
    );
  }

  const phase = publicState.phase;
  const myAnswered =
    publicState.players.find((p) => p.id === privateState.myId)?.hasAnswered ?? false;

  if (phase === 'lobby') {
    return <PlayerWaiting publicState={publicState} privateState={privateState} />;
  }
  if (phase === 'question') {
    if (myAnswered) {
      return <PlayerWaitOthers publicState={publicState} />;
    }
    return (
      <PlayerAnswer
        publicState={publicState}
        onAnswer={(optionIndex) => {
          const q = publicState.currentQuestion!;
          client?.send({ type: 'submitAnswer', questionIndex: q.index, optionIndex });
        }}
      />
    );
  }
  if (phase === 'reveal') {
    return <PlayerRevealLocal publicState={publicState} privateState={privateState} />;
  }
  if (phase === 'leaderboard') {
    return <PlayerLeaderboardMini publicState={publicState} privateState={privateState} />;
  }
  // final
  return <PlayerFinal publicState={publicState} privateState={privateState} />;
}

function reasonToMessage(reason: string, copy: (typeof COPY)['es']): string {
  return copy.errors[reason] ?? copy.errorGeneric;
}
