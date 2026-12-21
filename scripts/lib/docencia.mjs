import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { filePatterns } = require('../../src/lib/situaciones-forbidden.json');
const FORBIDDEN = filePatterns.map((p) => new RegExp(p, 'i'));

export const MATERIAS = {
  'economia-4eso': 'eco-4eso',
  'economia-1bat': 'eco-1bach',
  'edmn-2bat': 'edmn-2bach',
  'cultura-juridica-1bat': 'cjd-bach',
};
const PUBLISHABLE_DIRS = new Set(['unitats', 'activitats', 'avaluacio']);
const PRUNABLE = ['public/situaciones/', 'public/downloads/situaciones/', 'src/content/asignaturas/'];
const GUIA_RE = /-(GUIA|SOLUCIONARI)\.md$/;

export const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

// EDMN files that carry neither a ud/sa prefix nor a unit folder. Keyed by file name without extension;
// the value is the SA where programacio-aula-12sa.md lists them (a battery/one-pager spans a whole
// evaluation: it sits in the last SA of the 1a/2a evaluation and in SA10 for the 3a).
const UNIDADES_SIN_PREFIJO = {
  'repas-1bat-fitxa-calcul': [5],
  'bateria-practica-pau-1a-avaluacio': [5],
  'bateria-teoria-pau-1a-avaluacio': [5],
  'one-pagers-2bach-1ev': [5],
  'bateria-practica-pau-2a-avaluacio': [9],
  'bateria-teoria-pau-2a-avaluacio': [9],
  'one-pagers-2bach-2ev': [9],
  'bateria-practica-pau-3a-avaluacio': [10],
  'bateria-teoria-pau-3a-avaluacio': [10],
  'one-pagers-2bach-3ev': [10],
};
const PROFESSOR_RE = /^unitats\/sa(\d+)-[^/]+\/professor\.md$/;
const posix = (p) => p.split('\\').join('/');

/**
 * `ud01-02-x` -> [1, 2]; `sa01-sa02`, `resum-sa01-sa02` -> [1, 2]; `ud01-x` / `sa07-x` -> [n].
 * Without a filename prefix, falls back to the parent dir under `unitats/`, then to UNIDADES_SIN_PREFIJO.
 */
export function unidadesDe(relPath) {
  const parts = posix(relPath).split('/');
  const re = /^(?:resum-)?(?:ud|sa)(\d+)(?:-(?:sa)?(\d+)(?=-|\.|$))?/;
  const name = parts.at(-1);
  const m = name.match(re) ?? (parts[0] === 'unitats' && parts.length >= 3 ? parts[1].match(re) : null);
  if (m) return [m[1], m[2]].filter(Boolean).map(Number);
  return UNIDADES_SIN_PREFIJO[name.replace(/\.[^.]+$/, '')] ?? [];
}

/** relPath is relative to the subject dir (e.g. `unitats/ud01-x/a.html`). */
export function isPublishable(relPath) {
  const p = relPath.split('\\').join('/');
  return PUBLISHABLE_DIRS.has(p.split('/')[0]) && !FORBIDDEN.some((re) => re.test(p));
}

export function guiaTipo(fileName) {
  if (PROFESSOR_RE.test(posix(fileName))) return 'guia'; // CJD: unitats/saNN-<slug>/professor.md is the SA's teacher guide
  const m = fileName.match(GUIA_RE);
  return m ? (m[1] === 'GUIA' ? 'guia' : 'solucionario') : null;
}

/**
 * File stem without -GUIA/-SOLUCIONARI. Under `unitats/saNN-<slug>/` a stem without ud/sa prefix gets `saNN-`
 * (CJD repeats names across SA); `professor.md` is `saNN-guia-docente`. Eco ids are unchanged.
 */
export function materialId(fileName) {
  const p = posix(fileName);
  const prof = p.match(PROFESSOR_RE);
  if (prof) return `sa${prof[1]}-guia-docente`;
  const id = path.posix.basename(p).replace(/-(GUIA|SOLUCIONARI)(?=\.md$)/, '').replace(/\.[^.]+$/, '');
  const dir = p.split('/')[0] === 'unitats' && p.split('/')[1]?.match(/^sa(\d+)-/);
  return dir && !/^(ud|sa)\d/.test(id) ? `sa${dir[1]}-${id}` : id;
}

export function groupMaterials(relPaths) {
  const groups = new Map();
  for (const rel of relPaths) {
    const ext = path.posix.extname(rel).toLowerCase();
    const kind = guiaTipo(rel) ? 'guia' : ext === '.html' ? 'html' : ext === '.pdf' ? 'pdf' : null;
    if (!kind) continue;
    const id = materialId(rel);
    if (!groups.has(id)) groups.set(id, { guias: [], unidades: unidadesDe(rel) });
    const g = groups.get(id);
    const clash = kind === 'guia' ? g.guias.find((o) => guiaTipo(o) === guiaTipo(rel)) : g[kind];
    if (clash) throw new Error(`Material id collision "${id}": ${clash} and ${rel}`);
    if (kind === 'guia') g.guias.push(rel);
    else g[kind] = rel;
  }
  return new Map([...groups].map(([id, g]) => [id, { ...(g.html && { html: g.html }), ...(g.pdf && { pdf: g.pdf }), guias: g.guias.sort(), unidades: g.unidades }]));
}

