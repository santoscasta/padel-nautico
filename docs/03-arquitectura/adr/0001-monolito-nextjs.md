# ADR-0001: Una sola aplicación Next.js

**Decidido:** 2026-12-24 · **Registrado:** 2026-12-31 · **Estado:** aceptada

## Contexto

La app sirve a un club, con un equipo muy pequeño. Hacen falta pantallas, reglas, envíos y tareas programadas, con el
menor número de piezas que mantener.

## Decisión

Una sola aplicación Next.js con App Router sirve la interfaz y la lógica, mediante componentes y acciones de servidor.

## Alternativas

| Alternativa | Por qué no |
|---|---|
| API aparte y cliente web | Dos despliegues y un contrato que mantener, sin otro consumidor de la API |
| Aplicaciones nativas | Dos tiendas y dos códigos. La web instalable cubre los avisos |

## Consecuencias

- Un despliegue, un repositorio y tipos compartidos de punta a punta.
- No hay API pública. Una app nativa futura necesitaría crearla sobre `src/lib/service`.
- El proyecto depende de los cambios de versión de Next.js.
