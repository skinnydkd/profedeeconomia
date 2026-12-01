// src/lib/games/seguros/engine.ts
import type { GameState, GameConfig, Team, InsuranceKey, EventCard, Level, Mode, Insurance } from './types';
import {
  INSURANCES, INSURANCE_KEYS, EVENT_DECK, EVENT_DECK_COMPLETO, DEFAULT_CONFIG,
  RECARGO_POR_PARTE, MAX_PARTES_RECARGO,
} from './data';

const byKey = (key: InsuranceKey): Insurance => INSURANCES.find((i) => i.key === key)!;

// Lowest level a team may hold: compulsory policies cannot be dropped in 'completo'.
function minLevel(ins: Insurance, mode: Mode): Level {
  return mode === 'completo' && ins.obligatorio ? 1 : 0;
}

function perKey<T>(value: (ins: Insurance) => T): Record<InsuranceKey, T> {
  const c = {} as Record<InsuranceKey, T>;
  for (const ins of INSURANCES) c[ins.key] = value(ins);
  return c;
}

export function deckFor(mode: Mode): EventCard[] {
  return mode === 'completo' ? EVENT_DECK_COMPLETO : EVENT_DECK;
}

export function createInitialState(config: GameConfig = DEFAULT_CONFIG): GameState {
  const teams: Team[] = [];
  for (let i = 0; i < config.numTeams; i++) {
    teams.push({
      id: i,
      name: config.teamNames[i] ?? `Equipo ${i + 1}`,
      cash: config.startingCash,
      coverage: perKey((ins) => minLevel(ins, config.mode)),
      claims: perKey(() => 0),
      totalPremiums: 0,
      totalDamages: 0,
      totalAvoided: 0,
      totalConsorcio: 0,
      totalFinePrint: 0,
    });
  }
  return { config, round: 1, phase: 'coverage', teams, currentEvent: null };
}

// One click on a grid cell. 'rapido' toggles the policy; 'completo' cycles
// none -> basic -> full (a compulsory policy skips 'none').
export function setCoverage(state: GameState, teamId: number, key: InsuranceKey): GameState {
  if (state.phase !== 'coverage') return state;
  const { mode } = state.config;
  const min = minLevel(byKey(key), mode);
  const next = (level: Level): Level => {
    if (mode === 'rapido') return level === 0 ? 2 : 0;
    return level === 2 ? min : ((level + 1) as Level);
  };
  const teams = state.teams.map((t) =>
    t.id === teamId ? { ...t, coverage: { ...t.coverage, [key]: next(t.coverage[key]) } } : t,
  );
  return { ...state, teams };
}

/** Premium a team pays for one policy this round, claims surcharge included. */
export function premiumFor(team: Team, key: InsuranceKey, mode: Mode): number {
  const level = team.coverage[key];
  if (level === 0) return 0;
  const ins = byKey(key);
  if (mode === 'rapido') return ins.prima;
  const partes = Math.min(team.claims[key], MAX_PARTES_RECARGO);
  return Math.round(ins.niveles[level - 1].prima * (1 + RECARGO_POR_PARTE * partes));
}

export function premiumsFor(team: Team, mode: Mode): number {
  return INSURANCE_KEYS.reduce((s, k) => s + premiumFor(team, k, mode), 0);
}

export function lockCoverage(state: GameState): GameState {
  if (state.phase !== 'coverage') return state;
  const teams = state.teams.map((t) => {
    const primas = premiumsFor(t, state.config.mode);
    return {
      ...t,
      cash: t.cash + state.config.income - primas,
      totalPremiums: t.totalPremiums + primas,
    };
  });
  return { ...state, teams, phase: 'event' };
}

export type Motivo =
  | 'sinSeguro'   // no policy for this risk
  | 'cubierto'    // the insurer pays everything
  | 'parcial'     // deductible, co-payment or limit: both pay
  | 'modalidad'   // the team's tier does not include this risk
  | 'excluido'    // excluded by every tier
  | 'consorcio';  // extraordinary risk, paid by the Consorcio

export interface Settlement {
  paga: number;        // out of the team's pocket
  aseguradora: number; // paid by the insurer
  consorcio: number;   // paid by the Consorcio
  motivo: Motivo;
}

/** Whether a settlement raises the premium of the policy it was claimed on. */
export function countsAsClaim(key: InsuranceKey, r: Settlement): boolean {
  return r.aseguradora > 0 && !byKey(key).sinRecargo;
}

