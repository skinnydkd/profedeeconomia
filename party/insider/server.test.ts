import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type * as Party from 'partykit/server';
import InsiderServer from './server';
import type { GameState } from './state';
import { MAX_PLAYERS, SCORE_IMPOSTOR_GUESS_CORRECT, TIMER_GUESS_S } from './constants';
import type { ClientMsg, ServerMsg } from '../../src/lib/games-multi/insider/types';
import { publicIdFor } from '../../src/lib/games-multi/public-id';

// ---- Minimal fake of the PartyKit room and connections the server uses ----
class FakeConn {
  sent: ServerMsg[] = [];
  state: unknown = null;
  constructor(readonly id: string, private readonly room: FakeRoom) {}
  send(raw: string) { this.sent.push(JSON.parse(raw) as ServerMsg); }
  setState(s: unknown) { this.state = s; return s; }
  close() { this.room.conns.delete(this.id); }
  errors() { return this.sent.filter((m): m is Extract<ServerMsg, { type: 'error' }> => m.type === 'error').map((m) => m.reason); }
}

class FakeRoom {
  readonly id = 'K7P2';
  conns = new Map<string, FakeConn>();
  private seq = 0;
  getConnection(id: string) { return this.conns.get(id); }
  broadcast(raw: string) { for (const c of this.conns.values()) c.send(raw); }
  open(): FakeConn {
    const c = new FakeConn(`conn-${++this.seq}`, this);
    this.conns.set(c.id, c);
    return c;
  }
}

let room: FakeRoom;
let server: InsiderServer;
const game = () => (server as unknown as { state: GameState }).state;

async function send(conn: FakeConn, msg: ClientMsg | Record<string, unknown>) {
  await server.onMessage(JSON.stringify(msg), conn as unknown as Party.Connection);
}

/** The private secret a test browser holds, and the public id the server derives from it. */
const secretOf = (label: string) => `secret-${label}`;
const pid = (label: string) => publicIdFor(secretOf(label));

/** What the Insider client does: connect with ?secret, then send `join` (name, asHost) on open. */
async function connect(label: string, name: string, asHost = false): Promise<FakeConn> {
  const conn = room.open();
  const q = new URLSearchParams({ secret: secretOf(label) });
  await server.onConnect(
    conn as unknown as Party.Connection,
    { request: new Request(`https://pde-games.example/parties/insider/K7P2?${q}`) } as unknown as Party.ConnectionContext,
  );
  await send(conn, { type: 'join', name, asHost });
  return conn;
}

/** Four students vote out the impostor, which opens the impostor's guess. */
async function reachGuessPhase() {
  const host = await connect('host', 'Profesor', true);
  const players = new Map<string, FakeConn>();
  for (const id of ['p1', 'p2', 'p3', 'p4']) players.set(pid(id), await connect(id, `Alumno ${id}`));
  await send(host, { type: 'startGame', totalRounds: 1 });
  await send(host, { type: 'advancePhase' }); // show_word → discussion
  await send(host, { type: 'advancePhase' }); // discussion → voting
  const [impostor] = [...game().impostors];
  const someoneElse = [...players.keys()].find((id) => id !== impostor)!;
  for (const [id, conn] of players) await send(conn, { type: 'vote', targetId: id === impostor ? someoneElse : impostor });
  expect(game().phase).toBe('guess');
  return { host, impostorConn: players.get(impostor)! };
}

