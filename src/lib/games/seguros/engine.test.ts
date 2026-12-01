import { describe, it, expect } from 'vitest';
import {
  INSURANCES, INSURANCE_KEYS, EVENT_DECK, EVENT_DECK_COMPLETO, INCOME_BY_MODE, DEFAULT_CONFIG as BASE_CONFIG,
} from './data';
import {
  createInitialState, setCoverage, lockCoverage, premiumFor, premiumsFor, drawCard, revealEvent,
  nextRound, ranking, debriefStats, isFinished, settle, insurerAccount,
} from './engine';
import type { GameConfig, GameState, InsuranceKey, Level } from './types';

// The original rules: everything below up to the 'completo' block runs in 'rapido'.
const DEFAULT_CONFIG: GameConfig = { ...BASE_CONFIG, mode: 'rapido', income: INCOME_BY_MODE.rapido };
const COMPLETO: GameConfig = { ...BASE_CONFIG, mode: 'completo' };

describe('data', () => {
  it('event deck weights sum to 100', () => {
    expect(EVENT_DECK.reduce((s, c) => s + c.peso, 0)).toBe(100);
  });

  it('every damaging event maps to a defined insurance key', () => {
    const keys = new Set<string>(INSURANCE_KEYS);
    for (const card of EVENT_DECK) {
      if (card.dano > 0) {
        expect(card.cubre).not.toBeNull();
        expect(keys.has(card.cubre as string)).toBe(true);
      } else {
        expect(card.cubre).toBeNull();
      }
    }
  });

  it('each insurance has a positive premium', () => {
    for (const ins of INSURANCES) expect(ins.prima).toBeGreaterThan(0);
  });

  it('each premium carries a loading over its expected loss, as in real insurance', () => {
    for (const ins of INSURANCES) {
      const card = EVENT_DECK.find((c) => c.cubre === ins.key)!;
      const expectedLoss = (card.peso / 100) * card.dano;
      expect(ins.prima).toBeGreaterThan(expectedLoss);
      expect(ins.prima).toBeLessThan(expectedLoss * 1.3);
    }
  });
});

describe('createInitialState', () => {
  it('creates N teams at round 1, coverage phase, full starting cash, no coverage', () => {
    const s = createInitialState(DEFAULT_CONFIG);
    expect(s.teams).toHaveLength(4);
    expect(s.round).toBe(1);
    expect(s.phase).toBe('coverage');
    expect(s.currentEvent).toBeNull();
    expect(s.teams[0].cash).toBe(1000);
    expect(s.teams[0].name).toBe('Equipo A');
    expect(Object.values(s.teams[0].coverage).every((v) => v === 0)).toBe(true);
    expect(s.teams[0].totalPremiums).toBe(0);
  });
});

describe('setCoverage', () => {
  it('toggles a team coverage flag during coverage phase', () => {
    const s = createInitialState(DEFAULT_CONFIG);
    const s2 = setCoverage(s, 0, 'hogar');
    expect(s2.teams[0].coverage.hogar).toBe(2);
    expect(s2.teams[1].coverage.hogar).toBe(0); // other teams untouched
    const s3 = setCoverage(s2, 0, 'hogar');
    expect(s3.teams[0].coverage.hogar).toBe(0); // toggles back
  });

  it('is a no-op outside coverage phase', () => {
    const s = { ...createInitialState(DEFAULT_CONFIG), phase: 'event' as const };
    expect(setCoverage(s, 0, 'hogar')).toBe(s);
  });
});

describe('lockCoverage', () => {
  it('adds income and subtracts the premiums of covered insurances, then moves to event phase', () => {
    let s = createInitialState(DEFAULT_CONFIG);     // cash 1000, income 350
    s = setCoverage(s, 0, 'hogar');                  // hogar prima 100
    s = setCoverage(s, 0, 'salud');                  // salud prima 75
    const locked = lockCoverage(s);
    expect(locked.phase).toBe('event');
    // team 0: 1000 + 350 - (100+75) = 1175
    expect(locked.teams[0].cash).toBe(1175);
    expect(locked.teams[0].totalPremiums).toBe(175);
    // team 1 (no coverage): 1000 + 350 = 1350
    expect(locked.teams[1].cash).toBe(1350);
    expect(locked.teams[1].totalPremiums).toBe(0);
  });

  it('premiumsFor sums the primas of covered insurances', () => {
    const s = setCoverage(setCoverage(createInitialState(DEFAULT_CONFIG), 0, 'movil'), 0, 'rc');
    expect(premiumsFor(s.teams[0], 'rapido')).toBe(40 + 115);
  });
});

