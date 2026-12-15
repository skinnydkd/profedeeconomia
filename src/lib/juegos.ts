/**
 * Single source of truth for the 5 games under /juegos/. Mirrors the metadata
 * approach of dinámicas: each game carries its curriculum map and competences,
 * so the hub and each game page can show the pedagogical justification.
 *
 * `href` is the canonical entry point from the hub. Multiplayer games (Cajút,
 * Insider) are projector + phone: the teacher opens the /host/ page, so their
 * hub link points there, with `nota_aula` explaining the flow.
 */
import type { AsignaturaSlug } from './asignaturas';

export interface JuegoBridge {
  asignatura: AsignaturaSlug;
  unidad: number;
  nota?: string;
  competencias_especificas?: string[];
}

export interface Juego {
  slug: string;
  title: string;
  descripcion: string;
  tipo: 'simulador' | 'estrategia' | 'tablero' | 'party';
  nivel: ('eso' | 'bach' | 'fp')[];
  modo: string;
  estado: 'disponible' | 'proximamente';
  imprimible: boolean;
  /** Canonical entry URL from the hub (the /host/ page for multiplayer games). */
  href: string;
  /** Identity colour for the game's cover plate on the hub. Hex from the validated
   *  palette; single source of truth for the carátula. */
  color: string;
  /** Projector/phone flow note, shown on the hub card for multiplayer games. */
  nota_aula?: string;
  unidades_relacionadas: JuegoBridge[];
  competencias_clave: string[];
}

