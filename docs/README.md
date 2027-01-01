# Documentación de Pádel Náutico

App web con la que los socios de un club náutico organizan partidos de pádel de su nivel. Es una iniciativa de socios, no
una app oficial del club, y no reserva pistas.

**Revisada hasta el commit `0b79353` de `main`** (2027-01-01).

## Por dónde empezar

| Si eres… | Lee |
|---|---|
| Producto o el club | [Visión](01-producto/vision-y-alcance.md) → [Reglas](01-producto/reglas-de-negocio.md) → [Hoja de ruta](01-producto/hoja-de-ruta.md) → [Riesgos](09-gestion/riesgos.md) |
| Diseño | [Principios](02-diseno/principios-y-ux.md) → [Flujos](02-diseno/arquitectura-de-informacion.md) → [Sistema de diseño](02-diseno/sistema-de-diseno.md) |
| Frontend | [Arquitectura](03-arquitectura/vision-general.md) → [Guía de frontend](04-frontend/guia-frontend.md) → [Rutas](04-frontend/rutas-y-pantallas.md) |
| Backend | [Arquitectura](03-arquitectura/vision-general.md) → [Modelo de datos](03-arquitectura/modelo-de-datos.md) → [Guía de backend](05-backend/guia-backend.md) |
| Operación | [Despliegue](08-operacion/entornos-y-despliegue.md) → [Manual](08-operacion/manual-de-operacion.md) → [Copias](08-operacion/copias-y-recuperacion.md) |
| Nuevo en el proyecto | [Traspaso](09-gestion/traspaso.md) → [Cómo contribuir](../CONTRIBUTING.md) |

## Índice

### 1. Producto

- [Visión y alcance](01-producto/vision-y-alcance.md)
- [Requisitos funcionales](01-producto/requisitos-funcionales.md)
- [Reglas de negocio](01-producto/reglas-de-negocio.md)
- [Roles y permisos](01-producto/roles-y-permisos.md)
- [Hoja de ruta y decisiones abiertas](01-producto/hoja-de-ruta.md)
- [Glosario](01-producto/glosario.md)

### 2. Diseño

- [Principios y experiencia de uso](02-diseno/principios-y-ux.md)
- [Arquitectura de información y flujos](02-diseno/arquitectura-de-informacion.md)
- [Sistema de diseño](02-diseno/sistema-de-diseno.md)
- [Contenidos y tono](02-diseno/contenidos-y-tono.md)
- [Accesibilidad](02-diseno/accesibilidad.md)

### 3. Arquitectura

- [Visión general](03-arquitectura/vision-general.md)
- [Modelo de datos](03-arquitectura/modelo-de-datos.md)
- [Integraciones](03-arquitectura/integraciones.md)
- [Requisitos no funcionales](03-arquitectura/requisitos-no-funcionales.md)
- [Decisiones (ADR)](03-arquitectura/adr/README.md)

### 4. Frontend

- [Guía de frontend](04-frontend/guia-frontend.md)
- [Rutas y pantallas](04-frontend/rutas-y-pantallas.md)

### 5. Backend

- [Guía de backend](05-backend/guia-backend.md)
- [Acciones de servidor](05-backend/acciones-de-servidor.md)
- [Base de datos](05-backend/base-de-datos.md)
- [Notificaciones](05-backend/notificaciones.md)

### 6. Seguridad y privacidad

- [Seguridad](06-seguridad-y-privacidad/seguridad.md)
- [Privacidad](06-seguridad-y-privacidad/privacidad.md)

### 7. Calidad

- [Estrategia de pruebas](07-calidad/estrategia-de-pruebas.md)
- [Plan de pruebas manual](07-calidad/plan-de-pruebas.md)
- [Definición de hecho](07-calidad/definicion-de-hecho.md)

### 8. Operación

- [Entornos y despliegue](08-operacion/entornos-y-despliegue.md)
- [Configuración](08-operacion/configuracion.md)
- [Manual de operación](08-operacion/manual-de-operacion.md)
- [Copias y recuperación](08-operacion/copias-y-recuperacion.md)

### 9. Gestión

- [Método de trabajo](09-gestion/metodo-de-trabajo.md)
- [Riesgos](09-gestion/riesgos.md)
- [Traspaso](09-gestion/traspaso.md)
- [Registro de cambios](../CHANGELOG.md)
- [Cómo contribuir](../CONTRIBUTING.md)

### Material de origen

- [Datos públicos del club](club/datos-del-club.md)
- [Diseño del chat](diseño/chat-partido.md)
- [Diseños de cada entrega](superpowers/specs) y [plan inicial](superpowers/plans)
- [Propuestas de logo](marca/logos-2026-12-29)

Estos últimos explican **cómo se llegó** a cada decisión y pueden estar superados. Para saber cómo funciona hoy, valen los
documentos numerados. Si algo no coincide con el código, manda el código y hay que corregir el documento.

## Normas

- Español claro, frases cortas y tablas para los datos.
- Los diagramas se escriben en Mermaid, que GitHub dibuja solo.
- El repositorio es público: nada de datos de socios, claves ni fallos de seguridad sin resolver.
- Cada documento se actualiza en la misma petición que el código. Ver
  [Método de trabajo](09-gestion/metodo-de-trabajo.md).
