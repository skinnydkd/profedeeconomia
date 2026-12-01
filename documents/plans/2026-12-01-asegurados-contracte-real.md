# Asegurados: contracte real

*Aprovat per Pau l'1-12-2026. Substitueix el balanç del disseny de juny (`docs/superpowers/specs/2026-06-18-juego-seguros-design.md`) només en el mode nou; el mode ràpid conserva aquelles regles.*

## El problema

Al joc actual tindre un segur vol dir no pagar res mai. Això ensenya la transferència del risc, però no com és un contracte: no hi ha franquícia, ni exclusions, ni modalitats, ni segur obligatori, ni conseqüències de donar un part.

## Decisions

- **Dos modes** a la pantalla inicial: «ràpid» (regles de juny, sense canvis) i «contracte complet» (per defecte).
- **Imprevist compartit** per ronda, com ara, més una targeta catastròfica (riuada) que paga el Consorci de Compensació d'Assegurances.
- Mateix format: una pantalla projectada, el professor marca les decisions.

## Mode «contracte complet»

Cada segur té dues modalitats i cada línia ensenya un tret del contracte:

| Segur | Bàsica | Completa | Exclusió |
|---|---|---|---|
| Mòbil | només robatori | + trencament accidental | furt per descuit |
| Cotxe/moto (obligatori) | tercers | tot risc, franquícia 100 € en danys propis | alcohol: l'asseguradora paga i repetix contra tu |
| Llar | franquícia 150 € | sense franquícia | falta de manteniment |
| Salut | amb copagament (100 €) | sense copagament | dental |
| Resp. civil | límit 1.000 € | sense límit en el joc | dany intencionat (art. 19 LCS) |

- **Recàrrec per sinistralitat**: cada part que paga l'asseguradora puja un 20 % la prima d'eixe segur per a eixe equip (màxim +60 %). No es reinicia donant de baixa la pòlissa.
- **Riuada**: la paga el Consorci a qui té pòlissa de llar, en qualsevol modalitat; no compta com a part.
- **Primes**: pèrdua esperada que paga l'asseguradora (o el Consorci) més un recàrrec del 15-30 %. Un test ho comprova per a cada modalitat.
- **Balanç**: els imprevistos rars (reclamació, incendi, riuada, xoc amb culpa) costen 1.500-2.000 € i l'ingrés per ronda puja a 700 € (350 € en el mode ràpid). Simulació de 4.000 partides: amb tot en modalitat completa s'acaba amb 1.409 € de mitjana (±555, 1,6 % en negatiu); amb només l'obligatori, 2.572 € (±1.854, 9,3 % en negatiu).
- **Debrief**: s'afig què va pagar cada equip tot i tindre pòlissa (lletra menuda) i el compte de l'asseguradora (primes cobrades, indemnitzacions, resultat).

## Fora d'abast

Carència, infrassegur i regla proporcional, imprevistos individuals per equip, versió imprimible.

## Fitxers

`src/lib/games/seguros/{types,data,engine,engine.test}.ts`, `src/components/games/seguros/*`, `src/i18n/games/seguros-ca.ts`, tests de paritat, `src/lib/juegos.ts` i `src/i18n/juegos-ca.ts` (nota d'aula).
