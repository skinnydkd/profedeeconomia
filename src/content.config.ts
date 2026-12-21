import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';
import { ASIGNATURA_SLUGS } from './lib/asignaturas';
import { ACTIVIDAD_TIPOS } from './lib/actividades';
import { FAMILIA_SLUGS } from './lib/dinamicas';
import { FAMILIA_DEBATE_SLUGS } from './lib/debates';
import { MATERIA_SLUGS } from './lib/proyectos';
import { BLOQUE_SLUGS } from './lib/olimpiada';
import { TIPOS_MATERIAL } from './lib/situaciones';
import { preguntaSchema } from './lib/preguntas-schema';

const LANGS = ['es', 'ca'] as const;
// `estado` has no default anywhere: a file that forgets it used to become a
// silent `borrador`, and two finished GPE activities vanished from the site.
const ESTADOS = ['borrador', 'revision', 'publicado'] as const;

/* =========================================================
   asignaturas/{slug}/libro/{numero}-{slug}.{md,mdx}
   The single source of truth for each unit. From this MDX
   the website page, the book PDF and the slide deck PDF are
   all derived.
   ========================================================= */
const libro = defineCollection({
  loader: glob({
    pattern: 'asignaturas/*/libro/**/*.{md,mdx}',
    base: './src/content',
  }),
  schema: z.object({
    asignatura: z.enum(ASIGNATURA_SLUGS),
    unidad: z.number().int().min(1),
    title: z.string(),
    /**
     * Optional search-facing `<title>` override. Set it when the page's own
     * `title` is written for the classroom but the query behind the page is
     * phrased differently, or when the topic needs an "and here's what you
     * get" hook that an AI Overview cannot supply (an exercise, a printable
     * sheet, a calculator). Falls back to `title`.
     * See docs/seo-estrategia-2026.md §5.3.
     */
    seoTitle: z.string().optional(),
    /**
     * Optional raster image (path under /public) for og:image and the Article
     * JSON-LD. Only needed to override the default: the capture of the unit's
     * first diagram that scripts/build-esquemas.mjs writes to
     * /esquemas/<asignatura>/<unidad>[.ca].png. See seo-estrategia §5.11.
     */
    imagen: z.string().optional(),
    lema: z.string().optional(),
    lang: z.enum(LANGS).default('es'),
    estado: z.enum(ESTADOS),
    objetivos: z.array(z.string()).min(1),
    conceptos_clave: z.array(z.string()).default([]),
    duracion: z.string().optional(),
    bloque: z.string().optional(),
    sabers: z.array(z.string()).default([]),
    publicado_en: z.coerce.date().optional(),
    /** Last meaningful content revision → schema.org `dateModified` (freshness
     *  signal for AI/search). Falls back to `publicado_en` when absent. */
    actualizado_en: z.coerce.date().optional(),
  }),
});

/* =========================================================
   actividades / tests / recursos — same shape, different folder
   ========================================================= */
const actividades = defineCollection({
  loader: glob({
    pattern: 'asignaturas/*/actividades/**/*.{md,mdx}',
    base: './src/content',
  }),
  schema: z.object({
    asignatura: z.enum(ASIGNATURA_SLUGS),
    unidad_relacionada: z.number().int().min(1),
    title: z.string(),
    seoTitle: z.string().optional(),
    /** Activity family. The first five are the classic ones; the rest were
     *  added so a unit can mix formats: data research (INE, BdE…), a press
     *  piece to analyse, a chart or table to read, a short classroom game and
     *  a creative deliverable (infographic, podcast, concept map…). */
    tipo: z.enum(ACTIVIDAD_TIPOS),
    /** Short summary shown on the card grid. */
    descripcion: z.string(),
    duracion: z.string().optional(),
    /** Optional list of materials the teacher needs to prepare. */
    materiales: z.array(z.string()).default([]),
    /** "individual" / "parejas" / "grupos pequeños (3-5)" / "grupo clase". */
    agrupacion: z.string().optional(),
    /** LOMLOE key competences worked, by code: CCL, CP, STEM, CD, CPSAA, CC, CE, CCEC. */
    competencias_clave: z.array(z.string()).default([]),
    /** Subject-specific competences (ESO/Bach: "CE1", "CE3"…) or learning
     *  outcomes for FP ("RA1", "RA3"…), as worked by the activity. */
    competencias_especificas: z.array(z.string()).default([]),
    /** LOMLOE saberes básicos worked, by code (e.g. "A.1", "B.2"). If empty,
     *  derived from the libro unit (unidad_relacionada) at render time. */
    sabers: z.array(z.string()).default([]),
    /** Worked solution steps for `tipo: ejercicio`. Shown in the teacher edition
     *  of the cuaderno only. Each item may contain inline HTML/markup. */
    solucion: z.array(z.string()).default([]),
    /** Rubric the activity hands out, four levels per criterion (same shape as situaciones). */
    rubrica: z
      .array(z.object({ criterio: z.string(), niveles: z.array(z.string()).length(4) }))
      .default([]),
    /** True if the activity mirrors an EBAU/PAU exam exercise (only meaningful
     *  for 2.º Bach subjects with EBAU, e.g. EDMN). Shows an "EBAU" badge. */
    ebau: z.boolean().default(false),
    lang: z.enum(LANGS).default('es'),
    estado: z.enum(ESTADOS),
  }),
});

