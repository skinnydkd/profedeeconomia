/**
 * postbuild: give every situación material page (dist/situaciones/<asig>/*.html,
 * copied verbatim from public/) a screen-only bar: Print · PDF · Back to the situation ·
 * Other language. Hidden when printing. Also forces background colours in print,
 * so boxes keep their colour with the browser's default settings.
 * Source files in public/ are not touched (the docencia importer owns them).
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';

const DIST = 'dist/situaciones';
const CONTENT = 'src/content/asignaturas';
const MARK = 'pde-material-bar';

const T = {
  es: { nav: 'Navegación del material', print: 'Imprimir', pdf: 'Descargar PDF', back: 'Volver a la situación', other: 'Versió en valencià' },
  ca: { nav: 'Navegació del material', print: 'Imprimir', pdf: 'Descarregar PDF', back: 'Tornar a la situació', other: 'Versión en castellano' },
};

/** "<asig>/<id>" → situation URL per locale (first situation that lists the material). */
function situationLinks() {
  const links = { es: new Map(), ca: new Map() };
  for (const asig of existsSync(CONTENT) ? readdirSync(CONTENT) : []) {
    const dir = path.join(CONTENT, asig, 'situaciones');
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir).filter((x) => /\.mdx?$/.test(x)).sort()) {
      const { data } = matter(readFileSync(path.join(dir, f), 'utf8'));
      if (data.estado !== 'publicado') continue;
      const locale = /\.ca\.mdx?$/.test(f) ? 'ca' : 'es';
      const slug = f.replace(/(\.ca)?\.mdx?$/, '');
      const url = `${locale === 'ca' ? '/ca' : ''}/${asig}/situaciones/${slug}/`;
      for (const m of data.materiales ?? []) {
        const key = `${asig}/${m.id}`;
        if (!links[locale].has(key)) links[locale].set(key, url);
      }
    }
  }
  return links;
}

function barHtml({ locale, pdf, back, other }) {
  const t = T[locale];
  const a = (href, text, attrs = '') => `<a href="${href}"${attrs}>${text}</a>`;
  const otherLang = locale === 'ca' ? 'es' : 'ca';
  return `<style>.${MARK}{display:flex;flex-wrap:wrap;justify-content:center;gap:.5rem 1.25rem;align-items:center;padding:.6rem 1rem;margin:0 0 1rem;background:#FBF6EC;border-bottom:1px solid #E5D4BD;font:600 15px/1.4 system-ui,sans-serif}.${MARK} a,.${MARK} button{color:#9C3A1C;text-decoration:none;background:none;border:0;padding:.35rem 0;font:inherit;cursor:pointer}.${MARK} a:hover,.${MARK} button:hover{text-decoration:underline}.${MARK} :focus-visible{outline:2px solid #9C3A1C;outline-offset:2px}@media print{.${MARK}{display:none!important}}html{-webkit-print-color-adjust:exact;print-color-adjust:exact}</style>`
    + `<nav class="${MARK}" aria-label="${t.nav}">`
    + `<button type="button" onclick="window.print()">${t.print}</button>`
    + (pdf ? a(pdf, t.pdf) : '')
    + (back ? a(back, `← ${t.back}`) : '')
    + (other ? a(other, t.other, ` lang="${otherLang}" hreflang="${otherLang}"`) : '')
    + `</nav>`;
}

function run() {
  if (!existsSync(DIST)) return console.log('[material-bar] no dist/situaciones, skipping');
  const links = situationLinks();
  let n = 0;
  for (const asig of readdirSync(DIST)) {
    const dir = path.join(DIST, asig);
    const files = new Set(readdirSync(dir));
    for (const f of files) {
      if (!f.endsWith('.html')) continue;
      const file = path.join(dir, f);
      const html = readFileSync(file, 'utf8');
      if (html.includes(MARK)) continue;
      const locale = f.endsWith('.ca.html') ? 'ca' : 'es';
      const id = f.replace(/(\.ca)?\.html$/, '');
      const twin = locale === 'ca' ? `${id}.html` : `${id}.ca.html`;
      const pdf = `downloads/situaciones/${asig}/${f.replace(/\.html$/, '.pdf')}`;
      const bar = barHtml({
        locale,
        pdf: existsSync(path.join('public', pdf)) ? `/${pdf}` : undefined,
        back: links[locale].get(`${asig}/${id}`),
        other: files.has(twin) ? `/situaciones/${asig}/${twin}` : undefined,
      });
      const out = /<body[^>]*>/i.test(html) ? html.replace(/<body[^>]*>/i, (b) => b + bar) : bar + html;
      writeFileSync(file, out);
      n++;
    }
  }
  console.log(`[material-bar] ${n} material pages`);
}

run();
