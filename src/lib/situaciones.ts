import forbidden from './situaciones-forbidden.json';
import { pickLocalizedEntry } from '@/i18n/content-locale';
import type { Locale } from '@/i18n/locale';

// Pure helpers only: src/content.config.ts imports this file, so it must stay
// free of `astro:content`. Collection loaders live in situaciones-sources.ts.

export const TIPOS_MATERIAL = [
  'caso',
  'ficha',
  'dossier',
  'ejercicios',
  'apuntes',
  'resumen',
  'dinamica',
  'concurso',
  'repaso',
  'cuestionario',
  'control',
  'simulacro',
  'examen',
  'otro',
] as const;

const stem = (id: string) =>
  id
    .split('/')
    .pop()
    ?.replace(/\.mdx?$/, '')
    .replace(/\.ca$/, '') ?? id;

/** Slug of a situación (same id → slug rule as retos). */
export const situacionSlug = (entry: { id: string }): string => stem(entry.id);

/** Slug of a guía / solucionario, e.g. `ud01-cas-concorde-guia`. */
// File `saNN-guia-docente-guia` (material id + `-guia`) is served as `saNN-guia-docente`.
export const guiaSlug = (entry: { id: string }): string => stem(entry.id).replace(/-guia-docente-guia$/, '-guia-docente');

const suffix = (locale: Locale) => (locale === 'ca' ? '.ca' : '');

export const materialHtmlHref = (asig: string, id: string, locale: Locale): string =>
  `/situaciones/${asig}/${id}${suffix(locale)}.html`;

export const materialPdfHref = (asig: string, id: string, locale: Locale): string =>
  `/downloads/situaciones/${asig}/${id}${suffix(locale)}.pdf`;

type WithMateriales<M> = { materiales: M[] };

/** Materials a step lists, in the step's order; unknown ids are skipped. */
export function materialesDePaso<M extends { id: string }>(
  sa: WithMateriales<M>,
  paso: { materiales: string[] },
): M[] {
  return paso.materiales.flatMap((id) => sa.materiales.filter((m) => m.id === id));
}

/** Materials no step references. */
export function materialesSueltos<M extends { id: string }>(
  sa: WithMateriales<M> & { secuencia: { materiales: string[] }[] },
): M[] {
  const used = new Set(sa.secuencia.flatMap((p) => p.materiales));
  return sa.materiales.filter((m) => !used.has(m.id));
}

type GuiaLike = {
  id: string;
  data: { asignatura: string; material: string; tipo: string; lang: string; estado: string };
};

/** Published guías of one material: ES entries swapped to CA, guia before solucionario. */
export function selectGuias<T extends GuiaLike>(
  all: T[],
  asignatura: string,
  materialId: string,
  locale: Locale,
): T[] {
  const published = all.filter((e) => e.data.estado === 'publicado');
  const ca = new Map(published.filter((e) => e.data.lang === 'ca').map((e) => [e.id, e]));
  return published
    .filter((e) => e.data.lang === 'es' && e.data.asignatura === asignatura && e.data.material === materialId)
    .sort((a, b) => Number(a.data.tipo === 'solucionario') - Number(b.data.tipo === 'solucionario'))
    .map((e) => pickLocalizedEntry(e, ca, locale));
}

/** Identifiers that must never appear in published situaciones files. */
export const FORBIDDEN: readonly string[] = forbidden.strings;

const NEVER_PUBLISHED = forbidden.filePatterns.map((p) => new RegExp(p, 'i'));

/** Forbidden strings found in `text` (case-insensitive). */
export function findForbidden(text: string): string[] {
  const t = text.normalize('NFC').toLowerCase();
  return FORBIDDEN.filter((s) => t.includes(s.toLowerCase()));
}

/** True when a file name/path matches a never-published pattern. */
export function isNeverPublished(fileName: string): boolean {
  return NEVER_PUBLISHED.some((r) => r.test(fileName));
}

export type PdfMeta = Record<string, { pages: number; ratio: number }>;
export type UsoMaterial =
  | { uso: 'imprimir'; paginas: number; hojas: number; papel: 'a4' | 'a4-apaisado' | null }
  | { uso: 'proyectar'; paginas: number }
  | { uso: 'pantalla' }
  | null;

// A4 is 1:1.414; anything else (Letter 0.77…) is not labelled.
const papelDe = (r: number) => (Math.abs(r - 0.707) < 0.01 ? 'a4' : Math.abs(r - 1.414) < 0.01 ? 'a4-apaisado' : null);

/** What a teacher does with a material, read from its PDF (16:9 slides → project; else print). */
export function usoDeMaterial(
  asig: string,
  m: { id: string; html: boolean; pdf: boolean },
  locale: Locale,
  meta: PdfMeta,
): UsoMaterial {
  const pdf = m.pdf ? meta[`${asig}/${m.id}${suffix(locale)}.pdf`] : undefined;
  if (pdf) {
    return pdf.ratio > 1.6
      ? { uso: 'proyectar', paginas: pdf.pages }
      : { uso: 'imprimir', paginas: pdf.pages, hojas: Math.ceil(pdf.pages / 2), papel: papelDe(pdf.ratio) };
  }
  return m.html && !m.pdf ? { uso: 'pantalla' } : null;
}

/** One-line label for lists: «Unidades 3 y 4 · 8 materiales» or «… · Material en preparación». */
export function etiquetaSituacion(d: { unidades_libro: number[]; materiales: unknown[] }, locale: Locale): string {
  const es = locale === 'es';
  const u = [...d.unidades_libro].sort((x, y) => x - y);
  const lista = u.length > 1 ? `${u.slice(0, -1).join(', ')} ${es ? 'y' : 'i'} ${u.at(-1)}` : String(u[0] ?? '');
  const unidades = u.length ? `${es ? (u.length > 1 ? 'Unidades' : 'Unidad') : u.length > 1 ? 'Unitats' : 'Unitat'} ${lista}` : '';
  const n = d.materiales.length;
  const mats = n
    ? `${n} ${es ? (n === 1 ? 'material' : 'materiales') : n === 1 ? 'material' : 'materials'}`
    : es ? 'Material en preparación' : 'Material en preparació';
  return [unidades, mats].filter(Boolean).join(' · ');
}
