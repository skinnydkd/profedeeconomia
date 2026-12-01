// src/lib/games/seguros/data.ts
import type { Insurance, EventCard, GameConfig, InsuranceKey, Mode } from './types';

// `prima` is the 'rapido' premium. `niveles` are the 'completo' tiers; each line
// teaches one contract feature: scope of cover (móvil), compulsory third-party
// cover (coche), deductible (hogar), co-payment (salud) and limit of cover (rc).
export const INSURANCES: Insurance[] = [
  {
    key: 'movil', label: 'Móvil', prima: 40,
    niveles: [
      { label: 'Básico', desc: 'Solo robo con violencia.', prima: 12, franquicia: 0 },
      { label: 'Completo', desc: 'Robo con violencia y rotura accidental.', prima: 25, franquicia: 0 },
    ],
  },
  {
    key: 'coche', label: 'Coche/Moto', prima: 85, obligatorio: true,
    niveles: [
      { label: 'Terceros', desc: 'Obligatorio por ley. Paga los daños que causes a otros, no los tuyos.', prima: 110, franquicia: 0 },
      { label: 'Todo riesgo', desc: 'Añade los daños de tu vehículo, con 100 € de franquicia.', prima: 135, franquicia: 100 },
    ],
  },
  {
    key: 'hogar', label: 'Hogar', prima: 100,
    niveles: [
      { label: 'Básico', desc: 'Incendio y agua, con 150 € de franquicia.', prima: 165, franquicia: 150 },
      { label: 'Completo', desc: 'Incendio y agua, sin franquicia.', prima: 185, franquicia: 0 },
    ],
  },
  {
    key: 'salud', label: 'Salud', prima: 75, sinRecargo: true,
    niveles: [
      { label: 'Con copago', desc: 'Pagas 100 € de copago cada vez que lo usas.', prima: 36, franquicia: 100 },
      { label: 'Sin copago', desc: 'No pagas copago por lo que cubre la póliza.', prima: 48, franquicia: 0 },
    ],
  },
  {
    key: 'rc', label: 'Resp. civil', prima: 115,
    niveles: [
      { label: 'Básico', desc: 'Paga hasta 1.000 € por reclamación; el resto, tú.', prima: 72, franquicia: 0, limite: 1000 },
      { label: 'Completo', desc: 'Paga la reclamación entera (en el juego, sin límite).', prima: 145, franquicia: 0 },
    ],
  },
];

export const INSURANCE_KEYS: InsuranceKey[] = INSURANCES.map((i) => i.key);

// Each claim the insurer pays raises that policy's premium for that team
// (except policies marked `sinRecargo`: health premiums do not rise with use).
export const RECARGO_POR_PARTE = 0.2;
export const MAX_PARTES_RECARGO = 3;

// Deck weights sum to 100. Each round draws exactly one card.
// Premiums carry a loading of about 20 % over the expected loss (peso/100 × dano),
// as real insurers do: insuring has a negative expected value, and what a team
// buys is protection against a large loss.
export const EVENT_DECK: EventCard[] = [
  { key: 'calma', label: 'Todo tranquilo: no pasa nada', cubre: null,    dano: 0,    peso: 30 },
  { key: 'movil', label: 'Pantalla rota / robo del móvil', cubre: 'movil', dano: 200,  peso: 16 },
  { key: 'coche', label: 'Accidente de coche o moto',      cubre: 'coche', dano: 450,  peso: 16 },
  { key: 'salud', label: 'Gasto médico inesperado',        cubre: 'salud', dano: 400,  peso: 16 },
  { key: 'hogar', label: 'Incendio o inundación en casa',  cubre: 'hogar', dano: 600,  peso: 14 },
  { key: 'rc',    label: 'Te reclaman judicialmente',      cubre: 'rc',    dano: 1200, peso: 8  },
];

