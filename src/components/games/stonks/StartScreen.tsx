/** @jsxImportSource preact */
import { useEffect, useState } from 'preact/hooks';
import { normalizeCode } from '@/lib/games/stonks/engine';
import { useGameLocale } from '../locale-context';

// Start / continue screen. Shown when phase === 'start'.

interface Props {
  hasSave: boolean;
  /** `code` is '' for an ordinary game, or the class code everybody shares. */
  onStart: (code: string) => void;
  onContinue: () => void;
}

export const COPY = {
  es: {
    title: 'Stonks',
    intro:
      'Te tocan 25 años al azar entre 1971 y 2025 para mover tu dinero entre el banco, los mercados y empresas sin nombre. ' +
      'Enfrente tienes a «El Mercado», que se limita a comprar el índice mundial y no vender nunca. ' +
      'Comprar y vender cuesta comisiones e impuestos, y la inflación se lleva su parte de todo. Al final sabrás qué empresas eran.',
    continue: 'Continuar partida',
    start: 'Empezar',
    startClass: 'Empezar la partida de clase',
    codeLabel: 'Código de clase (opcional)',
    codeHint:
      'Con el mismo código, toda la clase juega los mismos 25 años, con las mismas empresas y los mismos imprevistos, ' +
      'y los resultados se pueden comparar. Sirve cualquier palabra.',
    generate: 'Generar un código',
  },
  ca: {
    title: 'Stonks',
    intro:
      'Et toquen 25 anys a l’atzar entre 1971 i 2025 per a moure els diners entre el banc, els mercats i empreses sense nom. ' +
      'Enfront tens «El Mercat», que es limita a comprar l’índex mundial i no ven mai. ' +
      'Comprar i vendre costa comissions i impostos, i la inflació se’n du la seua part de tot. Al final sabràs quines empreses eren.',
    continue: 'Continua la partida',
    start: 'Comença',
    startClass: 'Comença la partida de classe',
    codeLabel: 'Codi de classe (opcional)',
    codeHint:
      'Amb el mateix codi, tota la classe juga els mateixos 25 anys, amb les mateixes empreses i els mateixos imprevistos, ' +
      'i els resultats es poden comparar. Val qualsevol paraula.',
    generate: 'Genera un codi',
  },
};

// No 0/O or 1/I: the code is read aloud and copied from a projector.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const randomCode = (): string =>
  Array.from({ length: 5 }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join('');

export function StartScreen({ hasSave, onStart, onContinue }: Props) {
  const c = COPY[useGameLocale()];
  const [code, setCode] = useState('');

  // A teacher can share the link with the code in it: /juegos/stonks/?clase=AULA3
  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get('clase');
    if (fromUrl) setCode(normalizeCode(fromUrl));
  }, []);

  return (
    <div class="sk-phone sk-start">
      <h1 class="sk-year serif">{c.title}</h1>
      <p class="sk-intro">{c.intro}</p>

      <div class="sk-class">
        <label for="sk-class-code">{c.codeLabel}</label>
        <div class="sk-class-row">
          <input
            id="sk-class-code"
            type="text"
            autocomplete="off"
            autocapitalize="characters"
            spellcheck={false}
            maxLength={12}
            value={code}
            aria-describedby="sk-class-hint"
            onInput={(e) => setCode(normalizeCode((e.target as HTMLInputElement).value))}
          />
          <button type="button" class="sk-link" onClick={() => setCode(randomCode())}>
            {c.generate}
          </button>
        </div>
        <p id="sk-class-hint" class="sk-note">{c.codeHint}</p>
      </div>

      {hasSave && (
        <button class="sk-cta ghost" onClick={onContinue}>
          {c.continue}
        </button>
      )}
      <button class="sk-cta" onClick={() => onStart(code)}>
        {code ? c.startClass : c.start}
      </button>
    </div>
  );
}
