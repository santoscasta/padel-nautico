# ADR-0009: La competición se guarda entera

**Decidido:** 2026-12-24 · **Registrado:** 2026-12-31 · **Estado:** aceptada

## Contexto

Una retirada o un resultado pueden cambiar muchos cruces a la vez. Y cada cruce se juega como un partido normal, con su
pista y su resultado.

## Decisión

La competición se guarda como un solo documento JSON con versión. El partido de un cruce es un partido más, con una
referencia a su cruce. Son dos guardados distintos; si uno falla, la siguiente puesta al día lo repara a partir del
partido.

## Alternativas

| Alternativa | Por qué no |
|---|---|
| Tablas de parejas, cruces y grupos | Muchas filas que cambiar a la vez y más SQL |
| Partidos propios de la competición | Repetiría pista, resultado, avisos y nivel |

## Consecuencias

- Las reglas de la competición son funciones puras sobre un solo objeto.
- Consultar datos sueltos por SQL es menos cómodo.
- Cada paso tiene que poder repetirse sin efecto.
