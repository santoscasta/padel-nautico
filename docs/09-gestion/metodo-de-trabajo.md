# Método de trabajo

## Papeles

| Papel | Responsabilidad |
|---|---|
| Producto | Prioridades, reglas, textos y visto bueno para publicar |
| Diseño | Recorridos, pantallas y sistema de diseño |
| Desarrollo | Arquitectura, código, pruebas y despliegue |
| Operación | Altas, disputas, incidencias y gasto |
| Club | Normas del club y permiso para usar su nombre o sus datos |

Una persona puede tener varios papeles. El proyecto usa **agentes de IA** para diseñar, programar y revisar: su trabajo
pasa los mismos controles que el de cualquiera. El agente de producto está definido en `.claude/agents/nautico-po.md`. Las
decisiones públicas o que no se pueden deshacer las toma siempre una persona.

## De una idea a producción

| Paso | Resultado | Quién aprueba |
|---|---|---|
| 1. Descubrir | Problema, para quién y criterios | Producto |
| 2. Diseñar | Documento en `docs/superpowers/specs` con reglas, textos y pantallas | Producto |
| 3. Planificar | Pasos pequeños que se pueden comprobar | Desarrollo |
| 4. Construir | Rama con pruebas y código | Desarrollo |
| 5. Revisar | Revisión de código, diseño y seguridad | Revisor |
| 6. Enseñar | Cambio visible en local o en la muestra | Producto |
| 7. Publicar | Unión a `main` | Producto |
| 8. Comprobar | Web y registro revisados | Desarrollo |

Un cambio pequeño puede saltarse los pasos 2 y 3. Los pasos 5 y 8, nunca.

## Priorizar

1. Lo que puede hacer perder una plaza, un dato o el acceso.
2. Lo que impide completar un recorrido principal.
3. Lo que pide el uso real.
4. Lo que mejora lo que ya funciona.

## Decidir

- Lo que se puede deshacer lo decide quien está haciendo el trabajo.
- Lo que cambia una regla, un texto público o el gasto lo decide Producto.
- Las normas del club las decide el club. **No se inventan**: si falta un dato, la app lo dice.
- Las decisiones técnicas importantes se registran como [ADR](../03-arquitectura/adr/README.md).

## Mantener la documentación

| Si cambias… | Actualiza… |
|---|---|
| Una regla, un plazo o un límite | [Reglas de negocio](../01-producto/reglas-de-negocio.md) |
| Una función | [Requisitos funcionales](../01-producto/requisitos-funcionales.md) |
| Un permiso | [Roles y permisos](../01-producto/roles-y-permisos.md) |
| Una pantalla o ruta | [Rutas y pantallas](../04-frontend/rutas-y-pantallas.md) |
| Una ficha o pieza común | [Sistema de diseño](../02-diseno/sistema-de-diseno.md) |
| Una tabla | [Modelo de datos](../03-arquitectura/modelo-de-datos.md) |
| Una acción | [Acciones de servidor](../05-backend/acciones-de-servidor.md) |
| Un aviso | [Notificaciones](../05-backend/notificaciones.md) |
| Un dato personal | [Privacidad](../06-seguridad-y-privacidad/privacidad.md) y la página `/privacidad` |
| Una variable | [Configuración](../08-operacion/configuracion.md) y `.env.example` |
| Algo que nota un socio | [Registro de cambios](../../CHANGELOG.md) y Novedades (`src/lib/view/news.ts`) |

La documentación se cambia en la misma petición que el código. Además, una revisión diaria compara los commits nuevos de `main`
con los documentos, corrige lo que falte en una petición aparte y apunta en [docs/README.md](../README.md) hasta qué commit ha
llegado. No une nada: lo decide Producto.
