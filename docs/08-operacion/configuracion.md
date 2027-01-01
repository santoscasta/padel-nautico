# Configuración

Todas las variables se ponen en el servicio de la app, en Railway. **Aquí no se escribe ningún valor real.**

| Variable | Obligatoria | Para qué | Si falta |
|---|:-:|---|---|
| `NEXT_PUBLIC_APP_URL` | Sí | Dirección pública, sin barra final | Los enlaces y la entrada apuntan mal |
| `DATABASE_URL` | Sí | Conexión a Postgres | La portada dice que aún no está abierta |
| `GOOGLE_CLIENT_ID` | Sí | Entrada con Google | Nadie puede entrar |
| `GOOGLE_CLIENT_SECRET` | Sí | Entrada con Google | Nadie puede entrar |
| `ADMIN_EMAILS` | Sí | Superadministradores, separados por comas | Nadie puede nombrar cargos |
| `CRON_SECRET` | No | Proteger la tarea de plazos | El servidor crea uno en cada arranque |
| `RESEND_API_KEY` | No | Enviar correos | Solo hay avisos en la app y en el móvil |
| `RESEND_FROM` | Con la anterior | Remitente, de un dominio verificado | No salen correos |
| `PRIVACY_CONTACT` | Recomendada | Contacto de privacidad. Si es un correo, también recibe las sugerencias de la ventana de Novedades | La página avisa de que es provisional |
| `PRIVACY_OWNER` | Recomendada | Responsable de los datos | Igual |
| `REVIEW_CONTACT` | No | A quién reclama una persona suspendida | La pantalla dice que está sin definir |
| `UPSTASH_REDIS_REST_URL` | No | Límite de uso compartido | Se usa la memoria |
| `UPSTASH_REDIS_REST_TOKEN` | No | Límite de uso compartido | Se usa la memoria |
| `PALA_DEMO` | No | `1` activa la demostración | Funcionamiento normal |

`PALA_DEMO` no hace nada si hay `DATABASE_URL`: la demostración nunca toca datos reales.

Railway añade por su cuenta `PORT` y `RAILWAY_ENVIRONMENT_ID`.

## Ajustes dentro de la app

| Ajuste | Dónde | Quién |
|---|---|---|
| Horas de los turnos | Administración → Horas de los turnos | Administrador |
| Cargos | Administración → Equipo | Superadministrador |
| Torneos y liga | Administración → Torneos y liga | Administrador |

## Valores fijos en el código

Los plazos y límites del producto son constantes en `src/lib/domain` y `src/lib/service`; los de sesión y uso, en
`src/lib/auth` y `src/lib/security`; y los de conservación de datos, en la función SQL `club_purge`. Cambiarlos es un cambio de producto: necesita decisión,
prueba y actualizar [Reglas de negocio](../01-producto/reglas-de-negocio.md).
