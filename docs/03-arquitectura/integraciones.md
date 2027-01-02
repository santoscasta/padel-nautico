# Integraciones

| Servicio | Para qué | Si falla o falta |
|---|---|---|
| Google (OpenID Connect) | Comprobar la identidad | No se puede entrar. Las sesiones abiertas siguen |
| Resend | Correos | El aviso queda en la app. Un fallo pasajero se reintenta durante un día; un rechazo, no |
| Avisos web (Apple, Google, Mozilla, Microsoft) | Avisos en el móvil | El aviso queda en la app |
| Upstash (opcional) | Límite de uso compartido entre servidores | Se usa la memoria del servidor |
| Railway | Servidor y base de datos | La app no está disponible |
| GitHub Actions | Pruebas de cada cambio y vigilancia de la web | Nadie avisa de una caída. La app no lo nota |

## Google

- Flujo de código con PKCE, `state` y `nonce`. Código: `src/lib/auth/google.ts`.
- Un correo que Google no ha verificado no se guarda ni sirve para reconocer a nadie.
- Dirección de vuelta: `<dirección de la app>/auth/callback`. Tiene que estar autorizada en Google Cloud.
- Google bloquea la entrada en algunos navegadores internos de otras apps. La portada lo detecta y propone abrir la web
  en el navegador.

## Resend

- Una petición por correo, de uno en uno y con pausa, porque limita los envíos por segundo.
- Cada envío lleva el identificador del aviso como clave de idempotencia: un reintento no duplica el correo.
- El dominio del remitente tiene que estar verificado.

## Avisos web

- La app crea sus claves VAPID la primera vez y las guarda en su base de datos.
- Solo acepta direcciones de servicios conocidos (`src/lib/domain/device.ts`). Así nadie puede hacer que el servidor llame
  a una dirección interna.
- El contenido viaja cifrado. Un dispositivo caducado se borra solo.

## Vigilancia

`.github/workflows/vigilancia.yml` pregunta tres veces por hora a `https://padelnautico.es/api/salud`. Si falla tres veces
seguidas, con un minuto entre una y otra, el trabajo acaba en error y GitHub avisa por correo. La respuesta solo dice qué
parte falla. Ver [ADR-0012](adr/0012-vigilancia-desde-github.md).

## Área de Socios

No hay integración. No se conoce una API pública. La app no pide, no guarda ni usa claves del club, y cualquier conexión
futura necesita el **acuerdo del club**.
