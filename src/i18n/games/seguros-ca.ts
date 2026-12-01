// Valencian (AVL) content overlay for the Asegurados (seguros) game.
//
// The game data in src/lib/games/seguros/data.ts stays in Spanish (the engine
// reads only its numeric/structural fields: prima, dano, peso, key). Here we
// translate the *display* text — insurance labels, tiers, event-card labels,
// clauses and team names — keyed by the stable `key`/name, and expose resolvers
// the components call with the current locale. Under 'es' the resolvers return
// the raw ES data untouched. Team names and the drawn event card live in the
// saved state, so they are resolved by key/name at render time (never rewritten
// in the save).
import type { Locale } from '@/i18n/locale';
import type { Insurance, EventCard, InsuranceKey } from '@/lib/games/seguros/types';
import { INSURANCES, EVENT_DECK } from '@/lib/games/seguros/data';

// --- Insurances: label per key ---------------------------------------------
export const INSURANCES_CA: Record<InsuranceKey, string> = {
  movil: 'Mòbil',
  coche: 'Cotxe/Moto',
  hogar: 'Llar',
  salud: 'Salut',
  rc: 'Resp. civil',
};

// --- Tiers ('completo'): [basic, full] label and description per key --------
export const TIERS_CA: Record<InsuranceKey, [{ label: string; desc: string }, { label: string; desc: string }]> = {
  movil: [
    { label: 'Bàsic', desc: 'Només robatori amb violència.' },
    { label: 'Complet', desc: 'Robatori amb violència i trencament accidental.' },
  ],
  coche: [
    { label: 'Tercers', desc: 'Obligatori per llei. Paga els danys que causes a altres, no els teus.' },
    { label: 'Tot risc', desc: 'Afig els danys del teu vehicle, amb 100 € de franquícia.' },
  ],
  hogar: [
    { label: 'Bàsic', desc: 'Incendi i aigua, amb 150 € de franquícia.' },
    { label: 'Complet', desc: 'Incendi i aigua, sense franquícia.' },
  ],
  salud: [
    { label: 'Amb copagament', desc: 'Pagues 100 € de copagament cada vegada que el fas servir.' },
    { label: 'Sense copagament', desc: 'No pagues copagament pel que cobrix la pòlissa.' },
  ],
  rc: [
    { label: 'Bàsic', desc: 'Paga fins a 1.000 € per reclamació; la resta, tu.' },
    { label: 'Complet', desc: 'Paga la reclamació sencera (en el joc, sense límit).' },
  ],
};

// --- Event decks (both modes): label per key --------------------------------
export const EVENT_DECK_CA: Record<string, string> = {
  calma: 'Tot tranquil: no passa res',
  movil: 'Pantalla trencada / robatori del mòbil',
  coche: 'Accident de cotxe o moto',
  salud: 'Despesa mèdica inesperada',
  hogar: 'Incendi o inundació a casa',
  rc: 'Et reclamen judicialment',
  'movil-robo': 'Et roben el mòbil d\'una estirada pel carrer',
  'movil-rotura': 'Et cau el mòbil i es trenca la pantalla',
  'movil-hurto': 'Et lleven el mòbil de la taula en un descuit',
  'coche-terceros': 'Xoques per culpa teua i fas malbé un altre cotxe',
  'coche-propios': 'Colpeges el teu cotxe contra una columna en aparcar',
  'coche-alcohol': 'Accident per conduir després de beure alcohol',
  'salud-lesion': 'Lesió: proves i fisioteràpia per la privada',
  'salud-dental': 'Empastaments i una endodòncia al dentista',
  'hogar-agua': 'Rebenta una canonada i s\'inunda la cuina',
  'hogar-incendio': 'Incendi a la cuina',
  'hogar-humedades': 'Humitats per una gotera que ningú va reparar',
  'hogar-riada': 'Riuada: l\'aigua entra en totes les cases del barri',
  'rc-dano': 'Atropelles un vianant amb la bici i et reclama els danys',
  'rc-dolo': 'En una baralla trenques a posta el mòbil d\'una altra persona',
};

