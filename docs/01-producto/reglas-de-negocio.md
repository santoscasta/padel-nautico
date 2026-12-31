# Reglas de negocio

Reglas que la app aplica hoy, con sus valores exactos. Todas se comprueban en el servidor; la pantalla solo las anticipa.
Todas las horas son de `Europe/Madrid`. «D» es el día del partido.

El código manda: si cambias una regla, cambia también esta página.

## 1. Nivel

Código: `src/lib/domain/level.ts` y `src/lib/domain/rating.ts`.

- Se enseña de **1,0 a 7,0** y se guarda como ELO, de 800 a 2000: `ELO = 800 + (nivel − 1) × 200`.
- El **nivel inicial** sale de cinco preguntas: `1,0 + puntos / 10`. El máximo es 5,5.
- Se puede repetir el cuestionario mientras no haya partidos que cuenten ni un ajuste de un administrador.
- Es **provisional** («≈3,4») con menos de 10 partidos que cuenten, y **estable** desde 10.

| Nivel | Nombre |
|---|---|
| 1,0–1,9 | Iniciación |
| 2,0–2,9 | Básico |
| 3,0–3,9 | Medio |
| 4,0–4,9 | Medio alto |
| 5,0–5,9 | Avanzado |
| 6,0–7,0 | Competición |

**Cómo se mueve.** Al cerrarse un resultado puntuable:

```
probabilidad = 1 / (1 + 10^((media rival − media propia) / 400))
nuevo ELO    = ELO + K × (1 si gana, 0 si pierde − probabilidad)
```

- `K` es 48 si el nivel es provisional y 32 si es estable. Cada jugador usa el suyo.
- El tanteo no influye: cuenta quién gana. Un empate no mueve a nadie.
- Ejemplo: cuatro jugadores estables de 1200 acaban en 1216 y 1184. Si son provisionales, en 1224 y 1176.

**No mueven el nivel** los amistosos, los empates, los partidos sin resultado ni los cruces ganados sin jugar.

**Ajuste manual.** Un administrador puede fijar el nivel de otra persona, con motivo de 5 a 200 caracteres. La persona
recibe un aviso y lo ve en su historial. Los partidos anteriores no se recalculan.

## 2. Crear un partido

Código: `src/lib/service/matches.ts`.

| Dato | Regla |
|---|---|
| Día | De hoy a 7 días después |
| Hora | De la lista de turnos y con 60 minutos o más por delante |
| Duración | 90 minutos, siempre |
| Visibilidad | Abierto a los socios o privado |
| Nivel | Parecido (±0,5), amplio (±1,0) o cualquiera. Solo en abiertos |
| Tipo | Todos, femenino, masculino o mixto. Solo en abiertos |
| Amistoso | Opcional. No mueve el nivel y el resultado no es obligatorio |
| Pista | Solo se puede apuntar si la reserva de ese día ya está abierta |

- Hace falta un alta aprobada y tener nivel.
- **Un partido por persona y día.** También cuentan los de competición. Lo impide la base de datos.
- Si las 4 pistas de una hora ya están apuntadas en la app, esa hora no se puede elegir.
- En un **mixto**, las plazas 1 y 3 son de mujer, y la 2 y la 4, de hombre.

## 3. Unirse y darse de baja

- Las plazas 1 y 2 forman una pareja; la 3 y la 4, la otra.
- La app enseña el primer motivo por el que alguien no puede unirse (`src/lib/domain/access.ts`).
- En un partido privado no se comprueba el nivel ni el tipo: se entra con el enlace o con una invitación.
- Cualquiera se da de baja hasta la hora de inicio, sin sanción.
- Si se va el organizador, le sustituye quien lleva más tiempo dentro. Si no queda nadie, se cancela.
- Si se va el titular de la pista, la pista vuelve a «sin reservar».
- En el partido de un cruce, una baja cancela esa fecha y hay que buscar otra.

## 4. Lista de espera

Código: `src/lib/domain/waitlist.ts`. Máximo, 6 personas por partido.

| Falta para el partido | Qué pasa al quedar una plaza |
|---|---|
| 24 h o más | Turno de 2 h para quien va primero |
| Menos de 24 h | Turno de 30 min |
| Menos de 3 h | Sin turnos: se avisa a todos y entra quien llegue antes |
| Menos de 12 h, de noche | Igual: sin turnos |

- El tiempo de un turno no corre de 22:00 a 08:00.
- Para un partido temprano, los turnos acaban a las 22:00 de la noche anterior.
- Durante un turno, la plaza está guardada y nadie más puede ocuparla.
- Dejar pasar el turno saca de la lista. Se puede volver a entrar, al final.

## 5. Invitaciones y compañeros

- Cada partido admite 8 invitaciones y cada persona envía 20 al día como máximo.
- Una invitación **no guarda plaza**: entran los primeros que aceptan.
- Se guardan hasta 30 compañeros, y solo personas con las que ya se ha jugado.
- Silenciar a alguien no se le comunica.

## 6. «Avísame»

- Siete días por tres franjas: mañana (hasta las 13:59), tarde (de 14:00 a 17:59) y noche (desde las 18:00).
- Se avisa 10 minutos después de abrirse la plaza, si el partido sigue abierto y faltan 90 minutos o más.
- Un aviso por partido y persona. Como mucho, 2 al día suenan en el móvil; el resto queda en la app.