export const JUEGOS: Juego[] = [
  {
    slug: 'stonks',
    title: 'Stonks',
    descripcion:
      'Mueve tu dinero entre el banco, la bolsa y empresas sin nombre durante 25 años reales, sorteados entre 1971 y 2025. ¿Le ganarás al mercado?',
    tipo: 'simulador',
    nivel: ['bach', 'fp'],
    modo: '1 jugador',
    estado: 'disponible',
    imprimible: false,
    href: '/juegos/stonks/',
    color: '#1F6E6E',
    nota_aula:
      'Para comparar resultados, dad a la clase un mismo código (cualquier palabra) en la pantalla inicial: todos juegan los mismos 25 años, con las mismas empresas e imprevistos. También vale enlazar /juegos/stonks/?clase=CODIGO.',
    unidades_relacionadas: [
      {
        asignatura: 'eco-1bach',
        unidad: 3,
        nota: 'Planificación financiera y carteras de inversión.',
        competencias_especificas: ['CE2'],
      },
      {
        asignatura: 'eco-1bach',
        unidad: 10,
        nota: 'Sistema financiero, riesgo y rentabilidad.',
        competencias_especificas: ['CE5'],
      },
    ],
    competencias_clave: ['STEM', 'CD', 'CPSAA', 'CE'],
  },
  {
    slug: 'econrisk',
    title: 'Econrisk',
    descripcion:
      'Juego de estrategia: conquista territorios con las grandes escuelas del pensamiento económico.',
    tipo: 'estrategia',
    nivel: ['bach'],
    modo: '1 jugador vs IA',
    estado: 'disponible',
    imprimible: true,
    href: '/juegos/econrisk/',
    color: '#C44E2C',
    unidades_relacionadas: [
      {
        asignatura: 'eco-1bach',
        unidad: 1,
        nota: 'La economía como ciencia social: escuelas de pensamiento.',
        competencias_especificas: ['CE1'],
      },
    ],
    competencias_clave: ['CCL', 'CPSAA', 'CC', 'CE'],
  },
  {
    slug: 'econopoly',
    title: 'Econopoly',
    descripcion:
      'Monopoly económico hot-seat 1-6: monopolios, R+D, ciclos, Banco Central y fiscalidad progresiva.',
    tipo: 'tablero',
    nivel: ['eso', 'bach'],
    modo: '1-6 hot-seat',
    estado: 'disponible',
    imprimible: true,
    href: '/juegos/econopoly/',
    color: '#A87A2A',
    unidades_relacionadas: [
      {
        asignatura: 'eco-1bach',
        unidad: 4,
        nota: 'Mercado, precios y competencia.',
        competencias_especificas: ['CE3'],
      },
      {
        asignatura: 'eco-1bach',
        unidad: 11,
        nota: 'Política fiscal y monetaria, Banco Central.',
        competencias_especificas: ['CE5'],
      },
    ],
    competencias_clave: ['STEM', 'CPSAA', 'CC', 'CE'],
  },
  {
    slug: 'cajut',
    title: 'Cajút',
    descripcion:
      'Quiz de aula multijugador. El profe elige asignatura y unidades; los alumnos responden desde el móvil con un código de sala.',
    tipo: 'party',
    nivel: ['eso', 'bach'],
    modo: 'multijugador (party)',
    estado: 'disponible',
    imprimible: true,
    href: '/juegos/cajut/host/',
    color: '#5B3A4E',
    nota_aula:
      'El profesor abre esta página en el proyector. Los alumnos entran en /juegos/cajut/ con el código de sala desde su móvil. Si en tu centro no se usa el móvil en clase, tienes la versión para imprimir en /juegos/cajut/imprimir/.',
    unidades_relacionadas: [
      {
        asignatura: 'taller-eco-3eso',
        unidad: 1,
        nota: 'Repaso de conceptos básicos de economía.',
        competencias_especificas: ['CE1'],
      },
    ],
    competencias_clave: ['CCL', 'STEM', 'CPSAA', 'CE'],
  },
  {
    slug: 'seguros',
    title: 'Asegurados',
    descripcion:
      'Cada equipo decide qué seguros paga. Cuando llega el imprevisto, quien está cubierto respira; quien no, paga. ¿Gana quien más se asegura o quien más arriesga?',
    tipo: 'tablero',
    nivel: ['eso', 'bach'],
    modo: 'clase por equipos · proyector',
    estado: 'disponible',
    imprimible: false,
    href: '/juegos/seguros/',
    color: '#2E5E3A',
    nota_aula:
      'El profesor proyecta la pantalla y lleva el marcador; cada equipo decide su cobertura ronda a ronda. Dos tipos de partida: rápida, o con contrato completo (modalidades, franquicia, exclusiones y seguro obligatorio).',
    unidades_relacionadas: [
      {
        asignatura: 'eco-1bach',
        unidad: 3,
        nota: 'Planificación financiera personal: gestión del riesgo y seguros.',
        competencias_especificas: ['CE2'],
      },
      {
        asignatura: 'eco-4eso',
        unidad: 8,
        nota: 'Economía personal II: seguros y protección ante imprevistos.',
      },
    ],
    competencias_clave: ['STEM', 'CD', 'CPSAA', 'CE'],
  },
  {
    slug: 'teoria-juegos',
    title: 'Teoría de juegos',
    descripcion:
      'Seis clásicos jugables: dilema del prisionero, caza del ciervo, concurso de belleza, ultimátum, bien público y las cuatro subastas.',
    tipo: 'estrategia',
    nivel: ['bach', 'fp'],
    modo: '1 jugador o clase entera · proyector',
    estado: 'disponible',
    imprimible: false,
    href: '/juegos/teoria-juegos/',
    color: '#4A3B8F',
    nota_aula:
      'Cada experimento tiene dos modos: en solitario contra estrategias programadas, o proyectado, con la clase votando a mano alzada y el profesor escribiendo los números.',
    unidades_relacionadas: [
      {
        asignatura: 'eco-1bach',
        unidad: 2,
        nota: 'La toma de decisiones e interacción estratégica.',
        competencias_especificas: ['CE1', 'CE2'],
      },
      {
        asignatura: 'eco-1bach',
        unidad: 6,
        nota: 'Fallos de mercado: oligopolio, bienes públicos y colusión.',
        competencias_especificas: ['CE3'],
      },
    ],
    competencias_clave: ['STEM', 'CD', 'CPSAA', 'CE'],
  },
  {
    slug: 'insider',
    title: 'Insider',
    descripcion:
      'Deducción social: el grupo adivina una palabra; alguien sabe la respuesta… y nadie debe notarlo.',
    tipo: 'party',
    nivel: ['eso', 'bach', 'fp'],
    modo: 'multijugador (party)',
    estado: 'disponible',
    imprimible: true,
    href: '/juegos/insider/host/',
    color: '#8C2F39',
    nota_aula:
      'El profesor abre esta página en el proyector y ve un código de 4 letras. Los alumnos entran en /juegos/insider/ con ese código desde su móvil. Si en tu centro no se usa el móvil en clase, tienes la versión para imprimir en /juegos/insider/imprimir/.',
    unidades_relacionadas: [
      {
        asignatura: 'taller-eco-3eso',
        unidad: 1,
        nota: 'Vocabulario económico básico, de forma lúdica.',
        competencias_especificas: ['CE1'],
      },
    ],
    competencias_clave: ['CCL', 'CPSAA', 'CC'],
  },
];

export interface BrokenJuegoRef {
  slug: string;
  asignatura: string;
  unidad: number;
}

/** Return every game curriculum bridge that does not match an existing published unit. */
export function findBrokenJuegoRefs(
  games: { slug: string; unidades_relacionadas: { asignatura: string; unidad: number }[] }[],
  libroUnits: Set<string>,
): BrokenJuegoRef[] {
  const broken: BrokenJuegoRef[] = [];
  for (const g of games) {
    for (const u of g.unidades_relacionadas) {
      if (!libroUnits.has(`${u.asignatura}#${u.unidad}`)) {
        broken.push({ slug: g.slug, asignatura: u.asignatura, unidad: u.unidad });
      }
    }
  }
  return broken;
}