// --- Clauses ('completo'): text per card key --------------------------------
export const CLAUSES_CA: Record<string, string> = {
  'movil-robo': 'Robatori amb violència: el cobrixen les dos modalitats.',
  'movil-rotura': 'Trencament accidental: només entra en la modalitat completa.',
  'movil-hurto': 'Exclusió: la pòlissa cobrix el robatori amb violència, no el furt ni la pèrdua. Ningú cobra.',
  'coche-terceros': 'Responsabilitat civil obligatòria: l\'asseguradora paga els danys de l\'altre vehicle, sense franquícia.',
  'coche-propios': 'Danys propis: només els cobrix el tot risc, i els primers 100 € (la franquícia) els pagues tu.',
  'coche-alcohol': 'L\'asseguradora indemnitza la víctima i després et pot reclamar el que ha pagat (dret de repetició). En el joc ho acabes pagant tu amb qualsevol modalitat.',
  'salud-lesion': 'Cobert. Amb copagament pagues 100 € per fer servir l\'assegurança; sense copagament, res.',
  'salud-dental': 'Exclusió: empastaments i endodòncies queden fora d\'esta pòlissa de salut; se solen contractar en una assegurança dental a banda.',
  'hogar-agua': 'Danys per aigua: cobert. En la modalitat bàsica, els primers 150 € (la franquícia) els pagues tu.',
  'hogar-incendio': 'Incendi: cobert. En la modalitat bàsica, els primers 150 € (la franquícia) els pagues tu.',
  'hogar-humedades': 'Exclusió: els danys per falta de manteniment no es cobrixen.',
  'hogar-riada': 'Risc extraordinari: no el paga la teua asseguradora sinó el Consorcio de Compensación de Seguros, amb el recàrrec que porta inclòs cada pòlissa. Sense pòlissa de llar no hi ha indemnització.',
  'rc-dano': 'Cobert. La modalitat bàsica paga fins al seu límit de 1.000 €; el que passe d\'ací és teu.',
  'rc-dolo': 'Exclusió: l\'assegurança no cobrix el dany causat a posta (Ley 50/1980 de Contrato de Seguro, art. 19). Si l\'asseguradora ha d\'indemnitzar la víctima, després t\'ho reclama.',
};

// --- Team names: name per ES default name ----------------------------------
export const TEAM_NAMES_CA: Record<string, string> = {
  'Equipo A': 'Equip A',
  'Equipo B': 'Equip B',
  'Equipo C': 'Equip C',
  'Equipo D': 'Equip D',
  'Equipo E': 'Equip E',
  'Equipo F': 'Equip F',
  'Equipo G': 'Equip G',
  'Equipo H': 'Equip H',
};

// --- Resolvers -------------------------------------------------------------
export function localizeInsurances(locale: Locale): Insurance[] {
  if (locale !== 'ca') return INSURANCES;
  return INSURANCES.map((i) => ({
    ...i,
    label: INSURANCES_CA[i.key],
    niveles: [
      { ...i.niveles[0], ...TIERS_CA[i.key][0] },
      { ...i.niveles[1], ...TIERS_CA[i.key][1] },
    ],
  }));
}

export function localizeEventDeck(locale: Locale): EventCard[] {
  return locale === 'ca'
    ? EVENT_DECK.map((c) => ({ ...c, label: EVENT_DECK_CA[c.key] }))
    : EVENT_DECK;
}

// Single stored card resolver: the drawn event card is persisted in state, so
// its label is resolved by `key` at render time (mirrors localizeLifeEvent).
export function localizeEventLabel(event: EventCard, locale: Locale): string {
  return (locale === 'ca' ? EVENT_DECK_CA[event.key] : undefined) ?? event.label;
}

export function localizeClause(event: EventCard, locale: Locale): string | undefined {
  return (locale === 'ca' ? CLAUSES_CA[event.key] : undefined) ?? event.clausula;
}

// Team names are persisted in the saved state; resolve by the stored ES name.
export function localizeTeamName(name: string, locale: Locale): string {
  return (locale === 'ca' ? TEAM_NAMES_CA[name] : undefined) ?? name;
}