## 7. La pista

| Estado | Significado |
|---|---|
| `sin_reservar` | Nadie ha apuntado una pista |
| `reservada` | Hay número de pista (1–4) y titular |
| `no_conseguida` | Se intentó y no había |

- **La app no reserva ni anula pistas.** Solo guarda lo que los jugadores apuntan.
- Se puede apuntar desde las 00:00 del día anterior a D hasta la hora de inicio.
- Dos partidos no pueden tener la misma pista el mismo día y a la misma hora. Lo impide la base de datos.
- Para cambiar la hora hay que quitar antes la pista apuntada.

## 8. Estados del partido

```mermaid
stateDiagram-v2
    [*] --> programado
    programado --> cancelado: se cancela o empieza sin cuatro
    programado --> por_resultado: empieza con cuatro
    por_resultado --> propuesto: alguien apunta el resultado
    por_resultado --> sin_resultado: pasan 7 días
    propuesto --> cerrado: un rival confirma o pasan 48 h
    propuesto --> discutido: un rival propone otro
    discutido --> cerrado: se acepta
    discutido --> en_revision: se rechaza o pasan 48 h
    en_revision --> cerrado: decide un administrador
    en_revision --> sin_resultado: se anula o pasan 14 días
    cerrado --> [*]
    sin_resultado --> [*]
    cancelado --> [*]
```

Casos que no salen en el diagrama:

- En un **amistoso** no hay revisión: sin acuerdo, acaba en `sin_resultado`.
- Si un jugador borra su cuenta, un partido ya empezado y sin cerrar acaba en `sin_resultado`.
- El partido de un **cruce** pasa de `por_resultado` a `cancelado` si se da por no jugado, si se retira una pareja o si se
  cancela la competición.

## 9. Resultado

Código: `src/lib/domain/score.ts` y `src/lib/domain/result-commands.ts`.

- Se apunta desde 60 minutos después del inicio y hasta 7 días después.
- De uno a tres sets. Un set completo es 6-0 a 6-4, 7-5 o 7-6. Solo el último puede quedar sin terminar.
- Gana quien tiene más sets completos. Si van igualados, quien vaya por delante en el set sin terminar. Si no, empate.
- **Confirma un rival de verdad**, según las parejas propuestas y según las plazas. Así dos personas no pueden cambiar
  las parejas y darse la razón.
- Una propuesta sin respuesta en 48 h se confirma sola. **Una contrapropuesta nunca se confirma por silencio.**
- Quien revisa elige una de las dos versiones o anula. No escribe una tercera.

## 10. Ausencias

- Cualquier jugador marca a otro entre 15 minutos y 72 horas después del inicio.
- No cambia el resultado ni el nivel, y solo la ven los administradores y quien la marcó.
- Con 3 partidos en 90 días se avisa a los administradores. **Nada se suspende solo.**

## 11. Mensajes

- Los leen y escriben **solo los jugadores** del partido.
- Se puede escribir desde que se crea hasta una hora después de acabar, o hasta que se cancela. Después, solo leer.
- Se borran 30 días después del partido.
- Hasta 500 caracteres por mensaje.
- Con un aviso sin leer, los mensajes seguidos no vuelven a sonar en 15 minutos.

## 12. Torneos y liga

Código: `src/lib/domain/competition`.

| | Liga | Torneo |
|---|---|---|
| Parejas | De 4 a 24 (12 por defecto) | De 4 a 16 (8 por defecto) |
| Forma | Grupos, todos contra todos a una vuelta | Eliminatoria |
| Reparto | Grupos de unas 6 parejas, por nivel medio | Cuadro de 4, 8 o 16, con cabezas de serie |
| Empate | Vale 1 punto | No se admite |
| Ronda | 1 o 2 semanas; acaba en domingo | Igual |

- **Puntos de la liga:** 3 por ganar, 1 por empatar y 0 por perder.
- **Desempate:** puntos entre los empatados, diferencia de sets, diferencia de juegos y sorteo.
- La inscripción es por parejas y vale cuando la otra persona acepta. Con el cupo lleno, la pareja queda en reserva.
- Empieza en lunes, al menos 2 días después del cierre de inscripción.
- Si nadie publica los cruces en 7 días, la competición se cancela.
- Un cruce sin jugar pasa a **por decidir**. Un administrador da la victoria, amplía 7 días o, en liga, lo deja sin jugar.
- Sin decisión en 7 días: en liga no puntúa nadie; en torneo pasa la pareja que propuso fecha primero. Si nadie
  la propuso, no pasa ninguna.
- Una victoria sin jugar cuenta como 6-0, 6-0 y no mueve el nivel.
- **Retirada en liga:** con menos de la mitad jugada no cuenta nada de esa pareja. Si no, sus rivales ganan lo pendiente.

## 13. Horas de los turnos

- Las configura un administrador, entre las 09:00 y las 21:30, con 90 minutos o más entre una y otra.
- Cambiarlas no toca los partidos ya creados.

## 14. Avisos

Los avisos y su reparto por canales están en [Notificaciones](../05-backend/notificaciones.md). La conservación de datos,
en [Privacidad](../06-seguridad-y-privacidad/privacidad.md).
