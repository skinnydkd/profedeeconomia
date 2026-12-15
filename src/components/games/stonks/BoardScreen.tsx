/** @jsxImportSource preact */
import { useState } from 'preact/hooks';
import type { AssetId, AssetMeta, GameState } from '@/lib/games/stonks/types';
import {
  accountRate, availableAssets, currentHalf, currentYear, depositRate, inflate, marketWorth, netWorth,
  priceSeries, profit, realNetWorth, setAutoInvest, spendable, taxDue, TOTAL_ROUNDS,
} from '@/lib/games/stonks/engine';
import { DEPOSIT_TERMS, INCOME_PER_SEMESTER } from '@/lib/games/stonks/data';
import { CLASS_CARD_ID } from '@/lib/games/stonks/data/cards';
import { newsFor } from '@/lib/games/stonks/data/news';
import { localizeAsset, localizeNews } from '@/i18n/games/stonks-ca';
import { useGameLocale } from '../locale-context';
import { euros, percent, signedEuros, signedPercent, tone } from './format';
import { Spark } from './PriceCharts';
import { SemesterNotices } from './SemesterNotices';
import { TradeDialog, timeLeft, type TradeMode } from './TradeDialog';

// The whole game on one screen: the money on one side, every product on the
// other with what the player has in it and what it has made so far.

interface Props {
  state: GameState;
  playing: boolean;
  onChange: (next: (s: GameState) => GameState) => void;
  onAdvance: (semesters: number) => void;
  onTogglePlay: () => void;
  onOpenCard: (id: string) => void;
}

const BANK: AssetId[] = ['cuenta', 'deposito', 'deuda'];
const groupOf = (a: AssetMeta) =>
  a.group === 'empresa' ? 'empresas' : BANK.includes(a.id) ? 'banco' : 'mercados';
const GROUPS = [
  { id: 'banco', color: '#1F6E6E' },
  { id: 'mercados', color: '#5B3A4E' },
  { id: 'empresas', color: '#C44E2C' },
] as const;

export const COPY = {
  es: {
    semester: (h: number, y: number) => `${h === 0 ? '1.er' : '2.º'} semestre de ${y}`,
    round: (n: number, total: number) => `Semestre ${n} de ${total}`,
    cash: 'Dinero disponible',
    reserved: (n: string) => `y ${n} apartados para impuestos`,
    worth: 'Tu patrimonio',
    real: (n: string, y: number) => `${n} en euros de ${y}`,
    market: '«El Mercado»',
    mix: 'Dónde tienes el dinero',
    cashKey: 'Efectivo',
    groups: { banco: 'En el banco', mercados: 'En los mercados', empresas: 'Empresas' },
    half: 'Avanzar 6 meses',
    year: 'Avanzar 1 año',
    play: 'Reproducir',
    pause: 'Pausar',
    auto: (n: string) => `Cada semestre ingresas ${n}. ¿Qué haces con ellos?`,
    autoNone: 'Dejarlos en efectivo',
    autoBuy: (label: string) => `Comprar: ${label}`,
    have: 'Tienes',
    gain: 'Ganancia',
    last: 'Último semestre',
    info: (label: string) => `Qué es: ${label}`,
    buy: 'Comprar', sell: 'Vender',
    accountBuy: 'Ingresar', accountSell: 'Retirar',
    depositBuy: 'Contratar', depositSell: 'Cancelar',
    pays: (r: string) => `Paga un ${r} anual`,
    terms: (from: string, to: string) => `Del ${from} al ${to} anual, según el plazo`,
    lot: (p: string, r: string, left: string) => `${p} al ${r}, quedan ${left}`,
  },
  ca: {
    semester: (h: number, y: number) => `${h === 0 ? '1r' : '2n'} semestre de ${y}`,
    round: (n: number, total: number) => `Semestre ${n} de ${total}`,
    cash: 'Diners disponibles',
    reserved: (n: string) => `i ${n} apartats per a impostos`,
    worth: 'El teu patrimoni',
    real: (n: string, y: number) => `${n} en euros de ${y}`,
    market: '«El Mercat»',
    mix: 'On tens els diners',
    cashKey: 'Efectiu',
    groups: { banco: 'Al banc', mercados: 'Als mercats', empresas: 'Empreses' },
    half: 'Avança 6 mesos',
    year: 'Avança 1 any',
    play: 'Reproduïx',
    pause: 'Pausa',
    auto: (n: string) => `Cada semestre ingresses ${n}. Què en fas?`,
    autoNone: 'Deixar-los en efectiu',
    autoBuy: (label: string) => `Comprar: ${label}`,
    have: 'Hi tens',
    gain: 'Guany',
    last: 'Últim semestre',
    info: (label: string) => `Què és: ${label}`,
    buy: 'Comprar', sell: 'Vendre',
    accountBuy: 'Ingressar', accountSell: 'Retirar',
    depositBuy: 'Contractar', depositSell: 'Cancel·lar',
    pays: (r: string) => `Paga un ${r} anual`,
    terms: (from: string, to: string) => `Del ${from} al ${to} anual, segons el termini`,
    lot: (p: string, r: string, left: string) => `${p} al ${r}, queden ${left}`,
  },
};

