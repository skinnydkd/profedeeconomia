// A player's private token for the multiplayer games (Cajút, Insider).
//
// The browser keeps the secret and presents it when it connects; the server turns it
// into the player's public id (see public-id.ts) and only ever broadcasts that id.
// Knowing the public id (it is in the player list) is therefore not enough to
// reconnect as that player or to read their private state.
//
// Client-safe: no node imports. The server half lives in public-id.ts.

import { loadString, saveString, type StorageArea } from '../storage';

const SECRET_PATTERN = /^[A-Za-z0-9_-]{8,128}$/;

export function isValidSecret(v: unknown): v is string {
  return typeof v === 'string' && SECRET_PATTERN.test(v);
}

/**
 * The secret stored under `key`, created on first use. If the browser blocks
 * storage it lasts for this page load only.
 */
export function getOrCreateSecret(key: string, area: StorageArea = 'session'): string {
  const saved = loadString(key, area);
  if (isValidSecret(saved)) return saved;
  const fresh = crypto.randomUUID();
  saveString(key, fresh, area);
  return fresh;
}
