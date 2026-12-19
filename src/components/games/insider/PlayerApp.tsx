/** @jsxImportSource preact */
// PlayerApp.tsx — Root Preact island for the player/mobile view at /juegos/insider/
// Phone-width layout for students.

import { useState, useEffect, useRef } from 'preact/hooks';
import type { PublicState, PrivateState } from '@/lib/games-multi/insider/types';
import { createInsiderClient } from '@/lib/games-multi/insider/client';
import { PlayerJoin } from './screens/PlayerJoin';
import { PlayerLobby } from './screens/PlayerLobby';
import { PlayerWordOrSilence } from './screens/PlayerWordOrSilence';
import { PlayerVote } from './screens/PlayerVote';
import { PlayerReveal } from './screens/PlayerReveal';
import { PlayerGuess } from './screens/PlayerGuess';
import { PlayerFinal } from './screens/PlayerFinal';
import './insider.css';
import { GameLocaleContext, useGameLocale } from '../locale-context';
import { DEFAULT_LOCALE, type Locale } from '@/i18n/locale';
import { loadString, saveString } from '@/lib/storage';
import { getOrCreateSecret } from '../../../lib/games-multi/secret';
import type { InsiderErrorReason } from '@/lib/games-multi/insider/types';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

// Private token, never shown: the server derives the public player id from it.
// sessionStorage (tab-scoped) so each tab is its own player and a reload keeps the seat.
const SECRET_KEY = 'pde:multi:secret';

/** Errors that mean this student did not get in: the lobby behind them would be a lie. */
const JOIN_REFUSED = new Set<string>(['name-taken', 'room-full', 'game-in-progress', 'invalid-name']);

function getSearchParam(key: string): string | null {
  if (typeof window === 'undefined') return null;
  return new URLSearchParams(window.location.search).get(key);
}

function getStoredName(): string {
  return loadString('pde:multi:playerName') ?? '';
}

function storePlayerName(name: string) {
  saveString('pde:multi:playerName', name);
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
    sala: (code: string) => `Sala ${code}`,
    conectando: 'Conectando…',
    cerrar: 'Cerrar aviso',
    volver: 'Volver a entrar',
    errorGenerico: 'Ha ocurrido un error.',
    // One entry per code the server sends (INSIDER_ERROR_REASONS).
    errors: {
      'invalid-message': 'El servidor no ha entendido la acción.',
      'invalid-name': 'El nombre debe tener entre 1 y 20 caracteres.',
      'name-taken': 'Ya hay un jugador con ese alias. Elige otro.',
      'room-full': 'Esta sala ya tiene 40 jugadores.',
      'game-in-progress': 'La partida ya ha empezado. Espera a la siguiente.',
      'not-host': 'Solo el profesor puede hacer eso.',
      'game-already-started': 'La partida ya está en marcha.',
      'not-enough-players': 'Hacen falta al menos 4 jugadores.',
      'cannot-advance': 'No se puede avanzar en esta fase.',
      'not-voting-phase': 'Ahora no se puede votar.',
      'dead-cannot-vote': 'Los jugadores eliminados no pueden votar.',
      'already-voted': 'Ya has votado.',
      'invalid-target': 'No puedes votar a ese jugador.',
      'not-guess-phase': 'Ahora no se puede adivinar la palabra.',
      'no-pending-guess': 'No hay ningún intento pendiente.',
      'not-the-guesser': 'Solo el impostor eliminado puede adivinar.',
    } as Record<InsiderErrorReason, string>,
  },
  ca: {
    reconectando: 'Reconnectant…',
    sala: (code: string) => `Sala ${code}`,
    conectando: 'Connectant…',
    cerrar: "Tanca l'avís",
    volver: 'Torna a entrar',
    errorGenerico: "S'ha produït un error.",
    errors: {
      'invalid-message': "El servidor no ha entés l'acció.",
      'invalid-name': 'El nom ha de tindre entre 1 i 20 caràcters.',
      'name-taken': 'Ja hi ha un jugador amb eixe àlies. Tria un altre.',
      'room-full': 'Esta sala ja té 40 jugadors.',
      'game-in-progress': 'La partida ja ha començat. Espera la pròxima.',
      'not-host': 'Només el professor pot fer això.',
      'game-already-started': 'La partida ja està en marxa.',
      'not-enough-players': 'Calen almenys 4 jugadors.',
      'cannot-advance': 'No es pot avançar en esta fase.',
      'not-voting-phase': 'Ara no es pot votar.',
      'dead-cannot-vote': 'Els jugadors eliminats no poden votar.',
      'already-voted': 'Ja has votat.',
      'invalid-target': 'No pots votar per eixe jugador.',
      'not-guess-phase': 'Ara no es pot endevinar la paraula.',
      'no-pending-guess': 'No hi ha cap intent pendent.',
      'not-the-guesser': "Només l'impostor eliminat pot endevinar.",
    } as Record<InsiderErrorReason, string>,
  },
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function PlayerApp({ partykitHost, locale = DEFAULT_LOCALE }: Props) {
  return (
    <GameLocaleContext.Provider value={locale}>
      <PlayerAppInner partykitHost={partykitHost} />
    </GameLocaleContext.Provider>
  );
}

