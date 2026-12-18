import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type * as Party from 'partykit/server';
import CajutServer from './server';
import { BANK_VERSION, getPool } from './questions';
import type { ClientMsg, PublicState, ServerMsg } from '../../src/lib/games-multi/cajut/types';
import { publicIdFor } from '../../src/lib/games-multi/public-id';

// ---- Minimal fake of the PartyKit room and connections the server uses ----
class FakeConn {
  sent: ServerMsg[] = [];
  closed = false;
  constructor(readonly id: string, private readonly room: FakeRoom) {}
  send(raw: string) { this.sent.push(JSON.parse(raw) as ServerMsg); }
  close() { this.closed = true; this.room.conns.delete(this.id); }
  last<T extends ServerMsg['type']>(type: T): Extract<ServerMsg, { type: T }> | undefined {
    return [...this.sent].reverse().find((m): m is Extract<ServerMsg, { type: T }> => m.type === type);
  }
}

class FakeRoom {
  readonly id = 'A7K2';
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
let server: CajutServer;

/** The private secret a test browser holds, and the public id the server derives from it. */
const secretOf = (label: string) => `secret-${label}`;
const pid = (label: string) => publicIdFor(secretOf(label));

/** What PartySocket does: connect with ?secret= (and asHost), then send `join` on open. */
function connect(label: string, opts: { nick?: string; asHost?: boolean } = {}): FakeConn {
  const conn = room.open();
  const url = `https://pde-games.example/parties/cajut/A7K2?secret=${secretOf(label)}${opts.asHost ? '&asHost=1' : ''}`;
  server.onConnect(conn as unknown as Party.Connection, { request: new Request(url) } as unknown as Party.ConnectionContext);
  if (room.conns.has(conn.id)) {
    send(conn, { type: 'join', nick: opts.asHost ? '__host__' : (opts.nick ?? label) });
  }
  return conn;
}

function send(conn: FakeConn, msg: ClientMsg) {
  server.onMessage(JSON.stringify(msg), conn as unknown as Party.Connection);
}

const publicState = (conn: FakeConn): PublicState => conn.last('public')!.state;
const nicks = (conn: FakeConn) => publicState(conn).players.map((p) => p.nick);

beforeEach(() => {
  vi.useFakeTimers();
  room = new FakeRoom();
  server = new CajutServer(room as unknown as Party.Room);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('CajutServer — kicking a player (CODE-SRV-12)', () => {
  it('tells the kicked client to stop and closes its connection', () => {
    const host = connect('host-1', { asHost: true });
    const p1 = connect('p1', { nick: 'Troll' });
    send(host, { type: 'kickPlayer', playerId: pid('p1') });
    expect(p1.last('kicked')).toBeDefined();
    expect(p1.closed).toBe(true);
    expect(nicks(host)).toEqual([]);
  });

  it('does not let the kicked player straight back in when its socket reconnects', () => {
    const host = connect('host-1', { asHost: true });
    connect('p1', { nick: 'Troll' });
    send(host, { type: 'kickPlayer', playerId: pid('p1') });

    // PartySocket reconnects on its own after a server-side close, with the same id and nick.
    const again = connect('p1', { nick: 'Troll' });
    expect(again.last('kicked')).toBeDefined();
    expect(again.closed).toBe(true);
    expect(nicks(host)).toEqual([]);

    // Other students can still join.
    connect('p2', { nick: 'Ana' });
    expect(nicks(host)).toEqual(['Ana']);
  });

  it('keeps the ban after «restart»', () => {
    const host = connect('host-1', { asHost: true });
    connect('p1', { nick: 'Troll' });
    send(host, { type: 'kickPlayer', playerId: pid('p1') });
    send(host, { type: 'restart' });
    const again = connect('p1', { nick: 'Troll' });
    expect(again.closed).toBe(true);
    expect(nicks(host)).toEqual([]);
  });
});

describe('CajutServer — question bank (CODE-SRV-17, CODE-SRV-21)', () => {
  it('tells every connection which bank it was deployed with', () => {
    const host = connect('host-1', { asHost: true });
    expect(host.last('hello')).toEqual({ type: 'hello', bankVersion: BANK_VERSION });
  });

  it('answers the host with empty-pool instead of doing nothing when the units have no questions', () => {
    const host = connect('host-1', { asHost: true });
    connect('p1', { nick: 'Ana' });
    send(host, { type: 'startMatch', asignaturaSlug: 'eco-4eso', unidades: [99], totalQuestions: 10, locale: 'es' });
    expect(host.last('error')).toEqual({ type: 'error', reason: 'empty-pool' });
    expect(publicState(host).phase).toBe('lobby');
  });

  it('plays in the language the host sends', () => {
    const host = connect('host-1', { asHost: true });
    connect('p1', { nick: 'Ana' });
    send(host, { type: 'startMatch', asignaturaSlug: 'eco-4eso', unidades: [1], totalQuestions: 'all', locale: 'ca' });
    const q = publicState(host).currentQuestion;
    expect(q).not.toBeNull();
    const ca = getPool('eco-4eso', [1], 'ca').map((x) => x.enunciado);
    const es = getPool('eco-4eso', [1], 'es').map((x) => x.enunciado);
    expect(ca).toContain(q!.enunciado);
    expect(es).not.toContain(q!.enunciado);
  });

  it('falls back to Spanish for a host that sends no locale', () => {
    const host = connect('host-1', { asHost: true });
    connect('p1', { nick: 'Ana' });
    send(host, { type: 'startMatch', asignaturaSlug: 'eco-4eso', unidades: [1], totalQuestions: 'all' });
    const es = getPool('eco-4eso', [1], 'es').map((x) => x.enunciado);
    expect(es).toContain(publicState(host).currentQuestion!.enunciado);
  });
});

// ---- Audit lot A: reconnection, host identity, validation ----
const state = () => (server as unknown as { state: import('./state').MatchState }).state;
const raw = (conn: FakeConn, text: string) => server.onMessage(text, conn as unknown as Party.Connection);
const closeConn = (conn: FakeConn) => { room.conns.delete(conn.id); server.onClose(conn as unknown as Party.Connection); };
const errors = (conn: FakeConn) => conn.sent.filter((m) => m.type === 'error');

/** Host + the given students in the lobby, then the match started (eco-4eso unit 1, every question). */
function startedMatch(...nicks: string[]) {
  const host = connect('host-1', { asHost: true });
  const students = nicks.map((n) => connect(n.toLowerCase(), { nick: n }));
  send(host, { type: 'startMatch', asignaturaSlug: 'eco-4eso', unidades: [1], totalQuestions: 'all', locale: 'es' });
  expect(publicState(host).phase).toBe('question');
  return { host, students };
}

describe('CajutServer — reconnecting mid-match', () => {
  it('a known player who rejoins gets their state back and no error', () => {
    const { host, students } = startedMatch('Ana', 'Biel');
    const [ana] = students;
    closeConn(ana!);
    const again = connect('ana', { nick: 'Ana' }); // PartySocket re-sends `join` on every open
    expect(errors(again)).toEqual([]);
    expect(again.last('private')!.state.myNick).toBe('Ana');
    expect(publicState(again).phase).toBe('question');
    expect(nicks(host)).toEqual(['Ana', 'Biel']);
    expect(publicState(host).players.find((p) => p.nick === 'Ana')!.isConnected).toBe(true);
  });
});

describe('CajutServer — a disconnected player mid-match', () => {
  it('stays in the roster with their score after the reconnect window', () => {
    const { host, students } = startedMatch('Ana', 'Biel');
    const [ana] = students;
    const correct = state().questions[0]!.correcta;
    send(ana!, { type: 'submitAnswer', questionIndex: 0, optionIndex: correct });
    const score = publicState(host).players.find((p) => p.nick === 'Ana')!.score;
    expect(score).toBeGreaterThan(0);
    closeConn(ana!);
    vi.advanceTimersByTime(3 * 60 * 1000);
    expect(state().phase).not.toBe('lobby');
    const row = publicState(host).players.find((p) => p.nick === 'Ana');
    expect(row).toMatchObject({ isConnected: false, score });
  });

  it('is still removed after the reconnect window while in the lobby', () => {
    const host = connect('host-1', { asHost: true });
    const ana = connect('ana', { nick: 'Ana' });
    closeConn(ana);
    vi.advanceTimersByTime(3 * 60 * 1000);
    expect(nicks(host)).toEqual([]);
  });
});

describe('CajutServer — wrong room code', () => {
  it('tells a student that joins a room without host that it does not exist, and closes', () => {
    const lost = connect('p1', { nick: 'Ana' });
    expect(errors(lost)).toContainEqual({ type: 'error', reason: 'room-not-found' });
    expect(lost.closed).toBe(true);
    expect(state().players.size).toBe(0);
  });

  it('a room whose host never came back stops holding timers and refuses new students', () => {
    const { host } = startedMatch('Ana');
    closeConn(host);
    vi.advanceTimersByTime(10 * 60 * 1000);
    const late = connect('p9', { nick: 'Tarde' });
    expect(errors(late)).toContainEqual({ type: 'error', reason: 'room-not-found' });
    expect(vi.getTimerCount()).toBe(0);
  });

  it('a host that reloads inside the reconnect window keeps the room', () => {
    const host = connect('host-1', { asHost: true });
    closeConn(host);
    vi.advanceTimersByTime(30_000);
    const ana = connect('ana', { nick: 'Ana' });
    expect(errors(ana)).toEqual([]);
    expect(nicks(ana)).toEqual(['Ana']);
  });
});

describe('CajutServer — host identity', () => {
  it('a second host with another id gets an explicit error and never joins as a player', () => {
    const host = connect('host-1', { asHost: true });
    const intruder = connect('host-2', { asHost: true });
    expect(errors(intruder)).toContainEqual({ type: 'error', reason: 'room-taken' });
    expect(intruder.closed).toBe(true);
    expect(nicks(host)).toEqual([]);
    expect(state().hostId).toBe(pid('host-1'));
  });

  it('the same host id from a second tab is still the host', () => {
    const host = connect('host-1', { asHost: true });
    connect('ana', { nick: 'Ana' });
    const tab2 = connect('host-1', { asHost: true });
    expect(errors(tab2)).toEqual([]);
    send(tab2, { type: 'startMatch', asignaturaSlug: 'eco-4eso', unidades: [1], totalQuestions: 5, locale: 'es' });
    expect(publicState(host).phase).toBe('question');
  });
});

describe('CajutServer — validation of client messages', () => {
  it('does not throw on JSON that is not an object, nor on an invalid nick type', () => {
    const host = connect('host-1', { asHost: true });
    const p = connect('p1', { nick: 'Ana' });
    for (const text of ['null', '42', '"x"', '[]', '{"type":"join","nick":42}', '{"type":"join"}']) {
      expect(() => raw(p, text)).not.toThrow();
    }
    expect(nicks(host)).toEqual(['Ana']);
    expect(errors(p)).toContainEqual({ type: 'error', reason: 'invalid-message' });
  });

  it('an answer with an option index out of range is ignored and does not lock the question', () => {
    const { students } = startedMatch('Ana');
    const [ana] = students;
    for (const optionIndex of [99, -1, 1.5]) {
      send(ana!, { type: 'submitAnswer', questionIndex: 0, optionIndex });
    }
    expect(state().answers.get(pid('ana'))).toBeUndefined();
    send(ana!, { type: 'submitAnswer', questionIndex: 0, optionIndex: state().questions[0]!.correcta });
    expect(state().answers.get(pid('ana'))![0]!.wasCorrect).toBe(true);
  });

  it('a malformed startMatch does not throw nor start the game', () => {
    const host = connect('host-1', { asHost: true });
    connect('p1', { nick: 'Ana' });
    expect(() => raw(host, JSON.stringify({ type: 'startMatch', asignaturaSlug: 7, unidades: 'x', totalQuestions: 'many' }))).not.toThrow();
    expect(publicState(host).phase).toBe('lobby');
  });
});

describe('CajutServer — timer in public state', () => {
  it('endMatch clears timerEndsAt', () => {
    const { host } = startedMatch('Ana');
    expect(publicState(host).timerEndsAt).not.toBeNull();
    send(host, { type: 'endMatch' });
    expect(publicState(host).phase).toBe('final');
    expect(publicState(host).timerEndsAt).toBeNull();
  });

  it('restart clears timerEndsAt', () => {
    const { host } = startedMatch('Ana');
    send(host, { type: 'restart' });
    expect(publicState(host).phase).toBe('lobby');
    expect(publicState(host).timerEndsAt).toBeNull();
  });
});

describe('CajutServer — identity (public id is not a credential)', () => {
  /** Connects exactly as an attacker would: the id read from the public player list, no secret. */
  function connectWithId(id: string, param: 'id' | 'secret'): FakeConn {
    const conn = room.open();
    const url = `https://pde-games.example/parties/cajut/A7K2?${param}=${id}`;
    server.onConnect(conn as unknown as Party.Connection, { request: new Request(url) } as unknown as Party.ConnectionContext);
    return conn;
  }

  it('a connection that presents a public id gets nothing of that player', () => {
    const { host } = startedMatch('Ana');
    const publicId = publicState(host).players[0]!.id;
    for (const param of ['id', 'secret'] as const) {
      const attacker = connectWithId(publicId, param);
      const priv = attacker.last('private');
      expect(priv?.state.myNick ?? null).toBeNull();
      expect(priv?.state.myId ?? null).not.toBe(publicId);
      send(attacker, { type: 'submitAnswer', questionIndex: 0, optionIndex: 0 });
    }
    expect(state().answers.size).toBe(0);
    expect(publicState(host).players).toHaveLength(1);
  });

  it('the id in the private state is the one in the public player list', () => {
    const { host, students } = startedMatch('Ana');
    expect(students[0]!.last('private')!.state.myId).toBe(publicState(host).players[0]!.id);
  });
});
