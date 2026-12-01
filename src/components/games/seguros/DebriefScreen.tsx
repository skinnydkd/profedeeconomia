/** @jsxImportSource preact */
import type { GameState } from '@/lib/games/seguros/types';
import { debriefStats, insurerAccount, ranking } from '@/lib/games/seguros/engine';
import { useGameLocale } from '../locale-context';
import { localizeTeamName } from '@/i18n/games/seguros-ca';

interface Props {
  state: GameState;
  onRestart: () => void;
}

export const COPY = {
  es: {
    kicker: 'Fin de la partida',
    gana: (name: string, cash: number) => `Gana ${name} con ${cash} €`,
    equipo: 'Equipo',
    saldo: 'Saldo',
    primas: 'Primas',
    danosPagados: 'Daños pagados',
    danosEvitados: 'Daños evitados',
    letraPequena: 'Pagado teniendo póliza',
    paraDebatir: 'Para debatir en clase',
    moraleja:
      'El seguro no sirve para ganar dinero: sirve para que un golpe de mala suerte no te arruine. De media, asegurarse cuesta algo más que no hacerlo, porque la prima incluye un recargo sobre la pérdida esperada: en la responsabilidad civil, un 8 % de probabilidad por 1.200 € da 96 € por ronda, y la prima es de 115 €. Por eso compensa asegurar lo que no podrías pagar y asumir tú lo pequeño.',
    moralejaCompleto:
      'Tener seguro no es estar cubierto de todo. La modalidad, la franquicia, el límite y las exclusiones deciden cuánto paga la compañía, y están escritas en la póliza antes de firmarla. La regla de fondo no cambia: compensa asegurar lo que no podrías pagar (una reclamación, un incendio) y asumir tú lo pequeño.',
    aseguradora: 'La cuenta de la aseguradora',
    primasCobradas: 'Primas cobradas',
    indemnizaciones: 'Indemnizaciones pagadas',
    resultado: 'Resultado',
    consorcio: (n: number) => `Aparte, el Consorcio de Compensación de Seguros pagó ${n} € por la riada.`,
    aseguradoraGana:
      'La aseguradora ha cobrado más de lo que ha pagado. Ese margen sale del recargo que lleva cada prima sobre la pérdida esperada, y con él paga sus gastos y obtiene su beneficio. De la prima de hogar sale además el recargo que financia al Consorcio.',
    aseguradoraPierde:
      'Esta vez la aseguradora ha pagado más de lo que ha cobrado. Con tan pocos clientes y el mismo imprevisto para todos puede pasar; una aseguradora real reparte el riesgo entre miles de pólizas que no sufren el siniestro a la vez.',
    nuevaPartida: 'Nueva partida',
    verdictSinImprevisto: 'Pagó seguros pero no tuvo ningún imprevisto: tranquilidad que no necesitó… esta vez.',
    verdictACuenta: 'Estar asegurado le salió a cuenta: evitó más de lo que pagó en primas.',
    verdictCaro: 'Pagó más en primas de lo que le habría costado el riesgo… esta partida.',
    verdictTablas: 'Quedó en tablas entre primas y daños.',
    verdictLetra: (n: number) => ` De sus daños, ${n} € los pagó teniendo póliza: franquicias, límites y exclusiones.`,
  },
  ca: {
    kicker: 'Fi de la partida',
    gana: (name: string, cash: number) => `Guanya ${name} amb ${cash} €`,
    equipo: 'Equip',
    saldo: 'Saldo',
    primas: 'Primes',
    danosPagados: 'Danys pagats',
    danosEvitados: 'Danys evitats',
    letraPequena: 'Pagat tenint pòlissa',
    paraDebatir: 'Per a debatre a classe',
    moraleja:
      'L\'assegurança no servix per a guanyar diners: servix perquè un colp de mala sort no t\'arruïne. De mitjana, assegurar-se costa una mica més que no fer-ho, perquè la prima inclou un recàrrec sobre la pèrdua esperada: en la responsabilitat civil, un 8 % de probabilitat per 1.200 € dona 96 € per ronda, i la prima és de 115 €. Per això compensa assegurar el que no podries pagar i assumir tu el que és xicotet.',
    moralejaCompleto:
      'Tindre assegurança no és estar cobert de tot. La modalitat, la franquícia, el límit i les exclusions decidixen quant paga la companyia, i estan escrites en la pòlissa abans de firmar-la. La regla de fons no canvia: compensa assegurar el que no podries pagar (una reclamació, un incendi) i assumir tu el que és xicotet.',
    aseguradora: 'El compte de l\'asseguradora',
    primasCobradas: 'Primes cobrades',
    indemnizaciones: 'Indemnitzacions pagades',
    resultado: 'Resultat',
    consorcio: (n: number) => `A banda, el Consorcio de Compensación de Seguros va pagar ${n} € per la riuada.`,
    aseguradoraGana:
      'L\'asseguradora ha cobrat més del que ha pagat. Eixe marge ix del recàrrec que porta cada prima sobre la pèrdua esperada, i amb ell paga les seues despeses i obté el seu benefici. De la prima de llar ix a més el recàrrec que finança el Consorcio.',
    aseguradoraPierde:
      'Esta vegada l\'asseguradora ha pagat més del que ha cobrat. Amb tan pocs clients i el mateix imprevist per a tots pot passar; una asseguradora real repartix el risc entre milers de pòlisses que no patixen el sinistre alhora.',
    nuevaPartida: 'Nova partida',
    verdictSinImprevisto: 'Va pagar segurs però no va tindre cap imprevist: tranquil·litat que no va necessitar… esta vegada.',
    verdictACuenta: 'Estar assegurat li va eixir a compte: va evitar més del que va pagar en primes.',
    verdictCaro: 'Va pagar més en primes del que li hauria costat el risc… esta partida.',
    verdictTablas: 'Va quedar en taules entre primes i danys.',
    verdictLetra: (n: number) => ` Dels seus danys, ${n} € els va pagar tenint pòlissa: franquícies, límits i exclusions.`,
  },
};

