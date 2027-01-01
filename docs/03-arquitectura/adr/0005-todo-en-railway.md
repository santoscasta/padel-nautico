# ADR-0005: Servidor y Postgres en Railway

**Decidido:** 2026-12-24 · **Registrado:** 2026-12-31 · **Estado:** aceptada

## Contexto

La primera versión del diseño usaba Supabase para datos, sesiones y fotos. Producto pidió tenerlo todo en un solo
proveedor.

## Decisión

El servidor y Postgres están en Railway. La app habla con la base por la red interna, con `pg`. La sesión y las fotos
también se guardan en Postgres.

## Alternativas

| Alternativa | Por qué no |
|---|---|
| Supabase | Descartado por Producto: dos proveedores que administrar |
| Funciones sin servidor | La tarea de plazos y los turnos en memoria piden un proceso encendido |

## Consecuencias

- Un solo panel y una sola factura.
- En el navegador solo quedan la sesión, algún dato para los avisos y las fotos, un día en su caché.
- La app se encarga de lo que daba Supabase: sesiones, permisos y fotos.
- Las copias de seguridad son responsabilidad del equipo.
