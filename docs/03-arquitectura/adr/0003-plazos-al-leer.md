# ADR-0003: Los plazos se aplican al leer

**Decidido:** 2026-12-24 · **Registrado:** 2026-12-31 · **Estado:** aceptada

## Contexto

Un partido cambia solo: empieza, se confirma por silencio, vence un turno. Si eso depende de una tarea programada, cada
retraso enseña un estado falso.

## Decisión

Cada partido y cada competición guardan su próximo plazo en `next_at`. Toda lectura y toda orden aplican antes lo vencido.
La tarea programada llama a lo mismo y, además, envía avisos y limpia lo caducado.

## Alternativas

| Alternativa | Por qué no |
|---|---|
| Solo tarea programada | El estado depende de que corra a su hora |
| Una cola con un trabajo por plazo | Otra pieza que mantener y trabajos que cancelar en cada cambio |

## Consecuencias

- La tarea puede fallar sin que la pantalla mienta.
- Leer puede escribir. Por eso hay control de versiones y reintentos.
- Los recordatorios que llegan demasiado tarde se descartan en vez de confundir.
