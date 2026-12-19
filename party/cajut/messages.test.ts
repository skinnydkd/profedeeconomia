import { describe, it, expect } from 'vitest';
import { parseClientMsg } from './messages';

const ok = (v: unknown) => parseClientMsg(typeof v === 'string' ? v : JSON.stringify(v));

describe('parseClientMsg (Cajút)', () => {
  it('rejects anything that is not a JSON object', () => {
    for (const raw of ['null', '42', '"join"', '[]', 'true', 'not json', '']) {
      expect(parseClientMsg(raw)).toEqual({ ok: false, reason: 'invalid-message' });
    }
  });

  it('rejects an unknown or missing type', () => {
    expect(ok({})).toEqual({ ok: false, reason: 'invalid-message' });
    expect(ok({ type: 'hack' })).toEqual({ ok: false, reason: 'invalid-message' });
  });

  it('join needs a string nick', () => {
    expect(ok({ type: 'join', nick: 'Ana' })).toEqual({ ok: true, msg: { type: 'join', nick: 'Ana' } });
    for (const nick of [42, null, undefined, {}, ['a']]) {
      expect(ok({ type: 'join', nick })).toEqual({ ok: false, reason: 'invalid-nick' });
    }
  });

  it('submitAnswer needs integer indexes', () => {
    expect(ok({ type: 'submitAnswer', questionIndex: 2, optionIndex: 1 })).toEqual({
      ok: true,
      msg: { type: 'submitAnswer', questionIndex: 2, optionIndex: 1 },
    });
    for (const bad of [{ questionIndex: 0, optionIndex: -1 }, { questionIndex: 0, optionIndex: 1.5 },
      { questionIndex: 0, optionIndex: '1' }, { questionIndex: -1, optionIndex: 0 }, { optionIndex: 0 },
      { questionIndex: 0, optionIndex: null }]) {
      expect(ok({ type: 'submitAnswer', ...bad })).toEqual({ ok: false, reason: 'invalid-message' });
    }
  });

  it('startMatch validates slug, units and question count', () => {
    const good = { type: 'startMatch', asignaturaSlug: 'eco-4eso', unidades: [1, 2], totalQuestions: 10, locale: 'ca' };
    expect(ok(good)).toEqual({ ok: true, msg: good });
    expect(ok({ ...good, totalQuestions: 'all', locale: undefined })).toMatchObject({ ok: true });
    for (const bad of [{ asignaturaSlug: 3 }, { unidades: 'x' }, { unidades: [1, 'a'] }, { totalQuestions: 'many' },
      { totalQuestions: 0 }, { totalQuestions: -3 }, { totalQuestions: 1.5 }, { locale: 'fr' }]) {
      expect(ok({ ...good, ...bad })).toEqual({ ok: false, reason: 'invalid-message' });
    }
  });

  it('kickPlayer needs a string id; the argument-less messages pass', () => {
    expect(ok({ type: 'kickPlayer', playerId: 'abc' })).toMatchObject({ ok: true });
    expect(ok({ type: 'kickPlayer', playerId: 7 })).toEqual({ ok: false, reason: 'invalid-message' });
    for (const type of ['skipQuestion', 'endMatch', 'restart']) expect(ok({ type })).toEqual({ ok: true, msg: { type } });
  });
});
