import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findBlobPdfs } from './lib/blob-pdfs.mjs';

// The postbuild step guards Deployment Storage cost: if it silently stops
// removing the Blob-served PDFs, every deploy stores ~1.4 GB again.
const SCRIPT = fileURLToPath(new URL('./strip-pdfs-on-vercel.mjs', import.meta.url));
const ROOT = 'dist/client';
const BLOB = ['downloads/libro.pdf', 'slides/eco-4eso/01-intro.ca.pdf'];
const KEEP = ['downloads/notas.md', 'otros/fichero.pdf', 'index.html'];

let cwd;

beforeEach(async () => {
  cwd = await mkdtemp(path.join(tmpdir(), 'strip-pdfs-'));
  for (const rel of [...BLOB, ...KEEP]) {
    const file = path.join(cwd, ROOT, rel);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, 'x');
  }
});

afterEach(async () => {
  await rm(cwd, { recursive: true, force: true });
});

function run(env) {
  const { VERCEL, ...rest } = process.env;
  execFileSync(process.execPath, [SCRIPT], { cwd, env: { ...rest, ...env }, stdio: 'pipe' });
}

const exists = (rel) => existsSync(path.join(cwd, ROOT, rel));

describe('findBlobPdfs', () => {
  it('lists only Blob-served PDFs, recursively, with forward slashes', async () => {
    expect((await findBlobPdfs(path.join(cwd, ROOT))).sort()).toEqual([...BLOB].sort());
  });
});

describe('strip-pdfs-on-vercel', () => {
  it('removes Blob PDFs from the output on Vercel and keeps everything else', () => {
    run({ VERCEL: '1' });
    for (const rel of BLOB) expect(exists(rel)).toBe(false);
    for (const rel of KEEP) expect(exists(rel)).toBe(true);
  });

  it('does nothing outside Vercel', () => {
    run({});
    for (const rel of [...BLOB, ...KEEP]) expect(exists(rel)).toBe(true);
  });
});