const tests = defineCollection({
  loader: glob({
    pattern: 'asignaturas/*/tests/**/*.{md,mdx}',
    base: './src/content',
  }),
  schema: z.object({
    asignatura: z.enum(ASIGNATURA_SLUGS),
    unidad_relacionada: z.number().int().min(1),
    title: z.string(),
    duracion_estimada: z.string().optional(),
    lang: z.enum(LANGS).default('es'),
    estado: z.enum(ESTADOS),
    preguntas: z.array(preguntaSchema).min(1),
  }),
});

const retos = defineCollection({
  loader: glob({ pattern: 'asignaturas/*/retos/**/*.{md,mdx}', base: './src/content' }),
  schema: z.object({
    asignatura: z.enum(ASIGNATURA_SLUGS),
    competencia: z.string(),
    unidad_relacionada: z.number().int().min(1).optional(),
    title: z.string(),
    descripcion: z.string(),
    duracion: z.string().optional(),
    competencias_clave: z.array(z.string()).default([]),
    lang: z.enum(LANGS).default('es'),
    estado: z.enum(ESTADOS),
  }),
});

/* asignaturas/{slug}/situaciones/{id}.md — top level only; guias/ is its own collection */
const situaciones = defineCollection({
  loader: glob({ pattern: 'asignaturas/*/situaciones/*.{md,mdx}', base: './src/content' }),
  schema: z.object({
    asignatura: z.enum(ASIGNATURA_SLUGS),
    orden: z.number().int().min(1),
    title: z.string(),
    reto: z.string(),
    producto_final: z.string(),
    sesiones: z.number().int().optional(),
    unidades_libro: z.array(z.number().int()).default([]),
    rubrica: z
      .array(z.object({ criterio: z.string(), niveles: z.array(z.string()).length(4) }))
      .default([]),
    secuencia: z
      .array(
        z.object({
          titulo: z.string(),
          descripcion: z.string(),
          materiales: z.array(z.string()).default([]),
        }),
      )
      .default([]),
    materiales: z
      .array(
        z.object({
          id: z.string(),
          titulo: z.string(),
          tipo: z.enum(TIPOS_MATERIAL),
          html: z.boolean().default(false),
          pdf: z.boolean().default(false),
          /** True when the material has at least one guía or solucionario. */
          guia: z.boolean().default(false),
        }),
      )
      .default([]),
    /** Id of the guía (guias-sa `material`) that is the teacher guide of the whole situación, e.g. `sa01-guia-docente`. */
    guia_docente: z.string().optional(),
    piezas: z.array(z.object({ href: z.string(), label: z.string() })).default([]),
    lang: z.enum(LANGS).default('es'),
    estado: z.enum(ESTADOS),
  }),
});

/* asignaturas/{slug}/situaciones/guias/{material}-{guia|solucionario}.md */
const guiasSa = defineCollection({
  loader: glob({ pattern: 'asignaturas/*/situaciones/guias/*.md', base: './src/content' }),
  schema: z.object({
    asignatura: z.enum(ASIGNATURA_SLUGS),
    /** Id of the material (in the situación's `materiales`, or its `guia_docente`) this guide belongs to. */
    material: z.string(),
    title: z.string(),
    tipo: z.enum(['guia', 'solucionario']),
    lang: z.enum(LANGS).default('es'),
    estado: z.enum(ESTADOS),
  }),
});