beforeEach(() => {
  vi.useFakeTimers();
  room = new FakeRoom();
  server = new InsiderServer(room as unknown as Party.Room);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('InsiderServer — guess phase (CODE-SRV-13)', () => {
  it('a malformed guess from the caught impostor does not freeze the room', async () => {
    const { impostorConn } = await reachGuessPhase();
    // Used to throw inside applyGuess after the guess timer had been cleared.
    await send(impostorConn, { type: 'guess', word: 42 });
    expect(impostorConn.errors()).toContain('invalid-message');
    expect(game().phase).toBe('guess');
    // The guess timer is still there and closes the phase.
    vi.advanceTimersByTime(TIMER_GUESS_S * 1000);
    expect(game().phase).toBe('reveal');
  });

  it('the host can close the guess phase', async () => {
    const { host } = await reachGuessPhase();
    await send(host, { type: 'advancePhase' });
    expect(host.errors()).toEqual([]);
    expect(game().phase).toBe('reveal');
  });
});

describe('InsiderServer — the impostor\'s guess', () => {
  it('a caught impostor who guesses the word keeps the bonus through the reveal', async () => {
    const { impostorConn } = await reachGuessPhase();
    const [impostor] = [...game().impostors];
    const before = game().players[impostor]!.score;
    await send(impostorConn, { type: 'guess', word: game().word! });
    expect(game().phase).toBe('reveal');
    expect(game().players[impostor]!.score).toBe(before + SCORE_IMPOSTOR_GUESS_CORRECT);
    // And the class sees it on the reveal screen.
    const reveal = [...impostorConn.sent].reverse().find((m) => m.type === 'public' && m.state.phase === 'reveal');
    expect(reveal?.type === 'public' && reveal.state.lastGuess).toEqual({ guess: game().word, correct: true });
  });

  it('a wrong guess earns nothing and the round scores stay', async () => {
    const { impostorConn } = await reachGuessPhase();
    const scores = Object.fromEntries(Object.values(game().players).map((p) => [p.id, p.score]));
    await send(impostorConn, { type: 'guess', word: 'otra cosa' });
    expect(game().phase).toBe('reveal');
    expect(Object.fromEntries(Object.values(game().players).map((p) => [p.id, p.score]))).toEqual(scores);
  });
});

describe('InsiderServer — joining (CODE-SRV-13)', () => {
  it('one connection registers one player, whatever its join messages carry', async () => {
    await connect('host', 'Profesor', true);
    const p1 = await connect('p1', 'Ana');
    for (let i = 0; i < 50; i++) await send(p1, { type: 'join', name: `Bot ${i}`, playerId: `bot-${i}` });
    await send(p1, { type: 'join', name: 'x'.repeat(1000), playerId: 'bot-long' });
    expect(Object.keys(game().players)).toEqual([pid('p1')]);
    expect(p1.errors()).toContain('invalid-name');
  });

  it(`caps the room at ${MAX_PLAYERS} students and still lets them reconnect`, async () => {
    await connect('host', 'Profesor', true);
    for (let i = 0; i < MAX_PLAYERS; i++) await connect(`p${i}`, `Alumno ${i}`);
    const late = await connect('late', 'Tarde');
    expect(late.errors()).toContain('room-full');
    expect(Object.keys(game().players)).toHaveLength(MAX_PLAYERS);

    // A student already in the room gets back in after losing the connection.
    const again = await connect('p0', 'Alumno p0');
    expect(again.errors()).toEqual([]);
    expect(again.sent.some((m) => m.type === 'private' && m.state.myId === pid('p0'))).toBe(true);
  });

  it('does not register a name longer than the join form allows', async () => {
    await connect('host', 'Profesor', true);
    const p = await connect('p1', 'x'.repeat(1000));
    expect(game().players[pid('p1')]).toBeUndefined();
    expect(p.errors()).toContain('invalid-name');
  });
});

// ---- Audit lot A: aliases, ties, error codes ----
const lastPublic = (conn: FakeConn) => [...conn.sent].reverse().find((m) => m.type === 'public') as Extract<ServerMsg, { type: 'public' }>;

async function reachVoting() {
  const host = await connect('host', 'Profesor', true);
  const players = new Map<string, FakeConn>();
  for (const id of ['p1', 'p2', 'p3', 'p4']) players.set(id, await connect(id, `Alumno ${id}`));
  await send(host, { type: 'startGame', totalRounds: 2 });
  await send(host, { type: 'advancePhase' });
  await send(host, { type: 'advancePhase' });
  expect(game().phase).toBe('voting');
  return { host, players };
}

describe('InsiderServer — aliases', () => {
  it('rejects a duplicate alias whatever its case, accents or spacing', async () => {
    await connect('host', 'Profesor', true);
    await connect('p1', 'Ánna');
    for (const [i, name] of ['Ánna', 'anna', 'ANNA ', ' ànna'].entries()) {
      const dup = await connect(`d${i}`, name);
      expect(dup.errors(), name).toContain('name-taken');
    }
    expect(Object.values(game().players).map((p) => p.name)).toEqual(['Ánna']);
  });

  it('does not let a reconnect rename a player to a taken alias', async () => {
    await connect('host', 'Profesor', true);
    await connect('p1', 'Ana');
    await connect('p2', 'Biel');
    const again = await connect('p2', 'ana');
    expect(again.errors()).toContain('name-taken');
    expect(game().players[pid('p2')]!.name).toBe('Biel');
  });
});

describe('InsiderServer — vote ties', () => {
  it('a tied vote eliminates nobody and the reveal says so', async () => {
    const { host, players } = await reachVoting();
    await send(players.get('p1')!, { type: 'vote', targetId: pid('p2') });
    await send(players.get('p2')!, { type: 'vote', targetId: pid('p1') });
    await send(players.get('p3')!, { type: 'vote', targetId: pid('p4') });
    await send(players.get('p4')!, { type: 'vote', targetId: pid('p3') });
    expect(game().phase).toBe('reveal');
    expect(Object.values(game().players).every((p) => p.alive)).toBe(true);
    const pub = lastPublic(host).state;
    expect(pub.lastReveal).toBeNull();
    expect(pub.voteTie).toBe(true);
  });
});

describe('InsiderServer — error codes', () => {
  it('sends codes the client can translate, never English sentences', async () => {
    const { players } = await reachVoting();
    const p1 = players.get('p1')!;
    await send(p1, { type: 'vote', targetId: pid('p2') });
    await send(p1, { type: 'vote', targetId: pid('p3') });
    expect(p1.errors()).toContain('already-voted');
    const late = await connect('late', 'Tarde');
    expect(late.errors()).toContain('game-in-progress');
    expect(game().players[pid('late')]).toBeUndefined();
    await send(p1, { type: 'guess', word: 'x' });
    expect(p1.errors()).toContain('not-guess-phase');
    for (const reason of [...p1.errors(), ...late.errors()]) expect(reason).toMatch(/^[a-z]+(-[a-z]+)*$/);
  });
});

describe('InsiderServer — identity (public id is not a credential)', () => {
  it('a connection that presents a player id leaks neither role nor secret word', async () => {
    const host = await connect('host', 'Profesor', true);
    for (const id of ['p1', 'p2', 'p3', 'p4']) await connect(id, `Alumno ${id}`);
    await send(host, { type: 'startGame', totalRounds: 1 });
    const publicIds = lastPublic(host).state.players.map((p) => p.id);
    expect(publicIds).toHaveLength(4);

    for (const victim of publicIds) {
      const attacker = room.open();
      const q = new URLSearchParams({ playerId: victim, id: victim, secret: victim, name: 'Spy', asHost: '0' });
      await server.onConnect(
        attacker as unknown as Party.Connection,
        { request: new Request(`https://pde-games.example/parties/insider/K7P2?${q}`) } as unknown as Party.ConnectionContext,
      );
      await send(attacker, { type: 'join', name: 'Spy', playerId: victim });
      const privates = attacker.sent.filter((m): m is Extract<ServerMsg, { type: 'private' }> => m.type === 'private');
      for (const m of privates) {
        expect(m.state.myId).not.toBe(victim);
        expect(m.state.word).toBeNull();
      }
    }
  });
});

describe('InsiderServer — connection without secret', () => {
  it('is refused and closed, so an old-style ?playerId= connection reads nothing', async () => {
    const host = await connect('host', 'Profesor', true);
    await connect('p1', 'Ana');
    const victim = lastPublic(host).state.players[0]!.id;
    const conn = room.open();
    await server.onConnect(
      conn as unknown as Party.Connection,
      { request: new Request(`https://pde-games.example/parties/insider/K7P2?playerId=${victim}`) } as unknown as Party.ConnectionContext,
    );
    expect(conn.errors()).toEqual(['invalid-message']);
    expect(room.conns.has(conn.id)).toBe(false);
    expect(conn.sent.some((m) => m.type === 'private')).toBe(false);
  });
});
