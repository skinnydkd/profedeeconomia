# Auditoria dels jocs (2026-12-18)

Abast: Econrisk, Econopoly, Cajút, Insider, Teoria de jocs, Assegurats i Business Game (Stonks s'acaba de refer al PR #401).
Mètode: lectura de codi, tests existents (559 passen), simulacions (500 partides d'Econrisk, 300 d'Econopoly, 4.000 classes d'Assegurats), reproduccions contra els servidors de PartyKit i proves a 375 px en producció.
Llegenda: **[V]** verificat executant o en producció · **[C]** verificat llegint el codi · **[S]** sospita.
Esforç: S (hores) · M (1-2 dies) · L (més).

## Lot A — Errors que trenquen el joc o el text legal (P1)

| Joc | Problema | Esforç |
|---|---|---|
| Legal | `/legal/privacidad/` (ES i CA) encara descriu les lligues de Business Game i Jocs Econòmics guardades a Supabase, retirades el 2026-11-24. També `docs/pendientes-manuales.md:45-47`. [C] | S |
| Econopoly | Al mòbil (≤640 px) `.ep2-panel{display:none}` amaga tots els botons: no es pot jugar. [V producció] | M |
| Econrisk | A 375 px la pàgina fa 633 px d'ample; «Siguiente fase» queda fora de la pantalla i el mapa, sota el plec, amb etiquetes de ~4 px. [V producció] | M |
| Cajút | Si un alumne es reconnecta o recarrega durant la partida, el servidor respon `match-started` abans de comprovar `already-joined` (`party/cajut/state.ts:91-92`): pantalla d'error i no pot tornar. Si està desconnectat més de 2 min, l'esborra del rànquing. [V] | S |
| Cajút | Un codi de sala mal escrit obri una sala sense profe que espera per sempre; `room-not-found` no s'envia mai. Si el profe recarrega en una pestanya nova, perd la sala. [V/C] | S |
| Insider | Els id dels jugadors es publiquen i qualsevol connexió en pot reclamar un: un alumne pot veure qui és l'impostor i la paraula. Cajút té el mateix forat (només permet sabotatge). [V] | M |
| Insider | Accepta àlies duplicats. L'empat elimina sempre l'id més baix. «inflacion» no coincideix amb «Inflación». [V/C] | S |
| Cajút | No valida els missatges del client (Insider sí que té `parseClientMsg`). [C] | S |
| Teoria de jocs | El «si hagueres traït sempre» del dilema reutilitza les jugades reals del bot (`matriz.ts:144`). Contra Tit-for-tat diu 50 quan en realitat serien 14: ensenya el contrari de la lliçó. [V] | S |
| Teoria de jocs | En mode classe, si tothom coopera, «trair» mostra 0 punts en lloc de 5 (`matriz.ts:163`). [V] | S |
| Econopoly | La puntuació final es calcula amb un cicle que no s'ha jugat (passa a expansió abans de `checkVictory`): canvia el guanyador en el 12 % de les partides. [V] | S |

## Lot B — Que el joc ensenye el que diu (P1/P2)

- **Econopoly** [V]:
  - 14 de les 20 notícies no tenen cap efecte, i el «tipus del Banc Central» només es mostra en pantalla.
  - El fons públic crea diners del no-res i no hi ha fallida.
  - Proposta: efectes reals durant N torns; lligar el tipus a hipoteques o crèdit; fallida o hipoteca; guany per ordre de torn compensat. (M)
- **Econrisk** [V]:
  - Marx guanya el 49 % de les partides perquè conquista sense daus.
  - Hi ha cartes que no fan res (recessió global, guerra comercial) o que fan una altra cosa de la que diuen (crisi del 2008).
  - La «fuga de capitals» va del fort al feble, al revés de la realitat.
  - L'empat guanya el primer de la llista.
  - Proposta: reequilibrar i tornar a simular; que les cartes facen el que diuen; desempat per unitats. (S-M)
- **Assegurats** [V Monte Carlo]:
  - Qui només contracta l'obligatori guanya el 64 % de les classes, i la caixa negativa no té cap conseqüència.
  - El rànquing castiga justament el que el debrief predica.
  - Proposta: regla de ruïna (deute amb interés o eliminació) o puntuació ajustada al risc, i tornar a simular. (M)
- **Business Game** [V]:
  - La demanda no depén del preu, i les decisions per defecte perden 53.000 € en la primera ronda.
  - Els préstecs no serveixen per a res.
  - «Terminar partida» no acaba la partida.
  - No té versió en valencià, no apareix a `JUEGOS` ni enllaçat enlloc, du «(prototipo)» al títol i no és `noindex`.
  - **Decisió de Pau**: publicar-lo bé o amagar-lo amb `noindex` fins que estiga llest.
- **Teoria de jocs**: tres afirmacions empíriques massa fortes al debrief (ultimàtum, dictador, cérvol). No esmenta la inducció cap arrere amb un horitzó conegut. En mode classe, la subhasta resol les mateixes ofertes amb els quatre formats, cosa que sembla refutar l'equivalència d'ingressos. (S-M)

## Lot C — Pedagogia, amb el patró de Stonks (P2)

- **Cajút**:
  - Mostrar l'explicació al projector després de cada pregunta i «encertada/fallada, +N» al mòbil.
  - Botó «Següent» en lloc dels 5 s fixos.
  - **Informe per al profe**: % d'encert per pregunta i les 3 pitjors, amb opció d'imprimir. (M)
- **Debrief final** amb els resultats de cada jugador (ara és un text igual per a tothom) a Econrisk, Econopoly, Teoria de jocs i Assegurats. Inclou una gràfica de l'evolució, els esdeveniments i què va passar en la realitat. (M per joc)
- **Codi de classe / llavor compartida** (com a Stonks) a Econrisk, Econopoly i els bots de Teoria de jocs. (M)
- **Insider**:
  - Saltar torn per alumne.
  - Rondes per defecte calculades per a 50 minuts: ara 20 alumnes × 5 rondes són uns 59 min.
  - Els eliminats continuen votant.
  - Definició de la paraula en acabar cada ronda. (M)
- **Llegibilitat al projector**: opcions de Cajút a 14 px, Assegurats a 0,72 rem. (S)

## Lot D — Contingut (P2/P3)

- **Banc de Cajút**: 804 preguntes per idioma, amb el valencià ben traduït.
  - 290 textos amb `*`/`**` sense renderitzar.
  - 63 enunciats «según la unidad…».
  - 3 enunciats que depenen de la pregunta anterior.
  - La correcta és l'opció més llarga en el 40 % dels casos.
  - 43 dades lligades a un any (SMI 2026…) sense data de revisió.
  - Eco 4ESO només té 6 preguntes per unitat.
  - CJD no té test.
- **Insider**:
  - Paraules només en castellà.
  - `imprimir.astro` està tot en castellà i descriu un altre joc (el «Insider» que sap la paraula); la descripció de `juegos.ts` també.
  - «Eres l'impostor» → «Ets l'impostor».
- **Fulls per a imprimir**: Econrisk i Econopoly no inclouen les regles necessàries per a jugar sense la versió digital. Cajút publica totes les respostes en una sola pàgina.
- **Valencià**:
  - «ix la oferta» → «l'oferta».
  - «Consorcio» → «Consorci de Compensació d'Assegurances».
  - Els registres d'Econrisk i Econopoly sempre surten en castellà.
- **Assegurats**: falta una nota de «xifres il·lustratives» i esmentar la sanitat pública al costat de l'assegurança de salut.

## Lot E — Accessibilitat (P2)

- **Contrast insuficient** (per davall d'AA):
  - Oliva `--color-taller3` amb text blanc (Teoria de jocs): 3,8:1.
  - Or #A87A2A amb blanc (Econrisk): 3,8:1.
  - `.subtle` a Cajút: 3,9:1.
- Cap `aria-live` en els canvis de fase.
- Sense `prefers-reduced-motion` (Econrisk, Teoria de jocs, Cajút, Insider).
- Modal de subhasta d'Econopoly sense `role=dialog`.
- Equips d'Econrisk distingits només pel color (teal i verd molt pareguts).

## Ordre proposat

1. **Lot A** en un PR (un sol build). És la part que avui fa que un professor abandone el joc a mitja classe.
2. **Lot B**, un joc per PR o agrupats, començant per Econopoly i Assegurats, que tenen la lliçó al revés.
3. **Lot C**, començant per l'informe del profe a Cajút: és el joc més usat en directe i el canvi més visible.
4. **Lots D i E**, junts amb el joc que es toque en cada moment.
