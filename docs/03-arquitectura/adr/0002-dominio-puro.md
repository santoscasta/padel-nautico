# ADR-0002: Reglas en funciones puras

**Decidido:** 2026-12-24 · **Registrado:** 2026-12-31 · **Estado:** aceptada

## Contexto

Las reglas dependen mucho del tiempo: plazos, turnos, horas de silencio y cambios de hora. Mezcladas con la red o la base
de datos son difíciles de probar.

## Decisión

`src/lib/domain` contiene funciones puras. Reciben el estado y la hora, y devuelven el estado nuevo, los avisos y los
cambios de nivel. No leen el reloj ni acceden a nada externo.

## Alternativas

| Alternativa | Por qué no |
|---|---|
| Reglas en funciones SQL | Peores de leer, de probar y de cambiar |
| Clases con estado propio | Los cambios en el sitio esconden efectos y complican los reintentos |

## Consecuencias

- Se puede probar cualquier plazo sin esperar ni simular el reloj del sistema.
- Reintentar es seguro: aplicar una orden no cambia nada hasta que se guarda.
- Hay más código de paso entre capas.