export function BoardScreen({ state, playing, onChange, onAdvance, onTogglePlay, onOpenCard }: Props) {
  const locale = useGameLocale();
  const c = COPY[locale];
  const [trade, setTrade] = useState<{ id: AssetId; mode: TradeMode } | null>(null);
  const board = availableAssets(state).filter((a) => a.id !== 'efectivo').map((a) => localizeAsset(a, locale));
  const worth = netWorth(state);
  const free = spendable(state);
  const due = taxDue(state);
  const year = currentYear(state);
  const half = currentHalf(state);
  const mix = [
    { label: c.cashKey, color: '#A87A2A', value: state.holdings.efectivo.value },
    ...GROUPS.map((g) => ({
      label: c.groups[g.id],
      color: g.color,
      value: board.filter((a) => groupOf(a) === g.id).reduce((sum, a) => sum + state.holdings[a.id].value, 0),
    })),
  ];
  const open = (id: AssetId, mode: TradeMode) => {
    if (playing) onTogglePlay();
    setTrade({ id, mode });
  };

  const tile = (a: AssetMeta) => {
    const held = state.holdings[a.id].value;
    const { gain, pct } = profit(state, a.id);
    const last = state.lastReturns[a.id];
    const kind = a.id === 'cuenta' ? 'account' : a.id === 'deposito' ? 'deposit' : null;
    const rates = DEPOSIT_TERMS.map((t) => depositRate(state, t.semesters));
    return (
      <article class="sk-tile" key={a.id}>
        <header>
          <h3 class="serif">{a.label}</h3>
          <button class="sk-info" aria-label={c.info(a.label)} onClick={() => onOpenCard(a.id)}>i</button>
        </header>
        {a.profile && <p class="sk-sub">{a.profile}</p>}
        {kind === 'account' && <p class="sk-sub">{c.pays(percent(accountRate(state)))}</p>}
        {kind === 'deposit' && (
          <>
            <p class="sk-sub">{c.terms(percent(Math.min(...rates)), percent(Math.max(...rates)))}</p>
            {state.lots.length > 0 && (
              <ul class="sk-lotbars">
                {state.lots.map((l) => (
                  <li key={l.id}>
                    {c.lot(euros(l.principal), percent(l.rate), timeLeft(l.left, locale))}
                    <div aria-hidden="true"><i style={{ width: `${((l.term - l.left) / l.term) * 100}%` }} /></div>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
        {!kind && <Spark points={priceSeries(a.id, state.startYear, state.round)} />}
        <dl>
          {!kind && last !== undefined && (
            <div><dt>{c.last}</dt><dd class={last >= 0 ? 'pos' : 'neg'}>{signedPercent(last)}</dd></div>
          )}
          <div><dt>{c.have}</dt><dd>{euros(held)}</dd></div>
          <div>
            <dt>{c.gain}</dt>
            <dd class={tone(gain)}>
              {signedEuros(gain)}{Math.round(gain) !== 0 && ` (${signedPercent(pct)})`}
            </dd>
          </div>
        </dl>
        <div class="sk-act">
          <button disabled={free < 1} aria-label={`${kind ? c[`${kind}Buy`] : c.buy}: ${a.label}`} onClick={() => open(a.id, 'buy')}>
            {kind ? c[`${kind}Buy`] : c.buy}
          </button>
          <button disabled={held < 1} aria-label={`${kind ? c[`${kind}Sell`] : c.sell}: ${a.label}`} onClick={() => open(a.id, 'sell')}>
            {kind ? c[`${kind}Sell`] : c.sell}
          </button>
        </div>
      </article>
    );
  };

  return (
    <div class="sk-board">
      <div class="sk-side">
        <div class="sk-when">
          <h1 class="serif">{c.semester(half, year)}</h1>
          <p>{c.round(state.round + 1, TOTAL_ROUNDS)}</p>
          <div class="sk-progress" aria-hidden="true"><i style={{ width: `${(state.round / TOTAL_ROUNDS) * 100}%` }} /></div>
        </div>

        <dl class="sk-money">
          <div>
            <dt>
              {c.cash}
              <button class="sk-info" aria-label={c.info(c.cashKey)} onClick={() => onOpenCard('efectivo')}>i</button>
            </dt>
            <dd>{euros(free)}</dd>
            {due >= 1 && <dd class="sk-sub">{c.reserved(euros(due))}</dd>}
          </div>
          <div>
            <dt>{c.worth}</dt>
            <dd class="big">{euros(worth)}</dd>
            {state.round > 0 && <dd class="sk-sub">{c.real(euros(realNetWorth(state)), state.startYear)}</dd>}
          </div>
          <div>
            <dt>{c.market}</dt>
            <dd>{euros(marketWorth(state))}</dd>
          </div>
        </dl>

        <div class="sk-controls">
          <button class="sk-go" disabled={playing} onClick={() => onAdvance(1)}>{c.half}</button>
          <button disabled={playing} onClick={() => onAdvance(2)}>{c.year}</button>
          <button onClick={onTogglePlay}>{playing ? c.pause : c.play}</button>
        </div>

        <div class="sk-mix">
          <div class="sk-stack" aria-hidden="true">
            {mix.filter((m) => m.value > 0).map((m) => <i key={m.label} style={{ width: `${(m.value / (worth || 1)) * 100}%`, background: m.color }} />)}
          </div>
          <ul aria-label={c.mix}>
            {mix.map((m) => (
              <li key={m.label}>
                <i style={{ background: m.color }} />{m.label}<b>{Math.round((m.value / (worth || 1)) * 100)} %</b>
              </li>
            ))}
          </ul>
        </div>

        <div class="sk-auto">
          <label for="sk-auto">{c.auto(euros(inflate(INCOME_PER_SEMESTER, state)))}</label>
          <select
            id="sk-auto"
            value={state.autoInvest ?? ''}
            onChange={(e) => {
              const id = (e.target as HTMLSelectElement).value as AssetId | '';
              onChange((s) => setAutoInvest(s, id || null));
            }}
          >
            <option value="">{c.autoNone}</option>
            {board.filter((a) => a.id !== 'deposito').map((a) => (
              <option key={a.id} value={a.id}>{c.autoBuy(a.label)}</option>
            ))}
          </select>
        </div>
      </div>

      <div class="sk-main">
        <p class="sk-headline serif">{localizeNews(year, half, newsFor(year, half), locale)}</p>
        <SemesterNotices state={state} />
        {GROUPS.map((g) => {
          const rows = board.filter((a) => groupOf(a) === g.id);
          return rows.length > 0 && (
            <section key={g.id}>
              <h2 class="serif">
                {c.groups[g.id]}
                {g.id === 'empresas' && (
                  <button class="sk-info" aria-label={c.info(c.groups.empresas)} onClick={() => onOpenCard(CLASS_CARD_ID)}>i</button>
                )}
              </h2>
              <div class="sk-tiles">{rows.map(tile)}</div>
            </section>
          );
        })}
      </div>

      {trade && (
        <TradeDialog
          key={`${trade.id}-${trade.mode}`}
          state={state}
          id={trade.id}
          mode={trade.mode}
          onTrade={onChange}
          onClose={() => setTrade(null)}
        />
      )}
    </div>
  );
}
