# ADR-0011: Se publica al unir a `main`

**Decidido:** 2026-12-31 · **Registrado:** 2026-12-31 · **Estado:** aceptada

## Contexto

Publicar a mano hacía que un cambio ya unido tardara en llegar a los socios, o no llegara.

## Decisión

Railway está conectado al repositorio y publica cada cambio de `main`. Las migraciones pendientes se aplican al arrancar.

## Alternativas

| Alternativa | Por qué no |
|---|---|
| `railway up` a mano | Se olvida, y puede publicar algo que no está en el repositorio |
| Publicar desde GitHub Actions | Otro secreto que custodiar para el mismo resultado |

## Consecuencias

- Lo publicado es siempre lo que hay en `main`.
- **Unir un cambio es publicarlo**, también si solo toca documentación.
- La revisión y las pruebas tienen que pasar antes de unir.
