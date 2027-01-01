# ADR-0008: Avisos guardados antes de enviarse

**Decidido:** 2026-12-24 · **Registrado:** 2026-12-31 · **Estado:** aceptada

## Contexto

Un cambio puede avisar a varias personas por la app, el móvil o el correo. Un proveedor caído no puede impedir una baja ni
perder el aviso.

## Decisión

El aviso se guarda en la misma transacción que el cambio. Después de responder a la persona, el servidor vacía las colas
de correo y móvil. La tarea de cada 5 minutos recoge lo pendiente. El correo es el respaldo de quien no tiene avisos en
ningún dispositivo, salvo los de la cuenta, que salen siempre.

## Alternativas

| Alternativa | Por qué no |
|---|---|
| Enviar dentro de la acción | La persona espera y un fallo externo rompe su cambio |
| Un servicio de colas aparte | Otra pieza, para un volumen pequeño |

## Consecuencias

- El aviso en la app existe siempre.
- Reservar envíos con `for update skip locked` evita que dos procesos cojan el mismo.
- Los avisos de noche esperan a las 08:00, salvo los urgentes.
- Desde el 2027-01-01, lo que se queda a medias porque el servidor se para se recupera solo.
