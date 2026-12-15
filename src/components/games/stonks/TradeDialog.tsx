/** @jsxImportSource preact */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { AssetId, GameState } from '@/lib/games/stonks/types';
import {
  buy, sell, openDeposit, cancelDeposit, depositRate, accountRate, spendable, taxDue, tradeRate,
} from '@/lib/games/stonks/engine';
import { DEPOSIT_TERMS, assetMeta } from '@/lib/games/stonks/data';
import { cardFor } from '@/lib/games/stonks/data/cards';
import { localizeAsset, localizeCard } from '@/i18n/games/stonks-ca';
import { useGameLocale } from '../locale-context';
import { euros, percent } from './format';

// Buy or sell one product, in euros. Previews run the engine's own buy/sell,
// so the figure shown is the figure charged.

export type TradeMode = 'buy' | 'sell';

export const COPY = {
  es: {
    title: { buy: 'Comprar', sell: 'Vender' },
    account: { buy: 'Ingresar', sell: 'Retirar' },
    deposit: { buy: 'Contratar', sell: 'Cancelar' },
    amount: 'Cantidad en euros',
    have: { buy: (n: string) => `Tienes ${n} disponibles.`, sell: (n: string) => `Tienes ${n} invertidos.` },
    all: 'Todo',
    commission: (n: string) => `Comisión: ${n}.`,
    noCommission: 'Sin comisión.',
    tax: (n: string) => `Impuesto por lo ganado: ${n}. Se paga al avanzar y te lo apartamos del disponible.`,
    noTax: 'No añade impuestos.',
    rate: (r: string) => `Este año paga un ${r} anual.`,
    term: 'Plazo',
    terms: { 1: '6 meses', 2: '1 año', 6: '3 años' } as Record<number, string>,
    perYear: (r: string) => `${r} anual`,
    back: (n: string, t: string) => `Al cabo de ${t} cobrarás ${n}. Si lo cancelas antes, recuperas lo que pusiste y pierdes los intereses.`,
    lot: (p: string, left: string) => `${p} puestos, quedan ${left}`,
    lose: (p: string, i: string) => `Recuperas ${p} y pierdes ${i} de intereses.`,
    cancelLot: 'Cancelar este depósito',
    close: 'Cerrar',
  },
  ca: {
    title: { buy: 'Comprar', sell: 'Vendre' },
    account: { buy: 'Ingressar', sell: 'Retirar' },
    deposit: { buy: 'Contractar', sell: 'Cancel·lar' },
    amount: 'Quantitat en euros',
    have: { buy: (n: string) => `Tens ${n} disponibles.`, sell: (n: string) => `Hi tens ${n} invertits.` },
    all: 'Tot',
    commission: (n: string) => `Comissió: ${n}.`,
    noCommission: 'Sense comissió.',
    tax: (n: string) => `Impost pel que has guanyat: ${n}. Es paga en avançar i te l’apartem del disponible.`,
    noTax: 'No afig impostos.',
    rate: (r: string) => `Enguany paga un ${r} anual.`,
    term: 'Termini',
    terms: { 1: '6 mesos', 2: '1 any', 6: '3 anys' } as Record<number, string>,
    perYear: (r: string) => `${r} anual`,
    back: (n: string, t: string) => `Al cap de ${t} cobraràs ${n}. Si el cancel·les abans, recuperes el que hi vas posar i perds els interessos.`,
    lot: (p: string, left: string) => `${p} posats, queden ${left}`,
    lose: (p: string, i: string) => `Recuperes ${p} i perds ${i} d’interessos.`,
    cancelLot: 'Cancel·la este depòsit',
    close: 'Tanca',
  },
};

/** '6 meses', '1 año', '2 años y 6 meses' → shared by the dialog and the tile. */
export function timeLeft(semesters: number, locale: 'es' | 'ca'): string {
  const years = Math.floor(semesters / 2);
  const es = locale === 'es';
  const parts: string[] = [];
  if (years) parts.push(`${years} ${es ? (years > 1 ? 'años' : 'año') : (years > 1 ? 'anys' : 'any')}`);
  if (semesters % 2) parts.push(es ? '6 meses' : '6 mesos');
  return parts.join(es ? ' y ' : ' i ');
}

interface Props {
  state: GameState;
  id: AssetId;
  mode: TradeMode;
  /** Receives the state after the trade. */
  onTrade: (next: (s: GameState) => GameState) => void;
  onClose: () => void;
}

