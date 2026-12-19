---
asignatura: eco-1bach
material: dossier-mercat
title: "Dossier UD4 «El mercado» — solucionario y guía"
tipo: solucionario
lang: es
estado: publicado
---

> NO SE REPARTE. Material del alumnado: [`dossier-mercat.pdf`](dossier-mercat.pdf) (10 páginas A4).
> Hoja del profesor con los gemelos: [`bessons-mercat.pdf`](bessons-mercat.pdf). **Ni este MD ni
> los gemelos van al Drive del alumnado.**

**Qué es.** Los apuntes de la UD4 ([`apunts-mercat.html`](apunts-mercat.html)) más tres cosas:

- el apartado **9 · Quién paga un impuesto**, porque la incidencia ha pasado de la UD5 a la UD4;
- los ejercicios del Drive «Ejercicios Prácticos Tema 4 (OyD, Elasticidad) 1BACH», traducidos y corregidos;
- un sistema para que la IA en casa no les sirva de nada.

**Regenerar:** `python _grafics.py && python _dossier.py && python _bessons.py`. Después hay que imprimir
los PDF con el comando de Chrome que hay al final de [`apunts-mercat-SOLUCIONARI.md`](apunts-mercat-SOLUCIONARI.md).
`_dossier.py` lee `apunts-mercat.html`, así que **un cambio en los apuntes llega al dossier** cuando se regenera.

## El sistema clase / casa / gemelo

- **Ejercicios de CLASE:** 1-6, 8, 9, 11, 12, 14, 16, 19, 21, 23, 25 y 27. Se hacen en pareja en el aula.
- **Ejercicios de CASA:** 7, 10, 13, 15, 17, 18, 20, 22, 24 y 26. Llevan la solución al final del dossier.
- **Gemelo:** cada ejercicio de casa tiene uno en `bessons-mercat.pdf`. Se hace al inicio de la sesión
  siguiente, 10 minutos, en papel. Los controles se montan con gemelos.
- **«Predice»:** en el 2, el 5, el 9, el 12 y el 25. Se contesta en voz alta antes de calcular. Si lo
  dejas para después, ya no sirve.

## Ejercicios 1-11

Las soluciones están en [`apunts-mercat-SOLUCIONARI.md`](apunts-mercat-SOLUCIONARI.md), porque son los
mismos ejercicios con la misma numeración.

## Ejercicios nuevos · respuestas

### 12 · Un impuesto sobre la alcachofa (3 €/docena)

- **Predice:** paga más el comprador.
- **a)** Q<sub>s</sub>' = 20(P − 3) = **20P − 60**.
- **b)** 120 − 10P = 20P − 60 → 180 = 30P → **P = 6 €** y Q = **60**. El comprador paga **6 €**; la
  cooperativa se queda con **3 €**.
- **c)** El comprador soporta **2 €** (de 4 a 6) y el vendedor **1 €** (de 4 a 3). 2 + 1 = 3 ✔
- **d)** E<sub>s</sub> = 20 · 4/80 = **1** y |E<sub>d</sub>| = **0,5**. Paga más quien reacciona menos:
  encaja con la regla.
- **e)** Recaudación 3 × 60 = **180 €**. Se dejan de vender 80 − 60 = **20 docenas**.

### 14 · El cacao en polvo

| | Curva | Hacia | P | Q |
|---|---|---|---|---|
| 1. Baja la leche (complementario) | demanda | derecha | ↑ | ↑ |
| 2. Sube la vaina de cacao | oferta | izquierda | ↑ | ↓ |
| 3. Paga a los estudiantes | demanda | derecha | ↑ | ↑ |
| 4. Mejora el proceso | oferta | derecha | ↓ | ↑ |

El 1 es el que fallan: la leche es **complementaria**, no un coste del cacao.

### 16 · Un mercado de principio a fin

- **a)** 200 − 2P = 50 + 3P → **P = 30**, **Q = 140**. Comprobación: 50 + 90 = 140 ✔
- **b)** La demanda corta los ejes en P = 100 y Q = 200; la oferta empieza en Q = 50 cuando P = 0.
- **c)** A 20 €: Q<sub>d</sub> = 160 y Q<sub>s</sub> = 110, **faltan 50**. A 40 €: Q<sub>d</sub> = 120 y
  Q<sub>s</sub> = 170, **sobran 50**.

### 19 · Un precio máximo de 30 € (la trampa, deliberada)

