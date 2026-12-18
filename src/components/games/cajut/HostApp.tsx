/** @jsxImportSource preact */
// src/components/games/cajut/HostApp.tsx
// Root Preact island for the host/projector view at /juegos/cajut/host/
// Wide layout intended for classroom projectors.
// SSR-safe: storage reads are deferred to useEffect only.

import { useEffect, useState } from 'preact/hooks';
import { createCajutClient, type CajutClient } from '../../../lib/games-multi/cajut/client';
import type { PublicState, PrivateState, ServerMsg } from '../../../lib/games-multi/cajut/types';
import { HostLanding } from './screens/HostLanding';
import { HostLobby } from './screens/HostLobby';
import { HostQuestion } from './screens/HostQuestion';
import { HostReveal } from './screens/HostReveal';
import { HostLeaderboardMini } from './screens/HostLeaderboardMini';
import { HostFinal } from './screens/HostFinal';
import './cajut.css';
import { GameLocaleContext, useGameLocale } from '../locale-context';
import { DEFAULT_LOCALE, type Locale } from '@/i18n/locale';
import { getOrCreateSecret } from '../../../lib/games-multi/secret';

interface Props {
  partykitHost: string;
  locale?: Locale;
}

type ServerError = Extract<ServerMsg, { type: 'error' }>['reason'];

interface HostSession {
  roomCode: string;
  /** Private token that proves this browser is the room's host. */
  secret: string;
}

// One secret per room code, in localStorage: reopening the host URL in a new tab
// (or after closing the browser) reclaims the same room instead of being demoted.
// Storage may be blocked by the browser: then the secret lasts for this page load.
function openRoom(roomCode: string): HostSession {
  return { roomCode, secret: getOrCreateSecret(`pde:cajut:hostSecret:${roomCode}`, 'local') };
}

/** A fresh room code in the address bar (also used when the server says the code is taken). */
function reserveNewRoom(): HostSession {
  const code = generateRoomCode();
  const url = new URL(window.location.href);
  url.searchParams.set('room', code);
  window.history.replaceState({}, '', url.toString());
  return openRoom(code);
}

function generateRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < 4; i++) s += alphabet[Math.floor(Math.random() * alphabet.length)];
  return s;
}

export default function HostApp({ partykitHost, locale = DEFAULT_LOCALE }: Props) {
  return (
    <GameLocaleContext.Provider value={locale}>
      <HostAppInner partykitHost={partykitHost} />
    </GameLocaleContext.Provider>
  );
}

function HostAppInner({ partykitHost }: { partykitHost: string }) {
  const locale = useGameLocale();
  const [session, setSession] = useState<HostSession | null>(null);
  const [client, setClient] = useState<CajutClient | null>(null);
  const [publicState, setPublicState] = useState<PublicState | null>(null);
  const [_privateState, setPrivateState] = useState<PrivateState | null>(null);
  // Bank the PartyKit server was deployed with, to compare with the manifest's.
  const [serverBankVersion, setServerBankVersion] = useState<string | null>(null);
  const [startError, setStartError] = useState<ServerError | null>(null);
  const [connIssue, setConnIssue] = useState(false);

  // SSR-safe: only read storage in useEffect
  useEffect(() => {
    const code = new URL(window.location.href).searchParams.get('room');
    setSession(code ? openRoom(code) : reserveNewRoom());
  }, []);

  // Create the client once we have the room and its host secret
  useEffect(() => {
    if (!session) return;
    const c = createCajutClient({
      host: partykitHost,
      roomCode: session.roomCode,
      secret: session.secret,
      asHost: true,
      onStatus: (s) => setConnIssue(s !== 'connected'),
    });
    c.on('public', (m) => setPublicState(m.state));
    c.on('private', (m) => setPrivateState(m.state));
    c.on('hello', (m) => setServerBankVersion(m.bankVersion));
    c.on('error', (m) => {
      // Another browser already hosts this code (or two random codes collided): use a new one.
      if (m.reason === 'room-taken') setSession(reserveNewRoom());
      else setStartError(m.reason);
    });
    setClient(c);
    return () => c.close();
  }, [session, partykitHost]);

  if (!session || !publicState) {
    return <HostLanding roomCode={session?.roomCode ?? null} connIssue={connIssue} />;
  }

  const phase = publicState.phase;

  if (phase === 'lobby') {
    return (
      <HostLobby
        publicState={publicState}
        serverBankVersion={serverBankVersion}
        startError={startError}
        onClearError={() => setStartError(null)}
        onStart={(asignaturaSlug, unidades, totalQuestions) => {
          setStartError(null);
          // The locale picks the question bank: Valencian under /ca/.
          client?.send({ type: 'startMatch', asignaturaSlug, unidades, totalQuestions, locale });
        }}
        onKick={(playerId) => client?.send({ type: 'kickPlayer', playerId })}
      />
    );
  }
  if (phase === 'question') {
    return (
      <HostQuestion
        publicState={publicState}
        onSkip={() => client?.send({ type: 'skipQuestion' })}
        onEnd={() => client?.send({ type: 'endMatch' })}
        onKick={(playerId) => client?.send({ type: 'kickPlayer', playerId })}
      />
    );
  }
  if (phase === 'reveal') {
    return <HostReveal publicState={publicState} />;
  }
  if (phase === 'leaderboard') {
    return <HostLeaderboardMini publicState={publicState} />;
  }
  return (
    <HostFinal
      publicState={publicState}
      onRestart={() => client?.send({ type: 'restart' })}
    />
  );
}
