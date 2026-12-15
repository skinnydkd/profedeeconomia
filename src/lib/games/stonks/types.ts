// src/lib/games/stonks/types.ts
export type BaseAssetId =
  | 'efectivo' | 'cuenta' | 'deposito' | 'deuda' | 'oro' | 'vivienda'
  | 'bolsa_es' | 'sp500' | 'mundial' | 'bitcoin';

export type StockId =
  | 'e_apple' | 'e_msft' | 'e_amzn' | 'e_nvda' | 'e_itx'
  | 'e_nokia' | 'e_terra' | 'e_enron' | 'e_popular';

export type AssetId = BaseAssetId | StockId;
export type Risk = 'baja' | 'media' | 'alta' | 'extrema';
export type Half = 0 | 1;
export type AssetGroup = 'seguro' | 'bolsa' | 'empresa';

/** A holding, tracked at average cost so realised gains can be computed on partial sales. */
export interface Position { value: number; cost: number; }

export interface AssetMeta {
  id: AssetId;
  label: string;          // es — row name. For stocks: the sector ('Semiconductores')
  profile?: string;       // es — stocks only: 'EE. UU. · sale a bolsa en 1999'
  realName?: string;      // stocks only: revealed on the closing screen
  risk: Risk;
  group: AssetGroup;
  fromYear: number;
  fromHalf: Half;
  untilYear?: number;     // last semester the asset trades
  untilHalf?: Half;
  finalReturn?: number;   // return applied in the until-semester (-1 = wiped out)
}

/** amount is expressed in euros of the window's start year. */
export interface LifeEvent { id: string; text: string; amount: number; }

export interface SemesterNews { year: number; half: Half; text: string; }

/** id is an AssetId, 'clase_empresa', or `${StockId}_reveal`. */
export interface AssetCard { id: string; title: string; body: string[]; }

/** A time deposit: principal, what it is worth with interest so far, and its fixed yearly rate. */
export interface DepositLot {
  id: number;
  principal: number;
  value: number;
  rate: number;
  term: number;           // semesters
  left: number;           // semesters to maturity
}

/**
 * Euros the player has moved into and out of a product, commissions included.
 * Accumulated profit = out + current value − in. `peak` is the most they ever
 * had in it net of withdrawals: the base for the percentage, because rolling
 * one deposit over ten times is not ten times the money.
 */
export interface Flow { in: number; out: number; peak: number; }

export interface Trade { round: number; id: AssetId; kind: 'buy' | 'sell'; }

/** What happened while the last semester was played, for the notices on the board. */
export interface SemesterReport {
  event: LifeEvent | null;
  eventAmount: number;                  // in the semester's own euros, signed
  forced: boolean;                      // something had to be sold (or a deposit broken) to pay
  tax: number;
  matured: number;                      // euros paid back by deposits that reached their term
  deaths: { id: StockId; paid: number }[];
  arrivals: AssetId[];                  // products offered for the first time this semester
}

export interface GameState {
  startYear: number;                    // 1971..2001
  round: number;                        // 0..50 (50 = finished)
  stocks: StockId[];                    // the 5 companies drawn for this game
  holdings: Record<AssetId, Position>;  // `efectivo` is the cash; `deposito` mirrors the sum of `lots`
  lots: DepositLot[];
  nextLotId: number;
  flows: Partial<Record<AssetId, Flow>>;
  trades: Trade[];
  /** Product every pay packet is invested in as it lands, or null to leave it in cash. */
  autoInvest: AssetId | null;
  /** Class games: the code every student types, which seeds window, companies and life events. */
  classCode: string | null;
  pendingGain: number;                  // realised gains not yet taxed; a net loss carries forward
  received: number;                     // initial capital plus every pay packet
  eventsNet: number;                    // life events actually paid or collected
  totalTax: number;
  totalCosts: number;                   // running total of commission + tax, for the closing lessons
  peakStockShare: number;               // largest share of net worth ever held in one company (0..1)
  ai: Position;
  lastReturns: Partial<Record<AssetId, number>>;
  report: SemesterReport | null;
  deaths: StockId[];                    // every company that disappeared while the game ran
  history: { year: number; half: Half; nominal: number; real: number; ai: number }[];
  phase: 'start' | 'intro' | 'board' | 'finished';
}