function verdict(net: number, damages: number, c: typeof COPY['es']): string {
  if (damages === 0 && net < 0) return c.verdictSinImprevisto;
  if (net > 0) return c.verdictACuenta;
  if (net < 0) return c.verdictCaro;
  return c.verdictTablas;
}

export default function DebriefScreen({ state, onRestart }: Props) {
  const locale = useGameLocale();
  const c = COPY[locale];
  const completo = state.config.mode === 'completo';
  const winner = ranking(state)[0];
  const rows = debriefStats(state).sort((a, b) => b.cash - a.cash);
  const acc = insurerAccount(state);
  return (
    <div class="sg">
      <span class="sg__kicker">{c.kicker}</span>
      <h1>{c.gana(localizeTeamName(winner.name, locale), winner.cash)}</h1>

      <div class="sg-scroll">
        <table class="sg-grid">
          <thead>
            <tr>
              <th>{c.equipo}</th><th>{c.saldo}</th><th>{c.primas}</th><th>{c.danosPagados}</th>
              {completo && <th>{c.letraPequena}</th>}
              <th>{c.danosEvitados}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{localizeTeamName(r.name, locale)}</td>
                <td class="cash">{r.cash} €</td>
                <td class="prima">{r.premiums} €</td>
                <td class="prima">{r.damages} €</td>
                {completo && <td class="prima">{r.finePrint} €</td>}
                <td class="prima">{r.avoided} €</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {completo && (
        <>
          <h2>{c.aseguradora}</h2>
          <dl class="sg-account">
            <div><dt>{c.primasCobradas}</dt><dd>{acc.premiums} €</dd></div>
            <div><dt>{c.indemnizaciones}</dt><dd>{acc.claims} €</dd></div>
            <div><dt>{c.resultado}</dt><dd>{acc.result} €</dd></div>
          </dl>
          <p>
            {acc.result > 0 ? c.aseguradoraGana : c.aseguradoraPierde}
            {acc.consorcio > 0 && ` ${c.consorcio(acc.consorcio)}`}
          </p>
        </>
      )}

      <h2>{c.paraDebatir}</h2>
      <ul>
        {rows.map((r) => (
          <li key={r.id}>
            <strong>{localizeTeamName(r.name, locale)}:</strong> {verdict(r.net, r.damages, c)}
            {completo && r.finePrint > 0 && c.verdictLetra(r.finePrint)}
          </li>
        ))}
      </ul>
      <p><em>{completo ? c.moralejaCompleto : c.moraleja}</em></p>

      <button class="sg-btn sg-btn--ghost" onClick={onRestart}>{c.nuevaPartida}</button>
    </div>
  );
}