const recursos = defineCollection({
  loader: glob({
    pattern: 'asignaturas/*/recursos/**/*.{md,mdx}',
    base: './src/content',
  }),
  schema: z.object({
    asignatura: z.enum(ASIGNATURA_SLUGS),
    unidad_relacionada: z.number().int().min(1).optional(),
    title: z.string(),
    seoTitle: z.string().optional(),
    descripcion: z.string(),
    tipo: z.enum(['simulador', 'calculadora', 'plantilla', 'visualizacion']),
    /**
     * Identifier of the Preact component to render inside the resource page.
     * The dispatch happens in `src/pages/[asignatura]/recursos/[slug].astro`.
     * Add new identifiers there as new components ship.
     */
    componente: z
      .enum(['PuntoMuerto', 'VANTIR', 'Ratios', 'ADASSimulator', 'InteresCompuesto', 'NominaESO', 'Presupuesto503020', 'BuscadorItinerarios', 'GeneradorCVEuropass', 'DCF', 'RatiosBenchmark', 'Elasticidad', 'MultiplicadorGasto', 'IRPFDeclaracion', 'CocheVsAlternativa', 'RIASEC', 'PresupuestoUni', 'Productividad', 'EquilibrioMercado', 'DAFO', 'CanvasBM', 'BCG', 'TasasEPA', 'MatrizDecision', 'FPP', 'Externalidad', 'MultiplicadorBancario', 'VentajaComparativa', 'CuentaResultados', 'CosteContratacion', 'MarketingCliente', 'Tesoreria', 'TamanoMercado', 'CompraInteligente', 'EmbudoValidacion', 'Semana168', 'PIBReal', 'FormaJuridica', 'ClasificaEmpresa', 'ObjetivosSMART', 'HuellaDigital', 'RolesEquipo', 'AfirmacionSostenible', 'Scamper', 'EvaluacionRiesgos', 'MapaEmpatia', 'Progresividad', 'Karasek', 'MisionVision', 'Automatizacion'])
      .optional(),
    /** External URL for resources hosted elsewhere; ignored when componente is set. */
    url_interactivo: z.string().optional(),
    lang: z.enum(LANGS).default('es'),
    estado: z.enum(ESTADOS),
  }),
});

/* =========================================================
   asignaturas/{slug}/actividades-dinamicas/{numero}-{slug}.mdx
   Decision-tree simulators. The MDX body must contain exactly one
   ```json … ``` fenced block whose content is parsed by
   src/components/actividades/parse-tree.ts.
   ========================================================= */
const actividadesDinamicas = defineCollection({
  loader: glob({
    pattern: 'asignaturas/*/actividades-dinamicas/**/*.{md,mdx}',
    base: './src/content',
  }),
  schema: z.object({
    asignatura: z.enum(ASIGNATURA_SLUGS),
    unidad_relacionada: z.number().int().min(1),
    title: z.string(),
    tipo: z.enum(['arbol-decisiones']),
    componente: z.enum(['ArbolDecisiones']),
    duracion: z.string().optional(),
    descripcion: z.string().optional(),
    competencias_clave: z.array(z.string()).default([]),
    competencias_especificas: z.array(z.string()).default([]),
    lang: z.enum(LANGS).default('es'),
    estado: z.enum(ESTADOS),
    publicado_en: z.coerce.date().optional(),
  }),
});

/* =========================================================
   programacion — una programación didáctica por asignatura
   ========================================================= */
const programacion = defineCollection({
  loader: glob({
    pattern: 'asignaturas/*/programacion/**/*.{md,mdx}',
    base: './src/content',
  }),
  schema: z.object({
    asignatura: z.enum(ASIGNATURA_SLUGS),
    title: z.string(),
    /** Short summary shown on the hub card / hero. */
    descripcion: z.string(),
    /** Reference horizon: lectivas/semana and número de evaluaciones. */
    horas_semanales: z.number().optional(),
    num_evaluaciones: z.number().int().min(1).default(3),
    lang: z.enum(LANGS).default('es'),
    estado: z.enum(ESTADOS),
  }),
});

