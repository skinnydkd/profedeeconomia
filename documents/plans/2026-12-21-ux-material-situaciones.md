# UX: el camí del professorat fins al material de les situacions

Data: 2026-12-21. Origen: auditoria UX del 2026-12-19 (scratchpad de la sessió). Abast triat per Pau: «Camí al material»; solucionaris «públics però amagats». Sense renomenar URLs ni fer el pack únic de l'alumnat.

Branca nova des de `feat/situaciones-import-all-2026-12-19` (necessita els materials nous per a provar-ho); PR contra `main` després de fusionar la #409. Un sol merge = un build.

## Canvis

1. **Pàgina de la SA** (`src/pages/[asignatura]/situaciones/[slug].astro`)
   - Línia de resum sota el títol: «9 sesiones · 12 materiales · Unidades 3 y 4».
   - Ordre nou: títol → resum → guia docent de la SA → repte → **Secuencia amb el material** → producte final → rúbrica dins `<details>` (plegada) → llibre → web. El primer material passa de ~2 300 px a menys d'una pantalla a 375 px.
   - SA sense material: bloc «Material en preparación» amb els enllaços de «También en la web» i del llibre, en lloc d'una seqüència sense cap botó.
2. **Fila de cada material**
   - Segona línia amb l'ús, calculada del PDF i no escrita a mà: «Para imprimir · A4, 2 hojas (doble cara)», «Para proyectar (16:9)» o «En pantalla (interactivo)» quan només hi ha HTML.
   - Botons: «Ver en pantalla», «Descargar PDF», «Guía docente»/«Solucionario», amb `aria-label` que inclou el títol del material. Àrea de toc més gran.
   - Dades: un script (`scripts/situaciones-pdf-meta.mjs`, executat a `prebuild`) llig cada PDF (pàgines i mida) i escriu `src/data/situaciones-pdf-meta.json`. Funció pura `usoDeMaterial()` a `src/lib/situaciones.ts` amb test.
3. **Índex de situacions i targetes del hub**: «N materiales» o «Material en preparación» i «Unidades X-Y» a cada situació, perquè es puga triar pel tema.
4. **Unitat del llibre** (`libro/[unidad].astro`): enllaç «Situación de aprendizaje NN: títol» a les SA que usen eixa unitat (`unidades_libro`).
5. **Guies i solucionaris** (`[slug]/[guia].astro`): `noindex` (ja els trau de la cerca interna), fora del sitemap, i avís a dalt «Solo para el profesorado: no lo compartáis con el alumnado».
6. **Materials HTML** (`public/situaciones/**`): un pas de `postbuild` sobre `dist/` hi afig una barra de pantalla (s'amaga en imprimir) amb «Imprimir · Volver a la situación · Versión en valenciano/castellano» i `print-color-adjust: exact`. No es toquen els fitxers font ni l'importador.
7. **PDFs a Blob**: `upload-pdfs` puja els de `downloads/situaciones/` amb `cacheControlMaxAge: 3600`, perquè una fitxa corregida no tarde 30 dies a arribar. Cal tornar a pujar-los una vegada.

## Fora d'abast (per a més avant)
Durada per material (no hi ha la dada de manera fiable), noms de PDF en castellà amb prefix d'assignatura, `?download=1`, pack únic de l'alumnat, materials HTML responsius a 375 px, filtre «per a imprimir demà».

## Verificació
Tests de `usoDeMaterial` i del script de metadades; `npm test`, `npm run check`, `npm run build`; navegador a 375, 768 i 1440 px (SA amb material, SA sense material, guia, material HTML amb la barra, impressió en PDF sense la barra); revisió final per un subagent sense context.
