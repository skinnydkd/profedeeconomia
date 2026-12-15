// src/i18n/games/stonks-ca.ts
import type { AssetCard, AssetId, AssetMeta, Half, LifeEvent, StockId } from '@/lib/games/stonks/types';
import type { Locale } from '@/i18n/locale';
import { NEWS_CA } from './stonks-news-ca';
import { CARD_BODIES_CA } from './stonks-cards-ca';
import type { Milestone } from '@/lib/games/stonks/data/milestones';

export { NEWS_CA, CARD_BODIES_CA };

/**
 * Valencian overlay for Stonks.
 *
 * Everything the player reads during a game is translated: asset labels,
 * company profiles, life events, the 110 semester headlines
 * (stonks-news-ca.ts) and the 29 deep cards (stonks-cards-ca.ts). The parity
 * test in content-parity.test.ts requires every id to be present, so a new
 * headline or card in Spanish fails the suite until it is translated too.
 */

export const ASSETS_CA: Record<AssetId, { label: string; profile?: string }> = {
  efectivo: { label: 'Efectiu' },
  cuenta: { label: 'Compte d’estalvi' },
  deposito: { label: 'Depòsit a termini' },
  deuda: { label: 'Deute públic espanyol' },
  oro: { label: 'Or' },
  vivienda: { label: 'Habitatge a Espanya' },
  bolsa_es: { label: 'Borsa espanyola' },
  sp500: { label: 'Borsa dels EUA' },
  mundial: { label: 'Borsa mundial' },
  bitcoin: { label: 'Criptomoneda' },

  e_apple: { label: 'Electrònica de consum', profile: 'EUA · ix a borsa el 1980' },
  e_msft: { label: 'Programari', profile: 'EUA · ix a borsa el 1986' },
  e_amzn: { label: 'Comerç electrònic', profile: 'EUA · ix a borsa el 1997' },
  e_nvda: { label: 'Semiconductors', profile: 'EUA · ix a borsa el 1999' },
  e_itx: { label: 'Tèxtil', profile: 'Espanya · ix a borsa el 2001' },
  e_nokia: { label: 'Telefonia mòbil', profile: 'Finlàndia · cotitza des del 1994' },
  e_terra: { label: 'Portal d’internet', profile: 'Espanya · ix a borsa el 1999' },
  e_enron: { label: 'Energia', profile: 'EUA · cotitza des del 1986' },
  e_popular: { label: 'Banca', profile: 'Espanya · cotitza des del 1971' },
};

export const LIFE_EVENTS_CA: Record<string, string> = {
  coche: 'Avaria del cotxe.',
  medico: 'Despesa mèdica inesperada.',
  multa: 'Multa de trànsit.',
  electrodom: 'Avaria d’electrodomèstics.',
  reforma: 'Reparació a casa.',
  dental: 'Despesa dental imprevista.',
  viaje: 'Viatge inesperat.',
  paro: 'Et quedes sense faena uns quants mesos.',
  derrama: 'Derrama extraordinària de l’edifici.',
  paga: 'Paga extra de Nadal.',
  herencia: 'Herència familiar.',
  loteria: 'Premi de loteria!',
  devolucion: 'Devolució d’Hisenda.',
  premio: 'Premi per objectius en la faena.',
  cumple: 'Regal d’aniversari.',
  ropausada: 'Venda de roba usada.',
};

/** Key dates on the closing price charts, in the order of MILESTONES. */
export const MILESTONES_CA: Record<StockId, string[]> = {
  e_apple: ['1997: a punt de desaparéixer', '2007: arriba l’iPhone'],
  e_msft: ['2000: esclata la bambolla', '2014: aposta pel núvol'],
  e_amzn: ['1998: es multiplica per deu', '2001: ha perdut més del 80 %'],
  e_nvda: ['2002: cau un 90 % en un any', '2016: els xips de la IA'],
  e_itx: ['2001: ix a borsa', '2020: la pandèmia tanca botigues'],
  e_nokia: ['2000: el màxim', '2007: arriba l’iPhone'],
  e_terra: ['2000: esclata la bambolla', '2005: l’absorbix Telefónica'],
  e_enron: ['2000: el màxim', '2001: la fallida'],
  e_popular: ['2007: esclata la crisi', '2017: venut per un euro'],
};

// ── Accessors used by the components ──────────────────────────────────────

export function localizeMilestone(id: StockId, i: number, m: Milestone, locale: Locale): string {
  return locale === 'ca' ? MILESTONES_CA[id]?.[i] ?? m.text : m.text;
}


/** Overlays the Valencian label and profile; everything else stays as-is. */
export function localizeAsset(a: AssetMeta, locale: Locale): AssetMeta {
  if (locale !== 'ca') return a;
  const ca = ASSETS_CA[a.id];
  if (!ca) return a;
  return { ...a, label: ca.label, profile: ca.profile ?? a.profile };
}

export function localizeLifeEvent(e: LifeEvent, locale: Locale): string {
  return locale === 'ca' ? LIFE_EVENTS_CA[e.id] ?? e.text : e.text;
}

export function localizeNews(year: number, half: Half, fallback: string, locale: Locale): string {
  return locale === 'ca' ? NEWS_CA[`${year}-${half}`] ?? fallback : fallback;
}

export function localizeCard(card: AssetCard | undefined, locale: Locale): AssetCard | undefined {
  if (!card || locale !== 'ca') return card;
  const ca = CARD_BODIES_CA[card.id];
  return ca ? { ...card, title: ca.title, body: ca.body } : card;
}