/* =========================================================
   ebau — cuadernos de preparación de la prueba de acceso (PAU/EBAU).
   Varias secciones ordenadas por asignatura; de momento solo EDMN 2BACH (CV).
   ========================================================= */
const ebau = defineCollection({
  loader: glob({
    pattern: 'asignaturas/*/ebau/**/*.{md,mdx}',
    base: './src/content',
  }),
  schema: z.object({
    asignatura: z.enum(ASIGNATURA_SLUGS),
    orden: z.number().int().min(0),
    title: z.string(),
    /** Comunidad autónoma de referencia de la prueba. */
    comunidad: z.string().default('Comunitat Valenciana'),
    /** The solved-problem families (`ebauProblemas`) are listed after this section. */
    incluye_problemas: z.boolean().default(false),
    lang: z.enum(LANGS).default('es'),
    estado: z.enum(ESTADOS),
  }),
});

/* =========================================================
   ebauProblemas — one page per solved-problem family of the EBAU
   notebook (/[asignatura]/ebau/[slug]/). Interleaved into the
   notebook with src/lib/ebau.ts.
   ========================================================= */
const ebauProblemas = defineCollection({
  loader: glob({
    pattern: 'asignaturas/*/ebau-problemas/*.{md,mdx}',
    base: './src/content',
  }),
  schema: z.object({
    asignatura: z.enum(ASIGNATURA_SLUGS),
    orden: z.number().int().min(0),
    title: z.string(),
    seoTitle: z.string().optional(),
    descripcion: z.string(),
    unidad_relacionada: z.number().int().min(1),
    /** Slug of the recurso holding this family's calculator, e.g. 'calculadora-punto-muerto'. */
    calculadora: z.string().optional(),
    lang: z.enum(LANGS).default('es'),
    estado: z.enum(ESTADOS),
  }),
});

/* =========================================================
   proyecto — cuaderno de proyecto guiado por fases. Mismo
   patrón que `ebau`: varias secciones ordenadas por asignatura.
   De momento solo lo usa GPE (gpe-bach).
   ========================================================= */
const proyecto = defineCollection({
  loader: glob({
    pattern: 'asignaturas/*/proyecto/**/*.{md,mdx}',
    base: './src/content',
  }),
  schema: z.object({
    asignatura: z.enum(ASIGNATURA_SLUGS),
    orden: z.number().int().min(0),
    title: z.string(),
    /** Etiqueta de la fase del proyecto ("Fase 1 — Idea y oportunidad"). */
    fase: z.string().optional(),
    /** Duración estimada de la fase ("2-3 sesiones"). */
    duracion: z.string().optional(),
    /** Descripción de una línea del entregable de la fase. */
    entregable: z.string().optional(),
    /** Competencia específica trabajada ("CE1"). */
    competencia_especifica: z.string().optional(),
    /** Bloques de saberes del Decret 108/2022 trabajados en la fase. */
    saberes: z.array(z.string()).default([]),
    /** Puentes a unidades del libro (alimenta «Para el aula» vía índice inverso). */
    unidades_relacionadas: z
      .array(
        z.object({
          asignatura: z.enum(ASIGNATURA_SLUGS),
          unidad: z.number().int().min(1),
          nota: z.string().optional(),
        })
      )
      .default([]),
    /** Contenido del cuaderno del alumno para esta fase (web + PDF, fuente única). */
    cuaderno: z
      .object({
        tarea: z.string(),
        reflexion: z.string(),
        orientacion_docente: z.string().optional(),
        plantilla: z.object({
          tipo: z.enum(['canvas-bm', '4p', 'punto-muerto', 'procesos', 'pitch', 'tabla']),
          columnas: z.array(z.string()).optional(),
          filas: z.number().int().optional(),
        }),
      })
      .optional(),
    lang: z.enum(LANGS).default('es'),
    estado: z.enum(ESTADOS),
  }),
});

/* =========================================================
   emprendimiento/proyecto — «De cero a empresa».
   Transversal entrepreneurship project. One MDX per phase,
   NOT tied to any asignatura. Source of truth for the phase
   pages and the project workbook PDF.
   ========================================================= */