// 'completo' deck. Same idea, but each risk comes in variants and the clause on
// the card decides who pays. The rare cards (liability, fire, flood, crash) are
// ruinous on purpose: they are what is worth insuring. The tier premiums above carry a 15-30 % loading over
// what the insurer (or the Consorcio) is expected to pay with this deck: a test
// checks it, so retune both together.
export const EVENT_DECK_COMPLETO: EventCard[] = [
  { key: 'calma', label: 'Todo tranquilo: no pasa nada', cubre: null, dano: 0, peso: 29 },

  { key: 'movil-robo', label: 'Te roban el móvil de un tirón por la calle', cubre: 'movil', dano: 200, peso: 5,
    clausula: 'Robo con violencia: lo cubren las dos modalidades.' },
  { key: 'movil-rotura', label: 'Se te cae el móvil y se rompe la pantalla', cubre: 'movil', dano: 150, peso: 7, minNivel: 2,
    clausula: 'Rotura accidental: solo entra en la modalidad completa.' },
  { key: 'movil-hurto', label: 'Te quitan el móvil de la mesa en un descuido', cubre: 'movil', dano: 200, peso: 4, excluido: true,
    clausula: 'Exclusión: la póliza cubre el robo con violencia, no el hurto ni la pérdida. Nadie cobra.' },

  { key: 'coche-terceros', label: 'Chocas por tu culpa y dañas otro coche', cubre: 'coche', dano: 1500, peso: 6, sinFranquicia: true,
    clausula: 'Responsabilidad civil obligatoria: la aseguradora paga los daños del otro vehículo, sin franquicia.' },
  { key: 'coche-propios', label: 'Golpeas tu coche contra una columna al aparcar', cubre: 'coche', dano: 400, peso: 7, minNivel: 2,
    clausula: 'Daños propios: solo los cubre el todo riesgo, y los primeros 100 € (la franquicia) los pagas tú.' },
  { key: 'coche-alcohol', label: 'Accidente por conducir después de beber alcohol', cubre: 'coche', dano: 1000, peso: 2, excluido: true,
    clausula: 'La aseguradora indemniza a la víctima y después puede reclamarte lo pagado (derecho de repetición). En el juego lo acabas pagando tú con cualquier modalidad.' },

  { key: 'salud-lesion', label: 'Lesión: pruebas y fisioterapia por la privada', cubre: 'salud', dano: 400, peso: 10,
    clausula: 'Cubierto. Con copago pagas 100 € por usar el seguro; sin copago, nada.' },
  { key: 'salud-dental', label: 'Empastes y una endodoncia en el dentista', cubre: 'salud', dano: 350, peso: 5, excluido: true,
    clausula: 'Exclusión: empastes y endodoncias quedan fuera de esta póliza de salud; suelen contratarse en un seguro dental aparte.' },

  { key: 'hogar-agua', label: 'Revienta una tubería y se inunda la cocina', cubre: 'hogar', dano: 500, peso: 7,
    clausula: 'Daños por agua: cubierto. En la modalidad básica, los primeros 150 € (la franquicia) los pagas tú.' },
  { key: 'hogar-incendio', label: 'Incendio en la cocina', cubre: 'hogar', dano: 1500, peso: 4,
    clausula: 'Incendio: cubierto. En la modalidad básica, los primeros 150 € (la franquicia) los pagas tú.' },
  { key: 'hogar-humedades', label: 'Humedades por una gotera que nadie reparó', cubre: 'hogar', dano: 300, peso: 3, excluido: true,
    clausula: 'Exclusión: los daños por falta de mantenimiento no se cubren.' },
  { key: 'hogar-riada', label: 'Riada: el agua entra en todas las casas del barrio', cubre: 'hogar', dano: 2000, peso: 3, consorcio: true,
    clausula: 'Riesgo extraordinario: no lo paga tu aseguradora sino el Consorcio de Compensación de Seguros, con el recargo que lleva incluido cada póliza. Sin póliza de hogar no hay indemnización.' },

  { key: 'rc-dano', label: 'Atropellas a un peatón con la bici y te reclama los daños', cubre: 'rc', dano: 2000, peso: 6,
    clausula: 'Cubierto. La modalidad básica paga hasta su límite de 1.000 €; lo que pase de ahí es tuyo.' },
  { key: 'rc-dolo', label: 'En una pelea rompes a propósito el móvil de otra persona', cubre: 'rc', dano: 500, peso: 2, excluido: true,
    clausula: 'Exclusión: el seguro no cubre el daño causado a propósito (Ley 50/1980 de Contrato de Seguro, art. 19). Si la aseguradora tiene que indemnizar a la víctima, después te lo reclama.' },
];

// 'completo' has dearer risks and exclusions nobody can insure, so it pays more
// per round: full cover still leaves a small margin.
export const INCOME_BY_MODE: Record<Mode, number> = { rapido: 350, completo: 700 };

export const DEFAULT_CONFIG: GameConfig = {
  mode: 'completo',
  numTeams: 4,
  teamNames: ['Equipo A', 'Equipo B', 'Equipo C', 'Equipo D', 'Equipo E', 'Equipo F', 'Equipo G', 'Equipo H'],
  rounds: 10,
  startingCash: 1000,
  income: INCOME_BY_MODE.completo,
};
