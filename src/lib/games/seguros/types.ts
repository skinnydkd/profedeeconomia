// src/lib/games/seguros/types.ts
export type InsuranceKey = 'movil' | 'coche' | 'hogar' | 'salud' | 'rc';

// 'rapido': a policy covers everything (the original rules).
// 'completo': policies have two tiers, deductibles, limits and exclusions.
export type Mode = 'rapido' | 'completo';

// 0 = no policy, 1 = basic tier, 2 = full tier. 'rapido' only uses 0 and 2.
export type Level = 0 | 1 | 2;

export interface Tier {
  label: string;       // short name shown in the grid ('Básico', 'Terceros'…)
  desc: string;        // what this tier covers, in one line
  prima: number;       // premium per round
  franquicia: number;  // deductible the insured pays first (0 = none)
  limite?: number;     // most the insurer pays per claim (undefined = no limit)
}

export interface Insurance {
  key: InsuranceKey;
  label: string;
  prima: number;           // 'rapido' premium per round
  niveles: [Tier, Tier];   // 'completo' tiers: [basic, full]
  obligatorio?: true;      // 'completo': cannot go below the basic tier
  sinRecargo?: true;       // 'completo': using it does not raise the premium
}

export interface EventCard {
  key: string;                 // unique id ('calma', 'movil', 'coche-alcohol'…)
  label: string;               // shown when revealed
  cubre: InsuranceKey | null;  // which insurance it falls under; null = no event
  dano: number;                // damage (0 for 'calma')
  peso: number;                // deck weight (probability share)
  // 'completo' only:
  clausula?: string;           // the contract clause that decides who pays
  minNivel?: 1 | 2;            // lowest tier that covers it (default 1)
  excluido?: true;             // no tier covers it
  consorcio?: true;            // paid by the Consorcio to anyone holding the policy
  sinFranquicia?: true;        // the deductible does not apply (third-party claims)
}

export interface GameConfig {
  mode: Mode;
  numTeams: number;
  teamNames: string[];
  rounds: number;
  startingCash: number;
  income: number; // added to every team at the start of each round
}

export interface Team {
  id: number;
  name: string;
  cash: number;
  coverage: Record<InsuranceKey, Level>;  // current coverage (carries over each round)
  claims: Record<InsuranceKey, number>;   // claims the insurer has paid, per policy (drives the surcharge)
  totalPremiums: number;  // cumulative premiums paid
  totalDamages: number;   // cumulative damages paid out of pocket
  totalAvoided: number;   // cumulative damages paid by the insurer or the Consorcio
  totalConsorcio: number; // part of totalAvoided paid by the Consorcio
  totalFinePrint: number; // part of totalDamages paid while holding a policy for that risk
}

export type Phase = 'coverage' | 'event' | 'resolved' | 'debrief';

export interface GameState {
  config: GameConfig;
  round: number;                  // 1-based
  phase: Phase;
  teams: Team[];
  currentEvent: EventCard | null; // the event drawn this round (set in 'resolved')
}
