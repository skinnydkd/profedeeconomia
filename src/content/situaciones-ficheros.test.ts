import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import { describe, expect, it } from 'vitest';

// Every material a situación flags as html/pdf must exist on disk in that page's language,
// otherwise the ES (or CA) page links to a 404.
const ROOT = path.resolve(__dirname, '../..');
const CONTENT = path.join(ROOT, 'src/content/asignaturas');

const saFiles = fs
  .readdirSync(CONTENT)
  .flatMap((asig) => {
    const dir = path.join(CONTENT, asig, 'situaciones');
    return fs.existsSync(dir)
      ? fs.readdirSync(dir).filter((f) => /\.mdx?$/.test(f)).map((f) => ({ asig, file: path.join(dir, f) }))
      : [];
  });

describe('situaciones material files', () => {
  it('exist for the language of each situación', () => {
    const missing: string[] = [];
    for (const { asig, file } of saFiles) {
      const { data } = matter(fs.readFileSync(file, 'utf8'));
      const sfx = /\.ca\.mdx?$/.test(file) ? '.ca' : '';
      for (const m of (data.materiales ?? []) as { id: string; html?: boolean; pdf?: boolean }[]) {
        const want = [
          m.html && `public/situaciones/${asig}/${m.id}${sfx}.html`,
          m.pdf && `public/downloads/situaciones/${asig}/${m.id}${sfx}.pdf`,
        ].filter(Boolean) as string[];
        for (const rel of want) if (!fs.existsSync(path.join(ROOT, rel))) missing.push(`${path.basename(file)} → ${rel}`);
      }
    }
    expect(missing).toEqual([]);
  });

  // A PDF no situación links is either a raw (non-anonymised) copy from docencia or a leftover.
  it('every published PDF is linked by some situación', () => {
    const linked = new Set<string>();
    for (const { asig, file } of saFiles) {
      const { data } = matter(fs.readFileSync(file, 'utf8'));
      const sfx = /\.ca\.mdx?$/.test(file) ? '.ca' : '';
      for (const m of (data.materiales ?? []) as { id: string; pdf?: boolean }[])
        if (m.pdf) linked.add(`${asig}/${m.id}${sfx}.pdf`);
    }
    const dir = path.join(ROOT, 'public/downloads/situaciones');
    const orphans = fs.existsSync(dir)
      ? fs.readdirSync(dir).flatMap((asig) =>
          fs.readdirSync(path.join(dir, asig)).map((f) => `${asig}/${f}`).filter((r) => r.endsWith('.pdf') && !linked.has(r)),
        )
      : [];
    expect(orphans).toEqual([]);
  });
});
