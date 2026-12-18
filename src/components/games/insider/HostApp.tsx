/** @jsxImportSource preact */
// HostApp.tsx — Root Preact island for the host/projector view at /juegos/insider/host/
// Wide layout intended for classroom projectors.

import { useState, useEffect, useRef } from 'preact/hooks';
import type { PublicState, PrivateState } from '@/lib/games-multi/insider/types';
import { createInsiderClient } from '@/lib/games-multi/insider/client';
import { HostLobby } from './screens/HostLobby';
import { HostGame } from './screens/HostGame';
import { HostFinal } from './screens/HostFinal';
import './insider.css';
import { GameLocaleContext, useGameLocale } from '../locale-context';
import { DEFAULT_LOCALE, type Locale } from '@/i18n/locale';
import { getOrCreateSecret } from '../../../lib/games-multi/secret';
import type { InsiderErrorReason } from '@/lib/games-multi/insider/types';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 4; i++) {
    const idx = Math.floor(Math.random() * CODE_ALPHABET.length);
    code += CODE_ALPHABET[idx];
  }
  return code;
}

// Private token, never shown: the server derives the public id from it.
// sessionStorage (tab-scoped) so host and student tabs of one browser never share it.
const SECRET_KEY = 'pde:multi:secret';

function getRoomCodeFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  return new URLSearchParams(window.location.search).get('room');
}

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface Props {
  partykitHost: string;
  locale?: Locale;
}