function PlayerAppInner({ partykitHost }: { partykitHost: string }) {
  const c = COPY[useGameLocale()];
  const [publicState, setPublicState] = useState<PublicState | null>(null);
  const [privateState, setPrivateState] = useState<PrivateState | null>(null);
  const [connected, setConnected] = useState(false);
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [playerName, setPlayerName] = useState<string>('');
  // A passing notice (already voted, not your turn...): dismissible, gone with the next state.
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  // The server refused this student (alias taken, room full, game running): no lobby for them.
  const [refusedMsg, setRefusedMsg] = useState<string | null>(null);
  const clientRef = useRef<ReturnType<typeof createInsiderClient> | null>(null);

  useEffect(() => {
    // Read room code and player name from URL/localStorage (client-only)
    const code = getSearchParam('room');
    const nameFromUrl = getSearchParam('name');
    const storedName = getStoredName();
    const name = nameFromUrl ?? storedName;

    setRoomCode(code);
    setPlayerName(name);

    if (!code || !name) {
      // No room code or no name — stay on join screen, don't connect
      return;
    }

    // Persist name for reconnects
    storePlayerName(name);

    const secret = getOrCreateSecret(SECRET_KEY, 'session');
    const host = partykitHost || import.meta.env.PUBLIC_PARTYKIT_HOST || '127.0.0.1:1999';

    const client = createInsiderClient({
      host,
      roomCode: code,
      secret,
      name,
      asHost: false,
    });
    clientRef.current = client;

    const unsubPublic = client.on('public', (msg) => {
      setPublicState(msg.state);
      setErrorMsg(null);
    });
    const unsubPrivate = client.on('private', (msg) => setPrivateState(msg.state));
    const unsubError = client.on('error', (msg) => {
      const text = c.errors[msg.reason] ?? c.errorGenerico;
      if (JOIN_REFUSED.has(msg.reason)) {
        setRefusedMsg(text);
        client.close(); // PartySocket would otherwise rejoin, and be refused, for ever
      } else {
        setErrorMsg(text);
      }
    });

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

  // Join handler: redirect to same page with query params
  const handleJoin = (name: string, code: string) => {
    storePlayerName(name);
    const url = new URL(window.location.href);
    url.searchParams.set('room', code.toUpperCase());
    url.searchParams.set('name', name);
    window.location.href = url.toString();
  };

  // Refused at the door: forget the alias so the join form comes back
  const handleBackToJoin = () => {
    storePlayerName('');
    const url = new URL(window.location.href);
    url.searchParams.delete('name');
    window.location.href = url.toString();
  };

  // Vote handler
  const handleVote = (targetId: string) => {
    clientRef.current?.send({ type: 'vote', targetId });
  };

  // Guess handler
  const handleGuess = (word: string) => {
    clientRef.current?.send({ type: 'guess', word });
  };

  // If no room code OR no name — show join screen
  if (!roomCode || !playerName) {
    return (
      <div class="ins">
        <div class="ins-player-wrap">
          <PlayerJoin onJoin={handleJoin} />
        </div>
      </div>
    );
  }

  if (refusedMsg) {
    return (
      <div class="ins">
        <div class="ins-player-wrap">
          <div class="ins-join">
            <p class="sub">{refusedMsg}</p>
            <button type="button" class="ins-btn" onClick={handleBackToJoin}>{c.volver}</button>
          </div>
        </div>
      </div>
    );
  }

  const phase = publicState?.phase ?? 'lobby';
  const myId = privateState?.myId ?? '';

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

      <div class="ins-player-wrap">
        <div class="ins-phone-card">
          {/* Top status bar */}
          <div class="ins-phone-top-bar">
            <div class="me">
              <span
                class={`av${privateState?.role === 'impostor' ? ' impostor' : ''}`}
              />
              {playerName}
            </div>
            <div>{c.sala(roomCode)}</div>
          </div>

          {/* Body: phase-driven content */}
          {!publicState ? (
            <div class="ins-connecting">{c.conectando}</div>
          ) : (
            <div class="ins-phone-body">
              {phase === 'lobby' && (
                <PlayerLobby
                  publicState={publicState}
                  roomCode={roomCode}
                  playerName={playerName}
                />
              )}
              {(phase === 'show_word' || phase === 'discussion') && (
                <PlayerWordOrSilence
                  publicState={publicState}
                  privateState={privateState}
                  playerName={playerName}
                />
              )}
              {phase === 'voting' && (
                <PlayerVote
                  publicState={publicState}
                  privateState={privateState}
                  myId={myId}
                  onVote={handleVote}
                />
              )}
              {phase === 'reveal' && (
                <PlayerReveal
                  publicState={publicState}
                  privateState={privateState}
                />
              )}
              {phase === 'guess' && (
                <PlayerGuess
                  publicState={publicState}
                  privateState={privateState}
                  onGuess={handleGuess}
                />
              )}
              {phase === 'finished' && (
                <PlayerFinal
                  publicState={publicState}
                  privateState={privateState}
                />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