El equilibrio es 150 − 3P = 2P + 40 → **P = 22 €**, Q = 84. Un máximo de 30 € está **por encima**, así que
**no tiene efecto** y no genera ningún problema. Si calculan a 30 € salen Q<sub>d</sub> = 60 y Q<sub>s</sub> = 100 y
dirán «excedente de 40». Es el error que busca el ejercicio: un precio máximo no obliga a vender a ese precio.

### 21 · El salario mínimo

- **a)** 300 − 10W = 100 + 10W → **W = 10 €/h** y Q = **200**.
- **b)** A 12 €: Q<sub>d</sub> = **180** y Q<sub>s</sub> = **220**.
- **c)** **Paro de 40**. Se trabajan 180, que son 20 menos que antes.
- **d)** **Ganan** quienes conservan el empleo, porque cobran 12 en lugar de 10. **Pierden** los 20
  que lo pierden y las empresas. Los 20 que se suman a buscar trabajo tampoco lo encuentran. Enlaza
  con la nota del apartado 8: el mercado de trabajo real se discute con datos en la UD6.

### 23 · De 10 a 12 €

Q −50/500 = −10 %; P +2/10 = +20 % → E<sub>d</sub> = **−0,5**, **inelástica**.

### 25 · Las camisetas

- **a)** Q −50/200 = −25 %; P +5/30 ≈ +16,67 % → E<sub>d</sub> = **−1,5**, **elástica**.
- **b)** Antes 30 × 200 = **6.000 €**; después 35 × 150 = **5.250 €**. Ingresa **750 € menos**: no
  fue buena idea.
- **c)** Con demanda elástica, la cantidad cae más de lo que sube el precio, y el ingreso baja.

### 27 · La bisutería barata

- **a)** La oferta va a la **izquierda**: P ↑ y Q ↓.
- **b)** 50.000 − 300P = 10.000 + 200P → **P = 80 €** y **Q = 26.000**.
- **c)** A 20 €: Q<sub>d</sub> = 44.000 y Q<sub>s</sub> = 14.000. **Escasez de 30.000**; se venden 14.000.
- **d)** 50.000 − 300P = 8.000 + 200P → **P = 84 €** y **Q = 24.800**.
- **e)** A 15 €, Q = 45.500; a 20 €, Q = 44.000. Q: −1.500/45.500 ≈ −3,30 %; P: +33,3 % →
  E<sub>d</sub> = −9/91 ≈ **−0,10**, **muy inelástica**. Una subida de precio hace aumentar el ingreso.
- **f)** Sobre todo el **comprador**, porque la demanda es inelástica.
- **Aviso:** con los precios de 15-20 € la demanda es inelástica, pero el equilibrio es 80 €. En
  el equilibrio, E<sub>d</sub> = −300 · 80/26.000 ≈ −0,92. Si alguien lo calcula ahí, también está bien hecho:
  es un buen momento para recordar que la elasticidad cambia a lo largo de la recta.

## Ejercicios del Drive: qué se ha corregido

| Drive | En el dossier | Problema | Corrección |
|---|---|---|---|
| Ej 1, 2 | 14, 15 | — | traducidos |
| Ej 3 | 16 | — | se añade la situación a 20 € y a 40 € |
| Ej 4 | 17 | — | — |
| Ej 5a | 18 | el equilibrio inicial no sale redondo (400/7) | se pregunta solo por el signo del cambio |
| **Ej 5b** | — | **enunciado cortado**, y el equilibrio sale negativo | **eliminado** |
| **Ej 6** | 19 | el máximo (30) está por encima del equilibrio (22) y no tiene efecto, pero el enunciado pregunta «qué problema genera» | **se mantiene como trampa**, con pista |
| Ej 7 | — | no existe (la numeración salta del 6 al 8) | renumerado |
| **Ej 8** | 20 | el máximo de 40 está por encima del equilibrio (26,67) y no genera escasez | **máximo de 20** → Q<sub>d</sub> 400, Q<sub>s</sub> 300, escasez de 100 |
| **Ej 9** | 21 | dice que el equilibrio es 10 €, pero con sus funciones sale 13,33 € y el mínimo de 12 no actúa | oferta **100 + 10W** → equilibrio 10; a 12 €, paro de 40 |
| **Ej 10** | 22 | dice que el equilibrio es 8 €, pero sale 6,67 € | oferta **20 + 20W** → equilibrio 8; a 10 €, sobran 120 |
| **Ej 11** | 23 | «la cantidad baja de 500 € a 450 €»: una cantidad no se mide en euros | **unidades** |
| Ej 12-14 | 24-26 | — | — |
| Ej 15 | 27 | — | se añade f), el impuesto |

**Si se reutiliza el documento del Drive tal como está, los ejercicios 6, 8, 9 y 10 no dan el resultado
que pide el enunciado.**
