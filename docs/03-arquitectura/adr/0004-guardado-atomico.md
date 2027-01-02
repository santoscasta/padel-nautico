# ADR-0004: Guardado atómico con versión

**Decidido:** 2026-12-24 · **Registrado:** 2026-12-31 · **Estado:** aceptada

## Contexto

Dos personas pueden pedir a la vez la última plaza o confirmar el mismo resultado. El nivel no se puede mover dos veces.

## Decisión

La función SQL `club_commit` guarda partido, plazas, niveles y avisos en una transacción, y solo si la versión es la que
se leyó. Los índices únicos cubren lo que afecta a varios partidos. El servicio lo intenta hasta 5 veces.

## Alternativas

| Alternativa | Por qué no |
|---|---|
| Bloquear la fila mientras se decide | Retiene conexiones y complica el código |
| Varias consultas desde la app | Un fallo a medias deja plazas sin avisos o niveles sin partido |

## Consecuencias

- Dos peticiones simultáneas por una plaza dejan exactamente cuatro jugadores.
- Los avisos nunca se pierden respecto al cambio que los provoca.
- Añadir una columna al partido obliga a revisar `club_commit`.