const proyectoTransversal = defineCollection({
  loader: glob({
    pattern: 'emprendimiento/proyecto/**/*.{md,mdx}',
    base: './src/content',
  }),
  schema: z.object({
    /** Phase number; also the route param (zero-padded) and sort key. */
    fase: z.number().int().min(1),
    title: z.string(),
    /** Display label, e.g. "Fase 1 — Detecta". */
    fase_label: z.string(),
    /** Core lean phase (true) vs. deepening phase for Batx/FP (false). */
    nucleo: z.boolean().default(true),
    nivel: z.enum(['todos', 'eso', 'bach-fp']).default('todos'),
    /** Brave optional tier (the ★ "venta real" phase). Excluded from numbered itineraries. */
    valiente: z.boolean().default(false),
    duracion: z.string(),
    /** One-line description of the deliverable produced in this phase. */
    entregable: z.string(),
    /** Bridges to specific units of each asignatura. */
    unidades_relacionadas: z
      .array(
        z.object({
          asignatura: z.enum(ASIGNATURA_SLUGS),
          unidad: z.number().int().min(1),
          nota: z.string().optional(),
        })
      )
      .default([]),
    competencias_clave: z.array(z.string()).default([]),
    competencias_especificas: z.array(z.string()).default([]),
    /** Student-workbook content for this phase, rendered identically on the web
     *  phase page and in the printable cuaderno PDF (single source). */
    cuaderno: z
      .object({
        tarea: z.string(),
        reflexion: z.string(),
        orientacion_docente: z.string().optional(),
        plantilla: z.object({
          tipo: z.enum(['canvas-bm', '4p', 'punto-muerto', 'procesos', 'pitch', 'tabla']),
          columnas: z.array(z.string()).optional(),
          filas: z.number().int().optional(),
        }),
      })
      .optional(),
    lang: z.enum(LANGS).default('es'),
    estado: z.enum(ESTADOS),
  }),
});

/* =========================================================
   dinamicas/{familia}/{nn}-{slug}.mdx — transversal classroom
   dynamics (role-plays, market simulations, debates). NOT tied
   to a single asignatura; each maps to units across asignaturas
   via `unidades_relacionadas`. Single source for the page + print.
   ========================================================= */
const dinamicas = defineCollection({
  loader: glob({ pattern: 'dinamicas/**/*.{md,mdx}', base: './src/content' }),
  schema: z.object({
    title: z.string(),
    seoTitle: z.string().optional(),
    familia: z.enum(FAMILIA_SLUGS),
    /** Sort key within the family; also the filename prefix. */
    orden: z.number().int().min(0),
    /** One-line summary for the hub card. */
    descripcion: z.string(),
    tipo: z.enum(['role-play', 'simulacion-mercado', 'juego-experimental', 'debate', 'negociacion']),
    duracion: z.string(),
    agrupacion: z.string(),
    participantes: z.string().optional(),
    nivel: z.array(z.enum(['eso', 'bach', 'fp'])).min(1),
    objetivos: z.array(z.string()).min(1),
    conceptos_clave: z.array(z.string()).default([]),
    materiales_necesarios: z.array(z.string()).default([]),
    /** Cross-asignatura curriculum map. */
    unidades_relacionadas: z.array(z.object({
      asignatura: z.enum(ASIGNATURA_SLUGS),
      unidad: z.number().int().min(1),
      nota: z.string().optional(),
      competencias_especificas: z.array(z.string()).default([]),
    })).default([]),
    competencias_clave: z.array(z.string()).default([]),
    competencias_especificas: z.array(z.string()).default([]),
    lang: z.enum(LANGS).default('es'),
    estado: z.enum(ESTADOS),
  }),
});

/* =========================================================
   jocs-economics — banc de preguntes per al joc multijugador
   Cada fitxer .md = una pregunta; el frontmatter és la font
   de veritat que el builder llegeix per generar el JSON del banc.
   ========================================================= */