// Git mode reads HEAD (list and content), so only committed work is imported.
const readSource = (dir, rel, noGit) =>
  noGit
    ? fs.readFileSync(path.join(dir, rel))
    : execFileSync('git', ['-C', dir, 'show', `HEAD:./${rel}`], { maxBuffer: 1 << 28 });

function listFiles(dir, noGit) {
  if (!noGit) {
    return execFileSync('git', ['-C', dir, 'ls-tree', '-r', '-z', '--name-only', 'HEAD'], { encoding: 'utf8' }).split('\0').filter(Boolean);
  }
  const walk = (d, pre) =>
    fs.readdirSync(d, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(path.join(d, e.name), `${pre}${e.name}/`) : [`${pre}${e.name}`],
    );
  return walk(dir, '');
}

const firstHeading = (body) => body.match(/^# +(.+?)\s*$/m)?.[1];

function guideFile(asig, id, tipo, text) {
  let body = text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '').replace(/^\s+/, '');
  const title = firstHeading(body) ?? id;
  // The page renders the title as <h1>: drop the leading heading so it is not shown twice.
  body = body.replace(/^# +.*\r?\n(\s*\r?\n)*/, '');
  const stem = `${id}-${tipo}.ca`;
  const fm = [
    '---',
    `asignatura: ${asig}`,
    `material: ${id}`,
    `title: ${JSON.stringify(title)}`,
    `tipo: ${tipo}`,
    'lang: ca',
    'estado: publicado',
    `slug: "asignaturas/${asig}/situaciones/guias/${stem}"`,
    '---',
    '',
  ].join('\n');
  return `${fm}\n${body}`;
}

const esTwinOf = (target) => target.replace(/\.ca\.(?=[^.]+$)/, '.');
const sortKeys = (o) => Object.fromEntries(Object.keys(o).sort().map((k) => [k, o[k]]));

/** Import tracked, publishable CA files from docencia into the web layout. Never writes ES files. */
export function importDocencia({ sourceDir, outDir, noGit = false, prune = false }) {
  const report = { nuevos: [], cambiados: [], sinCambios: 0, restaurados: [], traduccionPendiente: [], eliminados: [] };
  const files = listFiles(sourceDir, noGit);

  for (const [materia, asig] of Object.entries(MATERIAS)) {
    const prefix = `${materia}/`;
    const rels = files.filter((f) => f.startsWith(prefix)).map((f) => f.slice(prefix.length)).filter(isPublishable);
    const manifestPath = path.join(outDir, 'src/content/asignaturas', asig, 'situaciones/_import.json');
    const old = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : {};
    const next = {};

    const write = (target, data) => {
      const abs = path.join(outDir, target);
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, data);
    };

    for (const [id, g] of groupMaterials(rels)) {
      const items = [];
      if (g.html) items.push([g.html, `public/situaciones/${asig}/${id}.ca.html`]);
      if (g.pdf) items.push([g.pdf, `public/downloads/situaciones/${asig}/${id}.ca.pdf`]);
      for (const gu of g.guias) {
        const tipo = guiaTipo(gu);
        items.push([gu, `src/content/asignaturas/${asig}/situaciones/guias/${id}-${tipo}.ca.md`, tipo]);
      }
      for (const [rel, target, tipo] of items) {
        const key = prefix + rel;
        const buf = readSource(sourceDir, key, noGit);
        const hash = sha256(buf); // hash of source bytes (guides get frontmatter added on copy)
        const prev = old[key];
        const unchanged = prev?.sha256 === hash && fs.existsSync(path.join(outDir, target));
        // Targets are anonymised in place after import: never overwrite an unchanged one.
        if (!unchanged) write(target, tipo ? guideFile(asig, id, tipo, buf.toString('utf8')) : buf);
        next[key] = { sha256: hash, targets: [target], esHashOfSource: prev?.esHashOfSource ?? null };
        if (!prev) report.nuevos.push(key);
        else if (prev.sha256 !== hash) report.cambiados.push(key);
        else if (unchanged) report.sinCambios++;
        else report.restaurados.push(target); // missing on disk, rewritten from raw source: needs re-anonymising
        const esTwin = esTwinOf(target);
        if (!fs.existsSync(path.join(outDir, esTwin)) || next[key].esHashOfSource !== hash) {
          report.traduccionPendiente.push(target);
        }
      }
    }
    for (const key of Object.keys(old).sort()) {
      if (next[key]) continue;
      const targets = [...old[key].targets].sort();
      const esTwins = targets.map(esTwinOf).filter((t) => fs.existsSync(path.join(outDir, t)));
      report.eliminados.push({ source: key, targets, esTwins });
      if (!prune) next[key] = old[key]; // keep reporting until pruned
      if (prune) {
        for (const t of [...targets, ...esTwins]) {
          if (!PRUNABLE.some((p) => t.split('\\').join('/').startsWith(p))) throw new Error(`Refusing to prune outside the import layout: ${t}`);
        }
        for (const t of [...targets, ...esTwins]) fs.rmSync(path.join(outDir, t), { force: true });
      }
    }
    fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
    fs.writeFileSync(manifestPath, JSON.stringify(sortKeys(next), null, 2) + '\n');
  }
  report.restaurados.sort();
  return report;
}