describe('drawCard', () => {
  it('selects a card by weight using rng in [0,1)', () => {
    // rng=0 -> first card ('calma', peso 30)
    expect(drawCard(EVENT_DECK, () => 0).key).toBe('calma');
    // rng just below 1 -> last card ('rc')
    expect(drawCard(EVENT_DECK, () => 0.999999).key).toBe('rc');
  });
});

describe('revealEvent', () => {
  it('charges the damage to uncovered teams and records avoided for covered teams', () => {
    let s = createInitialState(DEFAULT_CONFIG);
    s = setCoverage(s, 0, 'hogar');     // team 0 covered for hogar
    s = lockCoverage(s);                // phase 'event'
    // Force the 'hogar' card (dano 600). Its cumulative weight window: after calma(30)+movil(16)+coche(16)+salud(16)=78 .. 92.
    // total weight 100, so rng must land in [78,92): rng = 0.80.
    const resolved = revealEvent(s, () => 0.80);
    expect(resolved.phase).toBe('resolved');
    expect(resolved.currentEvent?.key).toBe('hogar');
    // team 0 covered: cash unchanged from locked, avoided += 600
    expect(resolved.teams[0].cash).toBe(s.teams[0].cash);
    expect(resolved.teams[0].totalAvoided).toBe(600);
    expect(resolved.teams[0].totalDamages).toBe(0);
    // team 1 uncovered: pays 600
    expect(resolved.teams[1].cash).toBe(s.teams[1].cash - 600);
    expect(resolved.teams[1].totalDamages).toBe(600);
  });

  it('on calma nobody pays', () => {
    const s = lockCoverage(createInitialState(DEFAULT_CONFIG));
    const resolved = revealEvent(s, () => 0); // calma
    expect(resolved.currentEvent?.key).toBe('calma');
    for (const t of resolved.teams) {
      expect(t.totalDamages).toBe(0);
      expect(t.totalAvoided).toBe(0);
    }
  });
});

describe('nextRound', () => {
  it('advances to next round in coverage phase, keeping coverage, clearing event', () => {
    let s = createInitialState(DEFAULT_CONFIG);
    s = setCoverage(s, 0, 'hogar');
    s = lockCoverage(s);
    s = revealEvent(s, () => 0); // calma -> phase 'resolved'
    const next = nextRound(s);
    expect(next.round).toBe(2);
    expect(next.phase).toBe('coverage');
    expect(next.currentEvent).toBeNull();
    expect(next.teams[0].coverage.hogar).toBe(2); // coverage carries over
  });

  it('goes to debrief after the last round', () => {
    let s = createInitialState({ ...DEFAULT_CONFIG, rounds: 1 });
    s = lockCoverage(s);
    s = revealEvent(s, () => 0);
    const next = nextRound(s);
    expect(next.phase).toBe('debrief');
    expect(isFinished(next)).toBe(true);
  });
});

describe('ranking', () => {
  it('sorts teams by cash descending', () => {
    const s = createInitialState(DEFAULT_CONFIG);
    s.teams[0].cash = 500;
    s.teams[1].cash = 900;
    s.teams[2].cash = 700;
    // team 3 keeps DEFAULT_CONFIG.startingCash (1000), so rank is: 3(1000) > 1(900) > 2(700) > 0(500)
    expect(ranking(s).map((t) => t.id)).toEqual([3, 1, 2, 0]);
  });
});

describe('debriefStats', () => {
  it('reports premiums, damages and avoided per team plus net insurance result', () => {
    const s = createInitialState(DEFAULT_CONFIG);
    s.teams[0] = { ...s.teams[0], totalPremiums: 300, totalDamages: 0, totalAvoided: 600 };
    const stats = debriefStats(s);
    const t0 = stats.find((x) => x.id === 0)!;
    expect(t0.premiums).toBe(300);
    expect(t0.damages).toBe(0);
    expect(t0.avoided).toBe(600);
    // net = avoided - premiums (positive means insurance "paid off")
    expect(t0.net).toBe(300);
  });
});