const jocsEconomicsPreguntas = defineCollection({
  loader: glob({
    pattern: 'jocs-economics/preguntas/**/*.md',
    base: './src/content',
  }),
  schema: z.object({
    id: z.string().regex(/^(eco|fin|emp)-\d{4}-[a-z0-9-]+$/),
    categoria: z.enum(['economia', 'finances', 'empresa']),
    dificultat: z.number().min(1).max(10),
    opciones: z.array(z.string()).min(2).max(4),
    correcta: z.number().int().min(0),
    explicacion: z.string().optional(),
    estado: z.enum(['borrador', 'revision', 'publicado']),
    font: z.string().optional(),
    revisat_per: z.string().optional(),
    revisat_at: z.string().optional(),
  }).refine((data) => data.correcta < data.opciones.length, {
    message: 'correcta ha de ser un index vàlid de opciones',
    path: ['correcta'],
  }),
});

/* =========================================================
   reto — pàgines d'obertura i rúbrica del Reto del curs.
   Mateix patró que `ebau` i `proyecto`: seccions ordenades
   per asignatura. De moment només l'usa EDMN 2BACH.
   ========================================================= */
const retoCurso = defineCollection({
  loader: glob({
    pattern: 'asignaturas/*/reto/**/*.{md,mdx}',
    base: './src/content',
  }),
  schema: z.object({
    asignatura: z.enum(ASIGNATURA_SLUGS),
    orden: z.number().int().min(0),
    title: z.string(),
    lang: z.enum(LANGS).default('es'),
    estado: z.enum(ESTADOS),
  }),
});

/* =========================================================
   debates/{familia}/{nn}-{slug}.mdx — transversal classroom
   debates (motion, sides, argumentary, mechanics, rubric).
   ========================================================= */
const debates = defineCollection({
  loader: glob({ pattern: 'debates/**/*.{md,mdx}', base: './src/content' }),
  schema: z.object({
    title: z.string(),
    mocion: z.string(),
    familia: z.enum(FAMILIA_DEBATE_SLUGS),
    /** Sort key within the family; also the filename prefix. */
    orden: z.number().int().min(0),
    /** One-line summary for the hub card. */
    descripcion: z.string(),
    formato: z.enum(['parlamentario', 'mesa-redonda', 'juicio-simulado', 'dilema-etico', 'fishbowl']),
    duracion: z.string(),
    agrupacion: z.string(),
    nivel: z.array(z.enum(['eso', 'bach', 'fp'])).min(1),
    objetivos: z.array(z.string()).min(1),
    conceptos_clave: z.array(z.string()).default([]),
    /** The opposing sides (>= 2). */
    posturas: z.array(z.object({
      id: z.string(),
      label: z.string(),
      sintesis: z.string(),
    })).min(2),
    /** Cross-asignatura curriculum map. */
    unidades_relacionadas: z.array(z.object({
      asignatura: z.enum(ASIGNATURA_SLUGS),
      unidad: z.number().int().min(1),
      nota: z.string().optional(),
      competencias_especificas: z.array(z.string()).default([]),
    })).default([]),
    competencias_clave: z.array(z.string()).default([]),
    competencias_especificas: z.array(z.string()).default([]),
    /** Structured rubric → printable ficha + competency link. */
    rubrica: z.array(z.object({
      criterio: z.string(),
      descripcion: z.string(),
      competencia: z.string().optional(),
      /** What levels 1 to 4 look like; shared debate criteria take theirs from debates-niveles.ts. */
      niveles: z.array(z.string()).length(4).optional(),
    })).default([]),
    lang: z.enum(LANGS).default('es'),
    estado: z.enum(ESTADOS),
  }),
});

/* =========================================================
   proyectos/{materia}/{nn}-{slug}.mdx — interdisciplinary
   ABP projects crossing economics with another subject.
   ========================================================= */