export const COPY = {
  es: {
    reconectando: 'Reconectando…',
    eyebrow: 'Juegos · Multijugador',
    titulo: 'Insider',
    sala: 'Sala',
    conectando: 'Conectando a la sala…',
    cerrar: 'Cerrar aviso',
    errorGenerico: 'Ha ocurrido un error.',
    // One entry per code the server sends (INSIDER_ERROR_REASONS).
    errors: {
      'invalid-message': 'El servidor no ha entendido la acción.',
      'invalid-name': 'El nombre debe tener entre 1 y 20 caracteres.',
      'name-taken': 'Ya hay un jugador con ese alias.',
      'room-full': 'Esta sala ya tiene 40 jugadores.',
      'game-in-progress': 'La partida ya ha empezado.',
      'not-host': 'Solo el profesor puede hacer eso.',
      'game-already-started': 'La partida ya está en marcha.',
      'not-enough-players': 'Hacen falta al menos 4 jugadores para empezar.',
      'cannot-advance': 'No se puede avanzar en esta fase.',
      'not-voting-phase': 'Ahora no se puede votar.',
      'dead-cannot-vote': 'Los jugadores eliminados no pueden votar.',
      'already-voted': 'Ya ha votado.',
      'invalid-target': 'No se puede votar a ese jugador.',
      'not-guess-phase': 'Ahora no se puede adivinar la palabra.',
      'no-pending-guess': 'No hay ningún intento pendiente.',
      'not-the-guesser': 'Solo el impostor eliminado puede adivinar.',
    } as Record<InsiderErrorReason, string>,
  },
  ca: {
    reconectando: 'Reconnectant…',
    eyebrow: 'Jocs · Multijugador',
    titulo: 'Insider',
    sala: 'Sala',
    conectando: 'Connectant a la sala…',
    cerrar: "Tanca l'avís",
    errorGenerico: "S'ha produït un error.",
    errors: {
      'invalid-message': "El servidor no ha entés l'acció.",
      'invalid-name': 'El nom ha de tindre entre 1 i 20 caràcters.',
      'name-taken': 'Ja hi ha un jugador amb eixe àlies.',
      'room-full': 'Esta sala ja té 40 jugadors.',
      'game-in-progress': 'La partida ja ha començat.',
      'not-host': 'Només el professor pot fer això.',
      'game-already-started': 'La partida ja està en marxa.',
      'not-enough-players': 'Calen almenys 4 jugadors per a començar.',
      'cannot-advance': 'No es pot avançar en esta fase.',
      'not-voting-phase': 'Ara no es pot votar.',
      'dead-cannot-vote': 'Els jugadors eliminats no poden votar.',
      'already-voted': 'Ja ha votat.',
      'invalid-target': 'No es pot votar per eixe jugador.',
      'not-guess-phase': 'Ara no es pot endevinar la paraula.',
      'no-pending-guess': 'No hi ha cap intent pendent.',
      'not-the-guesser': "Només l'impostor eliminat pot endevinar.",
    } as Record<InsiderErrorReason, string>,
  },
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function HostApp({ partykitHost, locale = DEFAULT_LOCALE }: Props) {
  return (
    <GameLocaleContext.Provider value={locale}>
      <HostAppInner partykitHost={partykitHost} />
    </GameLocaleContext.Provider>
  );
}

function HostAppInner({ partykitHost }: { partykitHost: string }) {
  const c = COPY[useGameLocale()];
  const [publicState, setPublicState] = useState<PublicState | null>(null);
  const [privateState, setPrivateState] = useState<PrivateState | null>(null);
  const [connected, setConnected] = useState(false);
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const clientRef = useRef<ReturnType<typeof createInsiderClient> | null>(null);

  useEffect(() => {
    // Determine room code: URL param or generate fresh, then update URL
    let code = getRoomCodeFromUrl();
    if (!code) {
      code = generateRoomCode();
      const url = new URL(window.location.href);
      url.searchParams.set('room', code);
      history.replaceState(null, '', url.toString());
    }
    setRoomCode(code);

    const secret = getOrCreateSecret(SECRET_KEY, 'session');

    const host = partykitHost || import.meta.env.PUBLIC_PARTYKIT_HOST || '127.0.0.1:1999';

    const client = createInsiderClient({
      host,
      roomCode: code,
      secret,
      name: 'Profesor',
      asHost: true,
    });
    clientRef.current = client;

    // Subscribe to state updates
    // A notice (not enough players...) is gone with the next state or when dismissed.
    const unsubPublic = client.on('public', (msg) => {
      setPublicState(msg.state);
      setErrorMsg(null);
    });
    const unsubPrivate = client.on('private', (msg) => setPrivateState(msg.state));
    const unsubError = client.on('error', (msg) => setErrorMsg(c.errors[msg.reason] ?? c.errorGenerico));

    // Connection state tracking via the underlying PartySocket
    const socket = client.socket;
    const handleOpen = () => setConnected(true);
    const handleClose = () => setConnected(false);
    socket.addEventListener('open', handleOpen);
    socket.addEventListener('close', handleClose);

    return () => {
      unsubPublic();
      unsubPrivate();
      unsubError();
      socket.removeEventListener('open', handleOpen);
      socket.removeEventListener('close', handleClose);
      client.close();
    };
  }, []);

  // Handlers passed to sub-screens
  const handleStartGame = (totalRounds: number, impostorCountOverride?: number) => {
    clientRef.current?.send({ type: 'startGame', totalRounds, impostorCountOverride });
  };

  const handleAdvancePhase = () => {
    clientRef.current?.send({ type: 'advancePhase' });
  };

  const handleRestart = () => {
    clientRef.current?.send({ type: 'restart' });
  };

  // Render
  const phase = publicState?.phase ?? 'lobby';

  return (
    <div class="ins">
      {/* Reconnecting badge */}
      {!connected && publicState !== null && (
        <div class="ins-reconnecting">{c.reconectando}</div>
      )}

      {/* Error notice */}
      {errorMsg && (
        <div class="ins-reconnecting" style="background:var(--color-terra-soft);border-color:var(--color-terra);">
          {errorMsg}
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            aria-label={c.cerrar}
            style="margin-left:12px;background:none;border:0;color:inherit;font-size:20px;line-height:1;cursor:pointer;"
          >
            ×
          </button>
        </div>
      )}

      <div class="ins-host-wrap">
        <div class="ins-host">
          {/* Top bar: always visible */}
          <div class="ins-host-top">
            <div class="left">
              <div class="eyebrow">{c.eyebrow}</div>
              <div class="title serif">{c.titulo}</div>
            </div>
            <div class="code">
              <div class="l">{c.sala}</div>
              <div class="v mono">{roomCode ?? '----'}</div>
            </div>
          </div>

          {/* Body: phase-driven screens */}
          {!publicState ? (
            <div class="ins-connecting">{c.conectando}</div>
          ) : phase === 'lobby' ? (
            <HostLobby
              publicState={publicState}
              roomCode={roomCode ?? ''}
              onStart={handleStartGame}
            />
          ) : phase === 'finished' ? (
            <HostFinal
              publicState={publicState}
              onRestart={handleRestart}
            />
          ) : (
            <HostGame
              publicState={publicState}
              privateState={privateState}
              onAdvancePhase={handleAdvancePhase}
            />
          )}
        </div>
      </div>
    </div>
  );
}
