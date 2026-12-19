// Validation of what Cajút clients send: shape and types before any handler
// runs. `JSON.parse('null')` or a non-string nick used to throw inside the
// server; range checks that need the current question live in state.ts.

import type { ClientMsg } from '../../src/lib/games-multi/cajut/types';

export type ParseResult =
  | { ok: true; msg: ClientMsg }
  | { ok: false; reason: 'invalid-message' | 'invalid-nick' };

const INVALID: ParseResult = { ok: false, reason: 'invalid-message' };

const MAX_UNITS = 50;
const MAX_QUESTIONS = 1000;
const MAX_STRING = 128;

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const isIndex = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;

const isShortString = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= MAX_STRING;

export function parseClientMsg(raw: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return INVALID;
  }
  if (!isRecord(data)) return INVALID;

  switch (data.type) {
    case 'join':
      // Length and duplicates are checked by addPlayer; here only the type.
      return typeof data.nick === 'string'
        ? { ok: true, msg: { type: 'join', nick: data.nick } }
        : { ok: false, reason: 'invalid-nick' };
    case 'startMatch': {
      const { asignaturaSlug, unidades, totalQuestions, locale } = data;
      if (!isShortString(asignaturaSlug)) return INVALID;
      if (!Array.isArray(unidades) || unidades.length > MAX_UNITS || !unidades.every(isIndex)) return INVALID;
      const countOk =
        totalQuestions === 'all' ||
        (typeof totalQuestions === 'number' && Number.isInteger(totalQuestions) && totalQuestions >= 1 && totalQuestions <= MAX_QUESTIONS);
      if (!countOk) return INVALID;
      if (locale !== undefined && locale !== 'es' && locale !== 'ca') return INVALID;
      return {
        ok: true,
        msg: {
          type: 'startMatch',
          asignaturaSlug,
          unidades,
          totalQuestions: totalQuestions as number | 'all',
          ...(locale !== undefined ? { locale } : {}),
        },
      };
    }
    case 'submitAnswer':
      return isIndex(data.questionIndex) && isIndex(data.optionIndex)
        ? { ok: true, msg: { type: 'submitAnswer', questionIndex: data.questionIndex, optionIndex: data.optionIndex } }
        : INVALID;
    case 'kickPlayer':
      return isShortString(data.playerId) ? { ok: true, msg: { type: 'kickPlayer', playerId: data.playerId } } : INVALID;
    case 'skipQuestion':
    case 'endMatch':
    case 'restart':
      return { ok: true, msg: { type: data.type } };
    default:
      return INVALID;
  }
}
