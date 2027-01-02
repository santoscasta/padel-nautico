# ADR-0006: Entrada solo con Google y sesiones propias

**Decidido:** 2026-12-24 · **Registrado:** 2026-12-31 · **Estado:** aceptada

## Contexto

Hay que saber quién entra sin guardar contraseñas. El club no ofrece una entrada para otras webs, y pedir a los socios sus
claves del club no es aceptable.

## Decisión

Se entra con Google mediante OpenID Connect. La app crea una sesión de 90 días con un identificador aleatorio en una
cookie que el navegador no puede leer. En la base solo se guarda su huella.

## Alternativas

| Alternativa | Por qué no |
|---|---|
| Correo y contraseña | Obliga a custodiar contraseñas y a recuperarlas |
| Usar el acceso del club | No hay una vía autorizada |
| Sesión firmada sin base de datos | No se puede cerrar desde el servidor |

## Consecuencias

- Una sesión se puede cerrar al momento.
- Desde el 2027-01-01, la sesión vuelve a 90 días si se usa la app cuando le quedan menos de 60. Quien la usa no tiene que
  volver a entrar.
- Quien no tenga cuenta de Google no puede entrar.
- Google solo dice quién es la persona. Que sea socia lo comprueba el equipo a mano.
