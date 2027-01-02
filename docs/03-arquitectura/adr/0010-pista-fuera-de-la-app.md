# ADR-0010: La pista se apunta, no se reserva

**Decidido:** 2026-12-24 · **Registrado:** 2026-12-31 · **Estado:** aceptada

## Contexto

El club gestiona las reservas en su Área de Socios. No se conoce una integración pública.

## Decisión

El partido guarda el estado de la pista aparte: sin reservar, reservada con número y titular, o no conseguida. Los
jugadores lo apuntan a mano. La app dice siempre que no reserva.

## Alternativas

| Alternativa | Por qué no |
|---|---|
| Guardar claves del club para reservar | Es un riesgo inaceptable para los socios |
| Esperar a tener integración | No hay fecha ni garantía |

## Consecuencias

- Funciona hoy y sin depender del club.
- Lo apuntado puede no coincidir con la reserva real.
- Si el club ofrece una vía, solo cambia el paso de apuntarla.
