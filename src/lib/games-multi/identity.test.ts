import { describe, it, expect, afterEach, vi } from 'vitest';
import { getOrCreateSecret, isValidSecret } from './secret';
import { publicIdFor } from './public-id';

function stubStorage(): Map<string, string> {
  const data = new Map<string, string>();
  const area = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
  vi.stubGlobal('localStorage', area);
  vi.stubGlobal('sessionStorage', { ...area, getItem: (k: string) => data.get(`s:${k}`) ?? null, setItem: (k: string, v: string) => void data.set(`s:${k}`, v) });
  return data;
}

afterEach(() => vi.unstubAllGlobals());

describe('isValidSecret', () => {
  it('accepts what randomUUID makes and rejects anything else', () => {
    expect(isValidSecret(crypto.randomUUID())).toBe(true);
    for (const bad of [null, undefined, 42, '', 'short', 'x'.repeat(129), 'has space 12345', 'ñandú-secret-1']) {
      expect(isValidSecret(bad)).toBe(false);
    }
  });
});

describe('getOrCreateSecret', () => {
  it('keeps the same secret between calls (a reload) and one per key', () => {
    stubStorage();
    const a = getOrCreateSecret('pde:test:a', 'session');
    expect(getOrCreateSecret('pde:test:a', 'session')).toBe(a);
    expect(getOrCreateSecret('pde:test:b', 'session')).not.toBe(a);
  });

  it('replaces a stored value that is not a valid secret', () => {
    const data = stubStorage();
    data.set('pde:test:a', 'x');
    expect(isValidSecret(getOrCreateSecret('pde:test:a', 'local'))).toBe(true);
  });

  it('host secrets are per room: the same browser reclaims the same room, not another', () => {
    stubStorage();
    const key = (room: string) => `pde:cajut:hostSecret:${room}`;
    const a = getOrCreateSecret(key('A7K2'), 'local');
    expect(getOrCreateSecret(key('A7K2'), 'local')).toBe(a);
    expect(getOrCreateSecret(key('B9M3'), 'local')).not.toBe(a);
  });

  it('still returns a usable secret when storage is blocked', () => {
    vi.stubGlobal('localStorage', undefined);
    vi.stubGlobal('sessionStorage', undefined);
    expect(isValidSecret(getOrCreateSecret('pde:test:a', 'session'))).toBe(true);
  });
});

describe('publicIdFor', () => {
  it('is stable, differs per secret and does not contain the secret', () => {
    const s = crypto.randomUUID();
    expect(publicIdFor(s)).toBe(publicIdFor(s));
    expect(publicIdFor(s)).not.toBe(publicIdFor(crypto.randomUUID()));
    expect(publicIdFor(s)).not.toContain(s.slice(0, 8));
    expect(publicIdFor(s)).toMatch(/^[0-9a-f]{16}$/);
  });
});