const proyectos = defineCollection({
  loader: glob({ pattern: 'proyectos/**/*.{md,mdx}', base: './src/content' }),
  schema: z.object({
    title: z.string(),
    materia: z.enum(MATERIA_SLUGS),
    orden: z.number().int().min(0),
    descripcion: z.string(),
    reto: z.string(),
    producto_final: z.string(),
    nivel: z.array(z.enum(['eso', 'bach', 'fp'])).min(1),
    duracion: z.string(),
    agrupacion: z.string(),
    objetivos: z.array(z.string()).min(1),
    conceptos_clave: z.array(z.string()).default([]),
    unidades_relacionadas: z.array(z.object({
      asignatura: z.enum(ASIGNATURA_SLUGS),
      unidad: z.number().int().min(1),
      nota: z.string().optional(),
      competencias_especificas: z.array(z.string()).default([]),
    })).default([]),
    competencias_clave: z.array(z.string()).default([]),
    competencias_especificas: z.array(z.string()).default([]),
    rubrica: z.array(z.object({
      criterio: z.string(),
      descripcion: z.string(),
      competencia: z.string().optional(),
      /** What levels 1 to 4 look like; shared debate criteria take theirs from debates-niveles.ts. */
      niveles: z.array(z.string()).length(4).optional(),
    })).default([]),
    lang: z.enum(LANGS).default('es'),
    estado: z.enum(ESTADOS),
    /**
     * What the project works from the partner subject's state curriculum
     * (RD 217/2022 for ESO, RD 243/2022 for Bachillerato). One entry per
     * subject and course, because a project open to ESO and Bachillerato
     * meets a different subject in each stage (e.g. Matemáticas A in 4.º ESO,
     * Matemáticas Aplicadas a las Ciencias Sociales I in 1.º Bachillerato).
     * Competences start with their official number ("CE6. …") and saberes
     * with their block ("A.6 Educación financiera: …").
     */
    materia_socia: z.array(z.object({
      materia: z.string(),
      curso: z.string(),
      competencias_especificas: z.array(z.string()).min(1),
      saberes: z.array(z.string()).min(1),
    })).optional(),
  }),
});

/* =========================================================
   olimpiada/fichas — one MDX per thematic block (FPP, oferta-demanda, etc.)
   ========================================================= */
const olimpiadaFichas = defineCollection({
  loader: glob({ pattern: 'olimpiada/fichas/**/*.{md,mdx}', base: './src/content' }),
  schema: z.object({
    title: z.string(), bloque: z.enum(BLOQUE_SLUGS), orden: z.number().int().min(0),
    seoTitle: z.string().optional(),
    resumen: z.string(), conceptos_clave: z.array(z.string()).default([]),
    herramienta: z.enum(['PuntoMuerto', 'Equilibrio', 'Elasticidad', 'ADASSimulator']).optional(),
    preguntas_tipicas: z.array(z.string()).default([]),
    competencias_clave: z.array(z.string()).default([]),
    lang: z.enum(LANGS).default('es'), estado: z.enum(ESTADOS),
  }),
});

/* =========================================================
   olimpiada/textos — press/taller texts with guided questions
   ========================================================= */
const olimpiadaTextos = defineCollection({
  loader: glob({ pattern: 'olimpiada/textos/**/*.{md,mdx}', base: './src/content' }),
  schema: z.object({
    title: z.string(), fuente: z.string(), fecha: z.string(), descripcion: z.string(),
    orden: z.number().int().min(0), temas: z.array(z.string()).default([]),
    bloque: z.enum(BLOQUE_SLUGS).optional(),
    lang: z.enum(LANGS).default('es'), estado: z.enum(ESTADOS),
  }),
});

/* =========================================================
   emprendimiento/ejemplos — worked company examples (4P / BMC) with chispa.
   emprendimiento/actividades — entrepreneurial-attitude activity kit.
   ========================================================= */
const emprendimientoEjemplos = defineCollection({
  loader: glob({ pattern: 'emprendimiento/ejemplos/**/*.{md,mdx}', base: './src/content' }),
  schema: z.object({
    nombre: z.string(),
    tipo: z.enum(['real', 'ficticia', 'local']),
    sector: z.string(),
    problema: z.string(),
    segmento: z.string(),
    modelo: z.enum(['4p', 'bmc']),
    p_producto: z.string().optional(),
    p_precio: z.string().optional(),
    p_plaza: z.string().optional(),
    p_promocion: z.string().optional(),
    bmc: z
      .object({
        socios: z.string(), actividades: z.string(), recursos: z.string(),
        propuesta: z.string(), relaciones: z.string(), canales: z.string(),
        segmentos: z.string(), costes: z.string(), ingresos: z.string(),
      })
      .partial()
      .optional(),
    chispa: z.string(),
    orden: z.number().int().default(0),
    lang: z.enum(LANGS).default('es'),
    estado: z.enum(ESTADOS),
  }),
});

