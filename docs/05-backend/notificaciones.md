# Notificaciones

## Canales

| Canal | Cuándo se usa |
|---|---|
| App | Siempre. Es el registro completo |
| Móvil | Si la persona tiene un dispositivo activado y el aviso tiene texto para el móvil |
| Correo | Si el aviso lo admite, la persona no tiene ningún dispositivo y no ha apagado los correos |

La aprobación, el rechazo, la suspensión y los cambios de cargo van siempre por correo, aunque esté apagado o haya un
dispositivo activado. El ajuste de nivel y el aviso de alta por revisar siguen la regla general. La función SQL
`club_notify` decide el canal, y es el único sitio donde se crea un aviso.

## Recorrido

```mermaid
flowchart LR
    a[Un cambio] --> b[Se guarda con sus avisos]
    b --> c[La persona recibe la respuesta]
    c --> d[Se vacían las colas]
    e[Tarea cada 5 minutos] --> d
    d --> f[Correo con Resend]
    d --> g[Aviso en el móvil]
```

## Reglas

- **Silencio de 22:00 a 08:00** en el móvil. Lo que espera sale a las 08:00.
- **Urgente:** suena de noche si el partido empieza en menos de 12 horas. Lo son las bajas, los cambios de hora o de pista,
  las cancelaciones y los turnos de espera.
- En la pantalla bloqueada **no salen nombres, motivos ni tanteos**.
- Un aviso nuevo sobre lo mismo sustituye en el móvil al anterior.
- Quien provoca un aviso no lo recibe, salvo los del resultado: cerrado, en revisión o sin resultado llegan a los cuatro.
- Hasta 5 dispositivos por persona. El sexto sustituye al más antiguo.
- Las solicitudes de alta mandan **un solo correo** mientras quede alguna sin revisar.
- Los mensajes de un partido nunca van por correo.

## Principales avisos

| Qué pasa | A quién | Móvil | Correo |
|---|---|:-:|:-:|
| Alta por revisar | Quien puede aprobar altas | Sí | El primero |
| Alta aprobada, rechazada o suspensión | La persona | Sí | Siempre |
| Se completa el partido | Los demás jugadores | Sí | Sí |
| Alguien se da de baja | Los demás jugadores | Sí | Sí |
| Esta noche se abre la reserva | Encargado | Sí | Sí |
| La reserva ya está abierta y sigue sin pista | Encargado | Sí | No |
| Pista apuntada, quitada o no conseguida | Los demás jugadores | Sí | Sí |
| Alguien cambia la hora o cancela | Jugadores, en espera e invitados | Sí | Sí |
| Se cancela por no llegar a cuatro | Jugadores | Sí | No |
| Víspera del partido | Jugadores | Sí | Sí |
| Tu turno en la lista de espera | Quien lo tiene | Sí | Sí |
| Invitación | Invitado | Sí | Sí |
| Sale un partido para ti | Quien encaja | Sí, 2 al día | No |
| Apunta el resultado | Jugadores | Sí | No |
| Confirma o responde al resultado | Quien debe responder | Sí | Sí |
| Resultado cerrado | Los cuatro | No | No |
| Mensajes nuevos | Los demás jugadores | Sí | No |
| Novedades de una competición | Afectados | Sí | Sí |

Los textos de la app están junto a cada regla, en `src/lib/domain`; los de cuenta, mensajes y ausencias, en
`src/lib/service`; y los de competición, en `src/lib/domain/competition/notice-text.ts`. Los del móvil de un partido están
en `src/lib/domain/notice-push.ts`.

## Recordatorios de un partido

| Momento | Aviso |
|---|---|
| Dos días antes, 20:00 | Esta noche se abre la reserva |
| Día anterior, 08:00 | La reserva ya está abierta y sigue sin pista |
| Día anterior, 20:00 | Listo, sin pista o falta gente |
| 90 minutos tras el inicio | Apunta el resultado |
| 24 h después de un resultado sin respuesta | Responde antes de… |

Un recordatorio que llega demasiado tarde se descarta.

## Envío y fallos

| | Correo | Móvil |
|---|---|---|
| Lote | 20, de uno en uno | 20, a la vez |
| Fallo pasajero | Vuelve a la cola | Se reintenta a los 10 minutos |
| Se deja de intentar | A las 24 h de crearse el aviso | A las 24 h de crearse, o si pasan 12 h de su hora sin intentarlo |
| Fallo definitivo | `fallido` | `fallido`. Si el dispositivo caducó, se borra |

**Límite conocido:** si el servidor se para justo mientras envía, ese aviso queda en `enviando` y no se reintenta. En la app
se ve igual.
