# Stonks: mantindre la cartera, partida de classe i comparatives

*Aprovat per Pau el 2-12-2026 (quatre millores triades d'una llista de quatre). Parteix del replanteig de `docs/superpowers/specs/2026-09-04-stonks-replanteig-design.md`.*

## Problemes

1. El repartiment torna a 0 % cada semestre: cal marcar el 100 % cinquanta vegades. I «deixar-la com està» no es pot fer: qualsevol repartiment rebalanceja cap als percentatges i paga comissió i impostos.
2. Cada alumne rep una finestra, unes empreses i uns imprevistos diferents, així que una classe no pot comparar resultats.
3. El resultat de cada semestre diu què ha fet cada actiu, però no quant hi tenia el jugador ni quants euros ha guanyat o perdut.
4. Al final només es compara amb «El Mercado».

## Què es fa

### 1. Mantindre
- La pantalla de repartiment arranca amb l'últim repartiment confirmat (el que ja no es pot comprar queda sense assignar).
- Botó «Mantener sin vender»: no es ven res; l'ingrés del semestre es compra segons l'últim repartiment. Paga comissió només per la compra i cap impost (excepte plusvàlues pendents d'una venda forçada). No apareix al primer semestre.
- Confirmar el mateix repartiment continua sent rebalancejar, amb el seu cost a la vista. La diferència entre les dues opcions és part de la lliçó.

### 2. Partida de classe
- Camp «Código de clase» a la pantalla inicial, amb botó per a generar-ne un. Qualsevol text val («1BACH-A»): el codi és la llavor del sorteig. Sense servidor.
- Amb codi, finestra, empreses i imprevistos són idèntics per a tots, també si es reprén la partida. `?clase=CODI` a l'URL l'ompli.
- El codi es veu a la introducció i al final.

### 3. La meua cartera al resultat
- Per actiu: quant hi tenia i quants euros ha guanyat o perdut. Damunt, la rendibilitat del semestre de la cartera sencera.

### 4. Què hauria passat si
- Taula final amb tres carteres de referència sobre la mateixa finestra, a més del jugador i «El Mercado»: tot en depòsits, 60 % borsa mundial i 40 % deute, tot en borsa espanyola. Compren amb cada ingrés i no venen mai, com «El Mercado», i no patixen imprevistos.
- Columnes: final després d'impostos, en poder adquisitiu de l'any inicial i major caiguda del patrimoni.
- Línia amb el total aportat en euros de l'any inicial (5.000 + 50 × 3.000 = 155.000 €), que és el llistó per a saber si s'ha guanyat poder de compra.

## Fora d'abast

Rànquing de classe en línia, exportar resultats, rebalanceig a les carteres de referència.

## Fitxers

`src/lib/games/stonks/{types,engine,references}.ts` i tests, `src/components/games/stonks/{StonksGame,StartScreen,WindowIntro,AllocateScreen,ResultScreen,FinalScreen}.tsx`, `stonks.css`.
