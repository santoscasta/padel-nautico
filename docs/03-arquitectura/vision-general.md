# Arquitectura: visión general

## En una frase

Una sola aplicación **Next.js** que sirve pantallas y lógica, con **Postgres** como única fuente de verdad. Las reglas del
juego son funciones puras, separadas de la red y de la base de datos.

## Contexto

```mermaid
flowchart LR
    socio([Socio]) --> app
    equipo([Gestor o administrador]) --> app
    app["Pádel Náutico"]
    app -- identidad --> google[Google OpenID Connect]
    app -- correo --> resend[Resend]
    app -- avisos --> push[Apple, Google, Mozilla y Microsoft]
    github[GitHub Actions] -- "¿funciona?" --> app
    socio -. reserva la pista por su cuenta .-> club[Área de Socios del club]
```

No hay conexión con el Área de Socios. La app solo enlaza a su portada.

## Contenedores

```mermaid
flowchart TB
    subgraph movil[Navegador o app instalada]
        ui[Interfaz React]
        sw[Service worker]
    end
    subgraph railway[Railway]
        web["Servidor Next.js<br/>páginas, acciones y tarea de plazos"]
        db[(Postgres)]
        demo["Muestra<br/>datos en memoria"]
    end
    ui -- HTTPS --> web
    web -- red interna --> db
    web --> resend[Resend]
    web --> google[Google]
    web --> push[Servicios de avisos]
    push --> sw
```

| Contenedor | Responsabilidad |
|---|---|
| Interfaz | Enseñar el estado y lanzar acciones. No decide reglas |
| Service worker | Avisos, página sin conexión y archivos de la app. No guarda datos de socios |
| Servidor | Sesión, permisos, reglas, envíos y plazos |
| Postgres | Datos, restricciones únicas y guardado atómico |
| Muestra | La misma app con datos inventados y sin base de datos |

## Capas

```mermaid
flowchart TD
    app["src/app y src/components<br/>pantallas y acciones"] --> view["src/lib/view<br/>qué se enseña"]
    app --> service["src/lib/service<br/>casos de uso"]
    view --> domain
    service --> domain["src/lib/domain<br/>reglas puras"]
    service --> store["src/lib/store<br/>contrato del almacén"]
    store --> pg["Postgres"]
    store --> mem["Memoria"]
```

| Capa | Puede | No puede |
|---|---|---|
| `domain` | Decidir reglas con los datos y la hora que recibe | Usar red, reloj o base de datos |
| `service` | Leer, poner al día, aplicar una orden y guardar | Conocer React o HTTP |
| `store` | Guardar y leer | Decidir reglas de producto |
| `view` | Convertir el estado en textos y listas | Cambiar datos |
| `app` | Comprobar sesión y permiso, validar y dibujar | Saltarse los servicios para aplicar reglas |

Las acciones muy simples, como marcar un aviso leído, llaman al almacén directamente tras comprobar la sesión.

## Las cuatro ideas que sostienen el diseño

1. **Cada orden devuelve un resultado completo.** Recibe un partido y devuelve partido nuevo, avisos y cambios de nivel.
   Nada se modifica en el sitio.
2. **Los plazos se aplican al leer.** Cada partido sabe cuándo le toca algo (`nextAt`). Antes de enseñarlo o cambiarlo se
   pone al día. Si la tarea programada falla, lo que se ve sigue siendo cierto.
3. **Se guarda todo o nada.** `club_commit` escribe partido, plazas, niveles y avisos en una transacción, con número de
   versión. Si alguien se adelanta, se vuelve a leer y se reintenta.
4. **La base de datos tiene la última palabra.** Los índices únicos impiden dos partidos por persona y día, y dos partidos
   en la misma pista.

## Recorrido de una acción

```mermaid
sequenceDiagram
    participant P as Persona
    participant A as Acción de servidor
    participant S as Servicio
    participant D as Dominio
    participant B as Postgres
    P->>A: Unirme en la plaza 4
    A->>A: Sesión, alta aprobada, límite de uso y validación
    A->>S: joinMatch
    S->>B: Lee el partido
    S->>D: Aplica los plazos vencidos
    S->>D: join
    D-->>S: Partido nuevo y avisos
    S->>B: club_commit con la versión leída
    alt Otro cambio se adelantó
        B-->>S: conflicto
        S->>B: Vuelve a leer y lo intenta, hasta 5 veces en total
    else Correcto
        B-->>S: ok
    end
    A-->>P: «Ya estás en el partido.»
    A->>A: Después de responder, envía correos y avisos
```

## Tecnología

| Pieza | Versión | Papel |
|---|---|---|
| Next.js | 16.5 | App Router, acciones de servidor |
| React | 19.2 | Interfaz |
| TypeScript | 5.9 | Modo estricto |
| Tailwind CSS | 4 | Estilos a partir de las fichas |
| Postgres y `pg` | 8.23 (`pg`) | Datos |
| Zod | 4 | Validación de entradas |
| openid-client | 6 | Entrada con Google |
| web-push | 4 | Avisos en el móvil |
| sharp | 0.35 | Fotos e iconos |
| Vitest y PGlite | 4 y 0.6 | Pruebas, también del SQL |
| Playwright | 1 | Recorridos en el navegador |
| Node.js | 26 | Servidor y herramientas |

Las versiones exactas están en `package-lock.json`.

> Next.js 16 cambia cosas respecto a versiones anteriores. Antes de tocarlo, lee su guía en
> `node_modules/next/dist/docs/`.

## Límites conocidos

| Límite | Consecuencia | Cuándo revisarlo |
|---|---|---|
| Un solo servidor | Los turnos por clave (`inTurn`) y el límite de uso por defecto viven en su memoria | Antes de poner un segundo |
| La tarea de plazos vive en el servidor | Si se cae, se retrasan recordatorios y envíos. La vigilancia lo detecta | Si hace falta más garantía |
| La vigilancia depende de GitHub | GitHub la apaga tras 60 días sin cambios en el repositorio | Si el proyecto deja de moverse |
| Datos, avisos y copias en la misma base | Perderla es perder también las copias internas | Ya: ver [Copias](../08-operacion/copias-y-recuperacion.md) |
| Todas las páginas son dinámicas | La política de seguridad usa un valor por petición | Si el tráfico crece mucho |

Sigue en [Modelo de datos](modelo-de-datos.md), [Integraciones](integraciones.md),
[Requisitos no funcionales](requisitos-no-funcionales.md) y [Decisiones](adr/README.md).