export function TradeDialog({ state, id, mode, onTrade, onClose }: Props) {
  const locale = useGameLocale();
  const c = COPY[locale];
  const ref = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState('');
  const [term, setTerm] = useState<number>(2);
  useEffect(() => ref.current?.showModal(), []);
  // Native close, so the browser returns the focus to the button that opened it;
  // the dialog's close event then calls onClose.
  const close = () => ref.current?.close();

  const isDeposit = id === 'deposito';
  const label = localizeAsset(assetMeta[id], locale).label;
  const verb = (isDeposit ? c.deposit : id === 'cuenta' ? c.account : c.title)[mode];
  const max = mode === 'buy' ? spendable(state) : state.holdings[id].value;
  // Whole euros on screen; asking for all of them means the cents as well.
  const typed = Number(text);
  const amount = typed >= Math.floor(max) ? max : typed;
  const valid = Number.isInteger(typed) && typed >= 1 && typed <= Math.ceil(max);
  const commission = valid ? amount * tradeRate(state, id) : 0;
  const tax = valid && mode === 'sell' ? taxDue(sell(state, id, amount)) - taxDue(state) : 0;
  const intro = localizeCard(cardFor(id), locale)?.body[0];

  const submit = (e: Event) => {
    e.preventDefault();
    if (!valid) return;
    onTrade((s) =>
      isDeposit ? openDeposit(s, term, amount) : mode === 'buy' ? buy(s, id, amount) : sell(s, id, amount));
    close();
  };

  return (
    <dialog ref={ref} class="sk-dialog" aria-labelledby="sk-trade-title" onClose={onClose}>
      <h2 id="sk-trade-title" class="serif">{verb}: {label}</h2>

      {isDeposit && mode === 'sell' ? (
        <ul class="sk-lots">
          {state.lots.map((l) => (
            <li key={l.id}>
              <strong>{c.lot(euros(l.principal), timeLeft(l.left, locale))}</strong>
              <span>{c.lose(euros(l.principal), euros(l.value - l.principal))}</span>
              <button type="button" onClick={() => { onTrade((s) => cancelDeposit(s, l.id)); close(); }}>
                {c.cancelLot}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <form id="sk-trade" onSubmit={submit}>
          {mode === 'buy' && <p>{intro}</p>}
          {id === 'cuenta' && <p>{c.rate(percent(accountRate(state)))}</p>}

          {isDeposit && (
            <fieldset class="sk-terms">
              <legend>{c.term}</legend>
              {DEPOSIT_TERMS.map((t) => (
                <label key={t.semesters}>
                  <input type="radio" name="term" checked={term === t.semesters} onChange={() => setTerm(t.semesters)} />
                  <span>{c.terms[t.semesters]}</span>
                  <b>{c.perYear(percent(depositRate(state, t.semesters)))}</b>
                </label>
              ))}
            </fieldset>
          )}

          <label for="sk-amount">{c.amount}</label>
          <div class="sk-amount">
            <input
              id="sk-amount"
              type="number"
              inputMode="numeric"
              min="1"
              max={Math.ceil(max)}
              step="1"
              value={text}
              autofocus
              aria-describedby="sk-have sk-cost"
              onInput={(e) => setText((e.target as HTMLInputElement).value)}
            />
            {[0.25, 0.5].map((f) => (
              <button type="button" key={f} onClick={() => setText(String(Math.floor(max * f)))}>{f * 100} %</button>
            ))}
            <button type="button" onClick={() => setText(String(Math.floor(max)))}>{c.all}</button>
          </div>
          <p id="sk-have">{c.have[mode](euros(max))}</p>
          <p id="sk-cost" aria-live="polite">
            {valid && (isDeposit
              ? c.back(euros(amount * (1 + depositRate(state, term)) ** (term / 2)), c.terms[term])
              : [
                  commission > 0 ? c.commission(euros(commission)) : c.noCommission,
                  mode === 'sell' ? (tax >= 1 ? c.tax(euros(tax)) : c.noTax) : '',
                ].join(' '))}
          </p>
        </form>
      )}

      <div class="sk-dialog-act">
        <button type="button" onClick={close}>{c.close}</button>
        {!(isDeposit && mode === 'sell') && (
          <button type="submit" form="sk-trade" class="sk-go" disabled={!valid}>{verb}</button>
        )}
      </div>
    </dialog>
  );
}
