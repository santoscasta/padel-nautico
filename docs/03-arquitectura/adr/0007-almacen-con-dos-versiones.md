# ADR-0007: Un contrato de almacén y dos versiones

**Decidido:** 2026-12-24 · **Registrado:** 2026-12-31 · **Estado:** aceptada

## Contexto

Hace falta probar rápido los casos de uso y enseñar la app sin tocar datos reales.

## Decisión

Los servicios dependen de la interfaz `Store`. Hay una versión para Postgres y otra en memoria. La de memoria sirve a las
pruebas y a la muestra. El SQL se prueba con PGlite, un Postgres embebido.

## Alternativas

| Alternativa | Por qué no |
|---|---|
| Un ORM | Añade una capa y no cubre `club_commit` ni las colas |
| Simular la base en cada prueba | Se acaba probando la simulación |

## Consecuencias

- La muestra es la app de verdad con datos inventados.
- Cada cambio del contrato se escribe dos veces.
- Las dos versiones pueden separarse: por eso ambas tienen pruebas.