/** Who pays a damaging card for a team holding `level` of the policy it falls under. */
export function settle(level: Level, card: EventCard, mode: Mode): Settlement {
  const d = card.dano;
  const pocket = (motivo: Motivo): Settlement => ({ paga: d, aseguradora: 0, consorcio: 0, motivo });
  if (!card.cubre || level === 0) return pocket('sinSeguro');
  if (mode === 'rapido') return { paga: 0, aseguradora: d, consorcio: 0, motivo: 'cubierto' };
  if (card.excluido) return pocket('excluido');
  if (card.consorcio) return { paga: 0, aseguradora: 0, consorcio: d, motivo: 'consorcio' };
  if (level < (card.minNivel ?? 1)) return pocket('modalidad');
  const tier = byKey(card.cubre).niveles[level - 1];
  const franquicia = card.sinFranquicia ? 0 : Math.min(tier.franquicia, d);
  const aseguradora = Math.min(d - franquicia, tier.limite ?? Infinity);
  const paga = d - aseguradora;
  return { paga, aseguradora, consorcio: 0, motivo: paga === 0 ? 'cubierto' : 'parcial' };
}

export function drawCard(deck: EventCard[], rng: () => number): EventCard {
  const total = deck.reduce((s, c) => s + c.peso, 0);
  let r = rng() * total;
  for (const card of deck) {
    if (r < card.peso) return card;
    r -= card.peso;
  }
  return deck[deck.length - 1];
}

export function revealEvent(state: GameState, rng: () => number = Math.random): GameState {
  if (state.phase !== 'event') return state;
  const { mode } = state.config;
  const card = drawCard(deckFor(mode), rng);
  const key = card.cubre;
  const teams = state.teams.map((t) => {
    if (!key || card.dano === 0) return t; // calma
    const r = settle(t.coverage[key], card, mode);
    return {
      ...t,
      cash: t.cash - r.paga,
      claims: countsAsClaim(key, r) ? { ...t.claims, [key]: t.claims[key] + 1 } : t.claims,
      totalDamages: t.totalDamages + r.paga,
      totalAvoided: t.totalAvoided + r.aseguradora + r.consorcio,
      totalConsorcio: t.totalConsorcio + r.consorcio,
      totalFinePrint: t.totalFinePrint + (t.coverage[key] > 0 ? r.paga : 0),
    };
  });
  return { ...state, teams, currentEvent: card, phase: 'resolved' };
}

export function nextRound(state: GameState): GameState {
  // Only advance from a resolved round, so a double-click (or a functional
  // setState that re-applies) is idempotent and never skips a round.
  if (state.phase !== 'resolved') return state;
  if (state.round >= state.config.rounds) {
    return { ...state, phase: 'debrief', currentEvent: null };
  }
  return { ...state, round: state.round + 1, phase: 'coverage', currentEvent: null };
}

export function isFinished(state: GameState): boolean {
  return state.phase === 'debrief';
}

export function ranking(state: GameState): Team[] {
  return [...state.teams].sort((a, b) => b.cash - a.cash);
}

export interface DebriefRow {
  id: number;
  name: string;
  cash: number;
  premiums: number;
  damages: number;
  avoided: number;
  net: number; // avoided - premiums: >0 means coverage saved more than it cost
  finePrint: number; // paid out of pocket despite holding a policy for that risk
}

export function debriefStats(state: GameState): DebriefRow[] {
  return state.teams.map((t) => ({
    id: t.id,
    name: t.name,
    cash: t.cash,
    premiums: t.totalPremiums,
    damages: t.totalDamages,
    avoided: t.totalAvoided,
    net: t.totalAvoided - t.totalPremiums,
    finePrint: t.totalFinePrint,
  }));
}

export interface InsurerAccount {
  premiums: number;  // collected from every team
  claims: number;    // paid by the insurer
  consorcio: number; // paid by the Consorcio, not by the insurer
  result: number;    // premiums - claims
}

/** The other side of the contract: what the insurer made out of this class. */
export function insurerAccount(state: GameState): InsurerAccount {
  const sum = (f: (t: Team) => number) => state.teams.reduce((s, t) => s + f(t), 0);
  const premiums = sum((t) => t.totalPremiums);
  const consorcio = sum((t) => t.totalConsorcio);
  const claims = sum((t) => t.totalAvoided) - consorcio;
  return { premiums, claims, consorcio, result: premiums - claims };
}