const emprendimientoActividades = defineCollection({
  loader: glob({ pattern: 'emprendimiento/actividades/**/*.{md,mdx}', base: './src/content' }),
  schema: z.object({
    title: z.string(),
    objetivo: z.string(),
    duracion: z.string().optional(),
    agrupacion: z.string().optional(),
    materiales: z.array(z.string()).default([]),
    orden: z.number().int().default(0),
    lang: z.enum(LANGS).default('es'),
    estado: z.enum(ESTADOS),
  }),
});

/* =========================================================
   asignaturas/{slug}/refuerzo/{nn}-{slug}.mdx — atención a la
   diversidad: cuadernos de refuerzo y de ampliación por evaluación.
   ========================================================= */
/**
 * A data-driven chart attached to a refuerzo item. `props` are the props of
 * MercadoGrafico (tipo 'mercado') or GraficoXY (tipo 'xy'); they are checked
 * by src/content/refuerzo-graficos.test.ts.
 */
const graficoRefuerzo = z.object({
  tipo: z.enum(['mercado', 'xy']),
  caption: z.string(),
  props: z.record(z.string(), z.unknown()),
});

const refuerzo = defineCollection({
  loader: glob({ pattern: 'asignaturas/*/refuerzo/**/*.{md,mdx}', base: './src/content' }),
  schema: z.object({
    asignatura: z.enum(ASIGNATURA_SLUGS),
    evaluacion: z.number().int().min(1).max(3),
    tipo: z.enum(['refuerzo', 'ampliacion']),
    title: z.string(),
    descripcion: z.string(),
    unidades: z.array(z.number().int().min(1)).default([]),
    /** Las 3-5 ideas ancla que el alumno debe llevarse sí o sí. */
    esencial: z.array(z.string()).default([]),
    conceptos_clave: z.array(z.string()).default([]),
    /** Ejercicios graduados; la solución se muestra plegada para autocorrección. */
    ejercicios: z.array(z.object({
      enunciado: z.string(),
      solucion: z.string().optional(),
    })).default([]),
    repaso_teorico: z.array(z.object({
      titulo: z.string(),
      unidad: z.number().int().min(1).optional(),
      contenido: z.string(),
      grafico: graficoRefuerzo.optional(),
    })).default([]),
    ejemplos_resueltos: z.array(z.object({
      enunciado: z.string(),
      desarrollo: z.string(),
      grafico: graficoRefuerzo.optional(),
    })).default([]),
    competencias_clave: z.array(z.string()).default([]),
    orden: z.number().int().default(0),
    lang: z.enum(LANGS).default('es'),
    estado: z.enum(ESTADOS),
  }),
});

/* =========================================================
   asignaturas/{slug}/evaluacion/evaluacion.mdx — evaluación
   competencial: competencias específicas oficiales con sus
   criterios y una rúbrica de niveles de logro por competencia.
   Complementa la programación (no duplica la planificación).
   ========================================================= */
const evaluacion = defineCollection({
  loader: glob({ pattern: 'asignaturas/*/evaluacion/**/*.{md,mdx}', base: './src/content' }),
  schema: z.object({
    asignatura: z.enum(ASIGNATURA_SLUGS),
    title: z.string(),
    descripcion: z.string(),
    /** Marco normativo del que salen las competencias específicas. */
    marco: z.string(),
    competencias: z.array(z.object({
      codigo: z.string(),
      descripcion: z.string(),
      criterios: z.array(z.string()).default([]),
      niveles: z.array(z.object({
        nivel: z.string(),
        descriptor: z.string(),
      })).default([]),
    })).default([]),
    instrumentos: z.array(z.string()).default([]),
    lang: z.enum(LANGS).default('es'),
    estado: z.enum(ESTADOS),
  }),
});

export const collections = {
  libro,
  refuerzo,
  evaluacion,
  actividades,
  tests,
  recursos,
  actividadesDinamicas,
  programacion,
  ebau,
  ebauProblemas,
  proyecto,
  proyectoTransversal,
  emprendimientoEjemplos,
  emprendimientoActividades,
  dinamicas,
  debates,
  proyectos,
  jocsEconomicsPreguntas,
  retoCurso,
  olimpiadaFichas,
  olimpiadaTextos,
  retos,
  situaciones,
  'guias-sa': guiasSa,
};