import { INSURANCE_KEYS as KEYS } from './data';

// Deterministic PRNG (mulberry32) for reproducible Monte Carlo.
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function playOneGame(insureAll: boolean, rng: () => number): number {
  let s = createInitialState({ ...DEFAULT_CONFIG, numTeams: 1, rounds: 10 });
  for (let r = 0; r < 10; r++) {
    if (insureAll) for (const k of KEYS) {
      if (!s.teams[0].coverage[k]) s = setCoverage(s, 0, k);
    }
    s = lockCoverage(s);
    s = revealEvent(s, rng);
    s = nextRound(s);
  }
  return s.teams[0].cash;
}

function stats(values: number[]) {
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance = values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length;
  return { mean, sd: Math.sqrt(variance) };
}

describe('balance (Monte Carlo)', () => {
  it('insuring reduces variance dramatically at the cost of the premium loading', () => {
    const N = 4000;
    const rng = mulberry32(12345);
    const insured: number[] = [];
    const uninsured: number[] = [];
    for (let i = 0; i < N; i++) insured.push(playOneGame(true, rng));
    for (let i = 0; i < N; i++) uninsured.push(playOneGame(false, rng));
    const si = stats(insured);
    const su = stats(uninsured);
    // 1. Uninsured is far more volatile.
    expect(su.sd).toBeGreaterThan(si.sd * 3);
    // 2. Insuring everything costs, on average, the loading: ten rounds of
    //    (sum of premiums - sum of expected losses).
    const loading = 10 * INSURANCES.reduce((acc, ins) => {
      const card = EVENT_DECK.find((c) => c.cubre === ins.key)!;
      return acc + ins.prima - (card.peso / 100) * card.dano;
    }, 0);
    expect(su.mean - si.mean).toBeGreaterThan(loading * 0.8);
    expect(su.mean - si.mean).toBeLessThan(loading * 1.2);
    // 3. Fully insured almost never goes broke; uninsured sometimes does.
    expect(insured.filter((c) => c < 0).length).toBe(0);
    expect(uninsured.filter((c) => c < 0).length).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------------------
// 'completo': tiers, deductibles, limits, exclusions, surcharge, Consorcio.
// ---------------------------------------------------------------------------

const card = (key: string) => EVENT_DECK_COMPLETO.find((c) => c.key === key)!;

/** rng that makes drawCard return the given 'completo' card. */
function rngFor(key: string): () => number {
  let acc = 0;
  for (const c of EVENT_DECK_COMPLETO) {
    if (c.key === key) return () => (acc + c.peso / 2) / 100;
    acc += c.peso;
  }
  throw new Error(`no card ${key}`);
}

/** A 'completo' game where team 0 holds the given levels, ready to reveal. */
function lockedWith(levels: Partial<Record<InsuranceKey, Level>>): GameState {
  let s = createInitialState(COMPLETO);
  for (const k of INSURANCE_KEYS) {
    while (s.teams[0].coverage[k] !== (levels[k] ?? s.teams[0].coverage[k])) s = setCoverage(s, 0, k);
  }
  return lockCoverage(s);
}

describe('completo: data', () => {
  it('deck weights sum to 100 and every damaging card maps to an insurance', () => {
    expect(EVENT_DECK_COMPLETO.reduce((s, c) => s + c.peso, 0)).toBe(100);
    for (const c of EVENT_DECK_COMPLETO) {
      if (c.dano > 0) {
        expect(INSURANCE_KEYS).toContain(c.cubre);
        expect(c.clausula, c.key).toBeTruthy();
      }
    }
  });

  it('every tier premium carries a 15-30 % loading over what is paid out for it', () => {
    for (const ins of INSURANCES) {
      for (const level of [1, 2] as const) {
        const expected = EVENT_DECK_COMPLETO.filter((c) => c.cubre === ins.key).reduce((s, c) => {
          const r = settle(level, c, 'completo');
          return s + (c.peso / 100) * (r.aseguradora + r.consorcio);
        }, 0);
        const ratio = ins.niveles[level - 1].prima / expected;
        expect(ratio, `${ins.key} nivel ${level}`).toBeGreaterThan(1.15);
        expect(ratio, `${ins.key} nivel ${level}`).toBeLessThan(1.3);
      }
    }
  });

  it('the full tier costs more than the basic one', () => {
    for (const ins of INSURANCES) expect(ins.niveles[1].prima).toBeGreaterThan(ins.niveles[0].prima);
  });
});

describe('completo: coverage', () => {
  it('cycles none -> basic -> full -> none', () => {
    let s = createInitialState(COMPLETO);
    expect(s.teams[0].coverage.hogar).toBe(0);
    s = setCoverage(s, 0, 'hogar'); expect(s.teams[0].coverage.hogar).toBe(1);
    s = setCoverage(s, 0, 'hogar'); expect(s.teams[0].coverage.hogar).toBe(2);
    s = setCoverage(s, 0, 'hogar'); expect(s.teams[0].coverage.hogar).toBe(0);
  });

  it('third-party car insurance is compulsory: it starts on and cannot be dropped', () => {
    let s = createInitialState(COMPLETO);
    expect(s.teams[0].coverage.coche).toBe(1);
    s = setCoverage(s, 0, 'coche'); expect(s.teams[0].coverage.coche).toBe(2);
    s = setCoverage(s, 0, 'coche'); expect(s.teams[0].coverage.coche).toBe(1);
  });

  it('charges the premium of the chosen tier', () => {
    const s = lockedWith({ hogar: 1, salud: 2 }); // + coche terceros (compulsory)
    expect(s.teams[0].totalPremiums).toBe(165 + 48 + 110);
    expect(s.teams[1].totalPremiums).toBe(110);
  });
});

describe('completo: settle', () => {
  const full = (key: string, level: Level) => settle(level, card(key), 'completo');

  it('no policy: the team pays everything', () => {
    expect(full('hogar-agua', 0)).toEqual({ paga: 500, aseguradora: 0, consorcio: 0, motivo: 'sinSeguro' });
  });

  it('deductible: the team pays the first 150 EUR in the basic tier, nothing in the full one', () => {
    expect(full('hogar-agua', 1)).toEqual({ paga: 150, aseguradora: 350, consorcio: 0, motivo: 'parcial' });
    expect(full('hogar-agua', 2)).toEqual({ paga: 0, aseguradora: 500, consorcio: 0, motivo: 'cubierto' });
  });

  it('a risk outside the basic tier is paid in full by the team', () => {
    expect(full('movil-rotura', 1).motivo).toBe('modalidad');
    expect(full('movil-rotura', 1).paga).toBe(150);
    expect(full('movil-rotura', 2).paga).toBe(0);
  });

  it('an exclusion is paid by the team whatever the tier', () => {
    for (const level of [1, 2] as const) {
      expect(full('coche-alcohol', level)).toEqual({ paga: 1000, aseguradora: 0, consorcio: 0, motivo: 'excluido' });
    }
  });

  it('third-party car claims carry no deductible; own damage needs the full tier and has one', () => {
    expect(full('coche-terceros', 2).paga).toBe(0);
    expect(full('coche-propios', 1).motivo).toBe('modalidad');
    expect(full('coche-propios', 2)).toEqual({ paga: 100, aseguradora: 300, consorcio: 0, motivo: 'parcial' });
  });

  it('limit of cover: the basic liability tier pays up to 1000 EUR', () => {
    expect(full('rc-dano', 1)).toEqual({ paga: 1000, aseguradora: 1000, consorcio: 0, motivo: 'parcial' });
    expect(full('rc-dano', 2).paga).toBe(0);
  });

  it('the Consorcio pays a flood to anyone holding a home policy, and to nobody else', () => {
    expect(full('hogar-riada', 1)).toEqual({ paga: 0, aseguradora: 0, consorcio: 2000, motivo: 'consorcio' });
    expect(full('hogar-riada', 0).paga).toBe(2000);
  });
});

describe('completo: revealEvent', () => {
  it('splits a claim between team and insurer and records the fine print', () => {
    const s = lockedWith({ hogar: 1 });
    const r = revealEvent(s, rngFor('hogar-agua'));
    expect(r.currentEvent?.key).toBe('hogar-agua');
    expect(r.teams[0].cash).toBe(s.teams[0].cash - 150);
    expect(r.teams[0].totalAvoided).toBe(350);
    expect(r.teams[0].totalFinePrint).toBe(150);
    expect(r.teams[1].cash).toBe(s.teams[1].cash - 500);
    expect(r.teams[1].totalFinePrint).toBe(0); // no policy: not fine print, just no insurance
  });

  it('a paid claim raises that policy premium by 20 % per claim, capped at three claims', () => {
    let s = lockedWith({ hogar: 2 });
    expect(premiumFor(s.teams[0], 'hogar', 'completo')).toBe(185);
    for (const expected of [222, 259, 296, 296]) {
      s = nextRound(revealEvent(s, rngFor('hogar-incendio')));
      expect(premiumFor(s.teams[0], 'hogar', 'completo')).toBe(expected);
      s = lockCoverage(s);
    }
    expect(premiumFor(s.teams[0], 'salud', 'completo')).toBe(0); // other policies untouched
  });

  it('the surcharge survives dropping and taking the policy again', () => {
    let s = nextRound(revealEvent(lockedWith({ hogar: 2 }), rngFor('hogar-incendio')));
    s = setCoverage(s, 0, 'hogar'); // 2 -> 0
    s = setCoverage(s, 0, 'hogar'); // 0 -> 1
    expect(premiumFor(s.teams[0], 'hogar', 'completo')).toBe(198); // 165 * 1.2
  });

  it('using the health policy does not raise its premium', () => {
    const s = nextRound(revealEvent(lockedWith({ salud: 1 }), rngFor('salud-lesion')));
    expect(s.teams[0].totalAvoided).toBe(300);
    expect(premiumFor(s.teams[0], 'salud', 'completo')).toBe(36);
  });

  it('exclusions and Consorcio payments do not count as claims', () => {
    let s = revealEvent(lockedWith({ hogar: 2 }), rngFor('hogar-humedades'));
    expect(s.teams[0].claims.hogar).toBe(0);
    expect(s.teams[0].totalFinePrint).toBe(300);
    s = revealEvent(lockCoverage(nextRound(s)), rngFor('hogar-riada'));
    expect(s.teams[0].claims.hogar).toBe(0);
    expect(s.teams[0].totalConsorcio).toBe(2000);
  });
});

describe('insurerAccount', () => {
  it('adds up premiums and claims across teams, keeping the Consorcio apart', () => {
    let s = revealEvent(lockedWith({ hogar: 1 }), rngFor('hogar-agua'));
    s = revealEvent(lockCoverage(nextRound(s)), rngFor('hogar-riada'));
    // Round 1: team 0 pays 275 (hogar 165 + coche 110), the other three 110 each.
    // Round 2: hogar carries one claim, so team 0 pays 198 + 110.
    expect(insurerAccount(s)).toEqual({ premiums: 275 + 308 + 6 * 110, claims: 350, consorcio: 2000, result: 893 });
  });
});

describe('completo: balance (Monte Carlo)', () => {
  it('full cover rarely goes broke; the legal minimum earns more on average and is far more volatile', () => {
    const play = (level: Level, rng: () => number): number => {
      let s = createInitialState({ ...COMPLETO, numTeams: 1 });
      for (const k of KEYS) while (s.teams[0].coverage[k] < level) s = setCoverage(s, 0, k);
      for (let r = 0; r < 10; r++) s = nextRound(revealEvent(lockCoverage(s), rng));
      return s.teams[0].cash;
    };
    const rng = mulberry32(2026);
    const insured = Array.from({ length: 4000 }, () => play(2, rng));
    const minimum = Array.from({ length: 4000 }, () => play(0, rng));
    const broke = (v: number[]) => v.filter((c) => c < 0).length / v.length;
    // Measured with this seed: full cover 1409 ± 555 (1.6 % broke), minimum 2572 ± 1854 (9.3 %).
    // Exclusions are why even full cover is not ruin-proof.
    expect(stats(minimum).sd).toBeGreaterThan(stats(insured).sd * 2.5);
    expect(stats(minimum).mean).toBeGreaterThan(stats(insured).mean);
    expect(broke(insured)).toBeLessThan(0.03);
    expect(broke(minimum)).toBeGreaterThan(0.05);
  });
});
