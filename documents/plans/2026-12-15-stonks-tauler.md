# Stonks: tauler únic, productes bancaris i final per producte

Aprovat per Pau el 2026-12-15. Maqueta: `mockups/stonks-tauler/index.html`. Referent: Build Your Stax.

## Què canvia
1. **Tauler únic** en lloc de notícia → repartiment en % → resultat. Cada producte: línia de preu, saldo i guany acumulat (€ i %). Es compra i es ven en euros; no fer res manté la cartera.
2. **Banc**: compte remunerat, depòsits a 6 mesos, 1 any i 3 anys amb tipus fixat en contractar i pèrdua dels interessos si es cancel·la abans, deute públic.
3. **Ritme**: avançar 6 mesos, 1 any o reproducció contínua. Es para amb un imprevist, un venciment, una empresa que desapareix o un producte nou.
4. **Aportació periòdica**: l'ingrés de cada semestre pot anar sol a un producte. Substituïx el «mantindre sense vendre».
5. **Final**: quadre per producte, d'on ix el patrimoni (ingressos + imprevistos + guanys − impostos), empreses amb nom, gràfic, dates clau, compres i vendes i resultat propi.
6. **Error de Terra**: el valor final es paga en efectiu (Telefónica va pagar uns 3 € per acció); abans es perdia.

Es mantenen codi de classe, notícies, inflació, comissions, impostos, comparativa «I si…» i paritat ES/CA. Les partides guardades abans no es poden continuar.

## Regles del motor
- L'ingrés arriba al començament de cada semestre. Les compres i vendes s'executen a l'instant; l'impost de les vendes es paga en avançar i queda reservat de l'efectiu disponible.
- Les pèrdues compensen guanys posteriors (sense el límit legal de 4 anys: simplificació).
- Interés del dipòsit: tributa al venciment.
- Identitat que comprova un test: `final = rebut + imprevistos + Σ guanys per producte − impostos`.

## Tipus del compte remunerat
- 1974–1993: tipus propi d'M2 (efectiu + vista + estalvi), Banc d'Espanya, Documento de Trabajo 9416 (Cuenca, 1994), quadre 1, mitjana anual. Inclou l'efectiu, que paga 0, i per tant queda un poc per davall del d'una llibreta.
- 2015–2025: dipòsits a la vista de les llars, Boletín Estadístico, quadre 19.7.
- 1971–1973 i 1994–2014: estimació.
- El recàrrec o descompte per termini dels dipòsits és una hipòtesi del joc.
