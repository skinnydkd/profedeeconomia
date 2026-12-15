/** @jsxImportSource preact */
import type { StockId, Trade } from '@/lib/games/stonks/types';
import { priceSeries, TOTAL_ROUNDS, WINDOW_YEARS } from '@/lib/games/stonks/engine';
import { MILESTONES } from '@/lib/games/stonks/data';
import { localizeMilestone } from '@/i18n/games/stonks-ca';
import { useGameLocale } from '../locale-context';

// Hand-written SVG price lines, no library.

type Point = { round: number; price: number };

/** The small line on a product tile. Decorative: the tile says the figures in text. */
export function Spark({ points }: { points: Point[] }) {
  if (points.length < 2) return <div class="sk-spark" />;
  const prices = points.map((p) => p.price);
  const min = Math.min(...prices);
  const span = Math.max(...prices) - min || 1;
  const path = prices
    .map((v, i) => `${(i / (prices.length - 1)) * 200},${52 - ((v - min) / span) * 48}`)
    .join(' ');
  const up = prices.at(-1)! >= prices[0];
  return (
    <svg class="sk-spark" viewBox="0 0 200 56" preserveAspectRatio="none" aria-hidden="true">
      <polyline
        fill="none"
        stroke={up ? '#1F6E6E' : '#C44E2C'}
        stroke-width="2"
        vector-effect="non-scaling-stroke"
        points={path}
      />
    </svg>
  );
}

export const COPY = {
  es: {
    aria: (name: string, from: number, to: number) => `Precio de ${name} de ${from} a ${to}`,
    bought: 'Compras',
    sold: 'Ventas',
  },
  ca: {
    aria: (name: string, from: number, to: number) => `Preu de ${name} de ${from} a ${to}`,
    bought: 'Compres',
    sold: 'Vendes',
  },
};

/**
 * The whole window for one company, on a log scale: without it, a share that
 * multiplied by a thousand flattens every fall that came before.
 */
export function CompanyChart({ id, name, startYear, trades }: {
  id: StockId; name: string; startYear: number; trades: Trade[];
}) {
  const locale = useGameLocale();
  const c = COPY[locale];
  const points = priceSeries(id, startYear, TOTAL_ROUNDS);
  if (points.length < 2) return null;

  const L = 64, R = 432, T = 52, B = 168;
  // A bankrupt share is worth 0, which has no logarithm: draw it at the floor.
  const floor = Math.min(...points.filter((p) => p.price > 0).map((p) => p.price)) / 3;
  const logs = points.map((p) => Math.log(Math.max(p.price, floor)));
  const min = Math.min(...logs);
  const span = Math.max(...logs) - min || 1;
  const x = (round: number) => L + (round / TOTAL_ROUNDS) * (R - L);
  const y = (log: number) => B - ((log - min) / span) * (B - T);
  const marks = MILESTONES[id].flatMap((m, i) => {
    const at = points.findIndex((p) => p.round === (m.year - startYear) * 2 + m.half + 1);
    return at < 0 ? [] : [{ text: localizeMilestone(id, i, m, locale), px: x(points[at].round), py: y(logs[at]), row: 16 + i * 20 }];
  });
  const ticks = (kind: Trade['kind']) =>
    [...new Set(trades.filter((t) => t.id === id && t.kind === kind).map((t) => t.round))];
  const endYear = startYear + WINDOW_YEARS - 1;

  return (
    <svg viewBox="0 0 440 244" role="img" aria-label={c.aria(name, startYear, endYear)}>
      <line x1={L} y1={B + 6} x2={R} y2={B + 6} stroke="#E5D4BD" />
      {marks.map((m) => <line key={m.text} x1={m.px} y1={m.row + 5} x2={m.px} y2={m.py} stroke="#D4A24C" />)}
      {marks.map((m) => (
        <text key={m.text} class="kf-mark" x={m.px > 240 ? m.px + 4 : m.px - 4} y={m.row} text-anchor={m.px > 240 ? 'end' : 'start'}>{m.text}</text>
      ))}
      <polyline fill="none" stroke="#2A1F18" stroke-width="2" points={points.map((p, i) => `${x(p.round)},${y(logs[i])}`).join(' ')} />
      {marks.map((m) => <circle key={m.text} cx={m.px} cy={m.py} r="4.5" fill="#A87A2A" />)}
      <text x={L} y={B + 24}>{startYear}</text>
      <text x={R} y={B + 24} text-anchor="end">{endYear}</text>
      {(['buy', 'sell'] as const).map((kind, i) => (
        <g key={kind}>
          <text x="0" y={B + 46 + i * 20}>{kind === 'buy' ? c.bought : c.sold}</text>
          {ticks(kind).map((r) => (
            <rect key={r} x={x(r) - 1.5} y={B + 35 + i * 20} width="3" height="12" fill={kind === 'buy' ? '#1F6E6E' : '#C44E2C'} />
          ))}
        </g>
      ))}
    </svg>
  );
}
