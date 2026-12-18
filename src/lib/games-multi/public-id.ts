// Server side of the player identity (see secret.ts): the id other players see.

import { createHash } from 'node:crypto';

/** One-way: the public id lets nobody recover, or reuse, the secret it comes from. */
export function publicIdFor(secret: string): string {
  return createHash('sha256').update(`pde-games:${secret}`).digest('hex').slice(0, 16);
}
