# Rutas y pantallas

**Acceso:** *Público*, sin sesión · *Sesión*, con Google · *Socio*, alta aprobada · *Equipo*, con cargo.

## Pantallas

| Ruta | Pantalla | Acceso |
|---|---|---|
| `/` | Lleva a `/app` o a `/login` | Público |
| `/login` | Entrada | Público |
| `/privacidad` | Privacidad | Público |
| `/offline` | Sin conexión | Público |
| `/p/[codigo]` | Enlace compartido. Sin ser socio no enseña nada del partido | Público |
| `/alta` | Solicitud y su estado | Sesión |
| `/nivel` | Cuestionario | Sesión, con la solicitud ya enviada |
| `/app` | Partidos por día | Socio |
| `/app/partidos/nuevo` | Crear o repetir un partido | Socio. Sin nivel, pide antes el cuestionario |
| `/app/partidos/[id]` | Ficha del partido | Socio que puede verlo |
| `/app/partidos/[id]/resultado` | Apuntar o corregir el resultado | Jugador |
| `/app/mis-partidos` | Tareas, próximos, en espera y jugados | Socio |
| `/app/avisame` | Cuándo le viene bien jugar | Socio |
| `/app/avisos` | Avisos | Socio |
| `/app/companeros` | Compañeros e invitaciones silenciadas | Socio |
| `/app/competiciones` | Torneos y liga | Socio |
| `/app/competiciones/[id]` | Una competición | Socio |
| `/app/competiciones/[id]/cruces/[cruce]` | Un cruce | Socio |
| `/app/competiciones/[id]/pareja/[codigo]` | Aceptar ser pareja por enlace | Socio |
| `/app/perfil` | Perfil, nivel y ajustes | Socio |
| `/app/perfil/editar` | Foto y tipo de partido | Socio |
| `/app/socios/[id]` | Perfil de otra persona | Socio |
| `/app/admin` | Administración, por secciones | Equipo |

## Secciones de Administración

`/app/admin?seccion=…`. Cada cargo ve solo las suyas.

| Sección | Permiso |
|---|---|
| `resumen` | `socios` |
| `solicitudes` | `altas` |
| `resultados` | `resultados` |
| `socios` | `socios` |
| `equipo` | `cargos` |
| `competiciones` | `torneos` |
| `horas` | `horas` |

## Rutas sin pantalla

| Ruta | Qué hace | Acceso |
|---|---|---|
| `GET /auth/callback` | Vuelta de Google: abre la sesión | Público, con intento válido |
| `GET /app/foto/[id]` | Foto de un socio | Socio |
| `GET /app/avisos/[id]` | Marca un aviso leído y abre su pantalla | Socio |
| `GET /api/cron/plazos` | Plazos, envíos y limpieza | Con `CRON_SECRET` |

## Parámetros de la dirección

| Parámetro | Dónde | Significado |
|---|---|---|
| `dia` | `/app`, crear | Día elegido, `AAAA-MM-DD` |
| `todos=1` | `/app` | Incluye los partidos que no encajan |
| `c` | Ficha | Código del enlace de un partido privado |
| `de` | Varias | De dónde se viene, para «Volver» |
| `tarea` | Ficha | Tarea que hay que enseñar primero |
| `repetir` | Crear | Partido que se repite |
| `next` | `/login` | Adónde ir después. Solo rutas internas |

## Redirecciones

Las direcciones de la versión anterior y los dominios antiguos llevan a la app actual. Están en `next.config.ts`.
