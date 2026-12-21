/**
 * prebuild: page count and orientation of every situación PDF, so the page can
 * say «A4, 2 hojas» or «para proyectar» without anyone typing it.
 * Writes src/lib/situaciones-pdf-meta.json: { "<asig>/<file>.pdf": { pages, ratio } }.
 */
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { PDFDocument } from 'pdf-lib';

const ROOT = 'public/downloads/situaciones';
const OUT = 'src/lib/situaciones-pdf-meta.json';

const meta = {};
if (existsSync(ROOT)) {
  for (const asig of readdirSync(ROOT).sort()) {
    for (const f of readdirSync(path.join(ROOT, asig)).filter((x) => x.endsWith('.pdf')).sort()) {
      try {
        const doc = await PDFDocument.load(readFileSync(path.join(ROOT, asig, f)), { updateMetadata: false });
        const { width, height } = doc.getPage(0).getSize();
        meta[`${asig}/${f}`] = { pages: doc.getPageCount(), ratio: Math.round((width / height) * 100) / 100 };
      } catch (err) {
        console.error(`[pdf-meta] ${asig}/${f}: ${err.message}`);
      }
    }
  }
}
writeFileSync(OUT, JSON.stringify(meta, null, 1) + '\n');
console.log(`[pdf-meta] ${Object.keys(meta).length} PDFs`);
