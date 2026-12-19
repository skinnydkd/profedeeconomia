# Importar docencia: segona tanda (EDMN 2BACH i CJD) + lot Eco de desembre

*2026-12-19 · estat: pendent d'aprovació de Pau*

Continua el disseny `docs/superpowers/specs/2026-10-22-situaciones-aprendizaje-design.md`
(l'abast «Después: EDMN 2BACH (12 SA) y CJD (14 SA)» ja hi era aprovat) i el runbook
`.claude/skills/importar-docencia/SKILL.md`.

## 1. Lot Eco (en curs, runbook sense canvis)

- 4ESO: UD3 i UD4 noves; UD1-UD2 tornades a importar (canvis a docencia).
- 1BACH: UD3, UD4, UD5 (flipped de mercats), UD10 (cas SVB). `ud01-02-concurs` passa a `ud01-02-concurs-1bach`.
- **Exclòs**: `ud03-bateria-examen` («Vint exercicis per a l'examen»): massa a prop d'un examen real.
  Afegit `-bateria-examen` a `filePatterns` de `src/lib/situaciones-forbidden.json`.

## 2. Importador: dues matèries noves

`scripts/lib/docencia.mjs` (amb tests a `scripts/lib/docencia.test.mjs`, TDD):

- `MATERIAS` += `edmn-2bat → edmn-2bach`, `cultura-juridica-1bat → cjd-bach`.
- `unidadesDe` accepta el prefix `sa` a més de `ud` (`sa02-x`, carpeta `unitats/sa07-.../`).
- CJD guarda els fitxers dins `unitats/saNN-nom/` **sense prefix** i amb noms repetits entre SA
  (`apunts`, `fitxa-debat`, `projeccio-sessio-1`...). Id = `saNN-<nom>` quan el fitxer no porta prefix,
  per a evitar col·lisions.
- Exclusions noves a `filePatterns`:
  - carpetes `_*` (`_motllo`, `_material-base`) i `sessio-00-presentacio` (normes del centre);
  - EDMN `control*`, `examen-*` (amb `-RESOLUCIO`/`-bn`/`-MOSTRA`) i CJD `avaluacio/prova-1a-avaluacio/`
    i `avaluacio/cas-integrador-*` (prova individual de 55 min que puntua): regla «no publicar exàmens».
- Respostes en HTML (`-solucions.html`, `-MODEL.html`): material propi amb `tipo: solucionario`,
  enllaçat al seu material base a la SA.

## 3. Les 26 SA noves

- `src/content/asignaturas/{edmn-2bach,cjd-bach}/situaciones/NN-<slug>.mdx` + `.ca.mdx`, mateix esquema
  que Eco. Font: `programacio-aula-12sa.md` (EDMN; el `programacio-aula.md` de 15 UD és de l'editorial,
  no s'usa) i `programacio-aula.md` (CJD), més `professor.md` de cada SA de CJD per a la seqüència.
- `orden` = ordre de classe (EDMN no va en ordre numèric: SA5 abans que SA4, SA8-9 abans que SA7).
- La rúbrica: la que ja existeix a `avaluacio/rubriques/` (CJD R1-R4) en compte d'inventar-la.
- La secció `situaciones` deixa d'estar oculta a EDMN i CJD (test de seccions buides).

## 4. Materials

Mateix flux (anonimitzar → traduir ES → PDF → cablejar). Volum aproximat: EDMN ~20 materials,
CJD ~120 (SA1, 2, 4, 5, 7, 14 amb molt material; la resta, només la guia).

## Decisions que necessite de Pau

1. **`professor.md` de CJD** (guia docent de cada SA, «conté la solució»): publicar-la com a guia
   docent de la SA (cal un camp nou a l'esquema) o deixar-la privada i usar-la només com a font.
   Proposta: publicar-la; és el que més estalvia preparació a un altre professor.
2. **Bateries PAU d'EDMN** (`bateria-*-pau-*.pdf`): només existeixen en PDF (el `.docx` no s'importa),
   així que la versió castellana s'hauria de refer des del docx. Proposta: deixar-les fora d'esta tanda;
   la web ja té la secció `ebau`.
3. **One-pagers d'EDMN** (PDF sense HTML): mateix problema. Proposta: igual que 2.

## Troceig

- PR 1: lot Eco (punt 1).
- PR 2: importador + 26 SA (sense materials) + materials EDMN.
- PR 3: materials CJD (el gros).
- Auditoria UX: informe a banda; les correccions que en surten, en PR pròpia després de triar-les.
