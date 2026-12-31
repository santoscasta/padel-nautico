# Mensajes del partido (chat) — diseño de la v1

Fecha: 2026-12-30 · Autor: PO de Pádel Náutico

## Para qué

Hoy, para cuadrar la hora, los botes, la pista o avisar de que llegas tarde, los
jugadores tienen que pasarse el teléfono y hablar por WhatsApp. Esto choca con el
principio de **solo socios**: nadie debería necesitar el móvil de otro socio para jugar.

La solución: un hilo de **mensajes dentro de cada partido**, para que los cuatro hablen
sin salir de la app y sin darse el número.

Esta v1 es pequeña a propósito: mensajes de texto entre los jugadores, nada más.
Todo lo demás (ver puntos al final) queda apuntado para más adelante.

---

## 1. Quién lee y quién escribe

**Decisión: leen y escriben solo quienes tienen plaza en el partido en ese momento. Nadie más.**

| Quién | ¿Ve los mensajes? | ¿Escribe? | Por qué |
|---|---|---|---|
| Jugador con plaza (incluido el organizador) | Sí | Sí | Son los que van a jugar: es su conversación. |
| Lista de espera | No | No | No están confirmados; su chatarra sería ruido. Si entran, ven el hilo entero. |
| Invitado que aún no ha contestado | No | No | Todavía no es jugador. |
| Administrador / gestor | No | No | Por privacidad, un administrador no lee los chats (ver punto 5). |
| En partidos **privados** | Igual que arriba | Igual | El chat es siempre solo de los cuatro, así que privado y abierto funcionan igual. |

Regla única y fácil de explicar: **el chat es de quien tiene una de las cuatro plazas.**

- Quien entra más tarde (por lista de espera o invitación) **ve todo el historial**: es el
  contexto del partido («habíamos quedado en la pista 3»). Es lo más útil y lo más simple.
- Quien se da de baja **deja de ver el chat** (ya no tiene plaza).
- No hay que distinguir organizador ni casos raros: todo se reduce a «¿tienes plaza?».

Encaja con el código: la comprobación es `isPlayer(match, yo)`, que ya existe en
`src/lib/domain/match.ts`. Los administradores sí pueden ver la ficha del partido
(`canSee` en `src/lib/service/matches.ts`), pero **la sección de Mensajes no se les muestra**.

## 2. Cuándo está abierto el chat

**Decisión: se puede escribir desde que se crea el partido hasta 1 hora después de que
acabe. Luego queda en solo lectura.** (Decidido por el dueño el 30/12/2026.)

- **Se puede escribir** si el partido está programado o jugado y todavía no ha pasado
  1 hora desde que acaba (`ahora < startOf(m) + MATCH_MINUTES + 60 min`; un partido dura 90 minutos). Esto cubre cuadrar antes
  del partido y los mensajes de después («buen partido», «me dejé la toalla»).
- **Solo lectura** cuando pasa esa hora, o en cuanto el partido se **cancela**.
  Los jugadores siguen viendo el historial, pero no hay campo para escribir.
- No se borra ni se esconde: el hilo vive con el partido y desaparece cuando el partido se
  limpia (el `purge` que ya existe) o se borra con él.

Por qué tan corto: el chat sirve para jugar el partido. Una hora después de acabar cubre
«me dejé la toalla» y evita que siga siendo un grupo abierto.

Texto cuando está en solo lectura:
- Normal: **«El partido ha terminado. Ya no se pueden enviar mensajes.»**
- Cancelado: **«Se ha cancelado el partido. Ya no se pueden enviar mensajes.»**

## 3. Avisos

**Decisión: cuando alguien escribe en un partido tuyo, te llega un aviso dentro de la app y,
si tienes los avisos del móvil activados, un aviso al móvil. Nunca por correo. Y se agrupa:
aunque lleguen varios mensajes, no te bombardea.**

Se reutiliza tal cual el sistema de avisos que ya hay (`notices.ts`, `notice-push.ts`,
la cola de `push.ts` y la migración `003_avisos_movil.sql`), para que el chat avise «como el
resto» y respete lo que cada socio ya tiene configurado.

- **Quién recibe aviso:** los demás jugadores con plaza. Nunca el autor del mensaje.
- **Dentro de la app (campana de Avisos + señal en el partido):** como mucho **un aviso por
  partido**. Si ya tienes un aviso de mensajes sin leer de ese partido, los mensajes nuevos
  no añaden otro: se actualiza el que hay. Así la campana no se llena. Texto:
  **«Mensajes nuevos en tu partido del {sáb, 18:00}.»**
- **Al móvil (push):** texto genérico, sin nombres ni contenido (como todos los push en
  pantalla bloqueada): **«Nuevo mensaje en tu partido del {sáb, 18:00}.»** El sistema de push
  que ya existe **junta** los avisos al mismo partido que todavía no has leído
  (en `club_notify`, «lo último sobre lo mismo sustituye a lo anterior que aún no haya
  sonado»), así que varios mensajes seguidos = un solo aviso al móvil.
- **Respeta el interruptor del socio:** el push solo llega a quien tenga un dispositivo dado
  de alta (el `PushPrompt` de siempre) y **respeta las horas de silencio** (22:00–08:00): el
  chat **no** es urgente, así que de noche espera a la mañana, igual que los avisos no
  urgentes. Si el socio no ha activado los avisos del móvil, solo verá la señal dentro de la app.
- **Correo: nunca.** El aviso de chat se crea con `mail: false`, de modo que ni siquiera a
  quien no tiene móvil dado de alta se le manda correo. Así no llenamos el buzón de nadie y no
  tocamos el correo que ya se envía por otras cosas.

Resumen técnico del aviso: `kind: 'chat'`, `mail: false`, sin añadirlo al conjunto `URGENT`
de `notice-push.ts`, `href: /app/partidos/{id}`. El `push_text` es el texto genérico de
arriba. Al abrir el chat, se marca leído tanto el hilo como ese aviso.

## 4. Mensajes del sistema

**Decisión: no entran en la v1.**

Nada de líneas automáticas tipo «Marta se ha unido», «Pista 3» o el resultado dentro del
chat. Esa información ya se ve en la ficha del partido (plazas, pista, resultado) y en los
avisos; repetirla en el chat es más trabajo y más estados sin acercar a jugar. Queda apuntado
para una v2 si se ve que ayuda.

## 5. Seguridad y privacidad (sencillas)

Son socios con nombre real, así que el riesgo es bajo. Aun así:

- **Al borrarse la cuenta:** se borran también los mensajes de esa persona. El borrado de
  cuenta (`forget`) no elimina al socio, solo le quita nombre y correo; dejar mensajes sin
  nombre quedaría feo y la persona ha pedido que la olviden. Por eso el borrado de mensajes se
  añade a `forget` (como ya se hace con dispositivos y avisos). Los demás pierden ese contexto,
  pero es raro y gana la privacidad.
- **Reportar o quitar un mensaje:** no en la v1. Entre socios con nombre real el riesgo es
  bajo. Si pasa algo, un administrador puede actuar por fuera de la app. (Ver v2.)
- **Un administrador no lee los chats.** No se le muestra la sección. El «salvo que haga falta»
  (una herramienta de moderación para un administrador, con registro de quién la usa) queda
  para la v2 y **debe confirmarlo el dueño** antes de construirse (es privacidad + permisos).
- **Lo básico de siempre:** el texto del mensaje se escapa al mostrarlo (nada de HTML), se
  limita el largo (máx. 500 caracteres) y se pone un freno suave para que nadie pueda inundar
  el hilo (p. ej. unos pocos mensajes por minuto). Nada de fotos, audios ni archivos.

## 6. Textos e interfaz (español llano)

Pantalla: **dentro de la ficha del partido** (`/app/partidos/[id]`). En móvil, al final de la
columna principal, debajo de la pista y las acciones (primero lo que cierra el partido; el chat
es secundario). En escritorio, al final de la misma columna de la izquierda. Solo aparece para
los jugadores con plaza.

- **Título de la sección:** `Mensajes`  *(evitamos la palabra «chat»: «Mensajes» se entiende de
  los 14 a los 75).*
- **Explicación bajo el título:** `Solo los jugadores de este partido ven estos mensajes.`
- **Estado vacío:** `Todavía no hay mensajes. Escribe para cuadrar la hora, la pista o los botes.`
- **Campo para escribir (placeholder):** `Escribe un mensaje`
- **Botón de enviar:** `Enviar`
- **Cada mensaje:** una línea con el **nombre corto** de quien escribe (el tuyo se muestra como
  `Tú`) y la **hora** (`18:42`; si es de otro día, `sáb 18:42`), y debajo el texto. Lista en una
  sola columna, del más antiguo arriba al más nuevo abajo, para que un lector de pantalla la lea
  en orden. Se usan `shortName`, `clockOf` y `dayShort`, que ya existen.
- **Señal de mensajes nuevos:** un punto o «Mensajes nuevos» en la sección cuando hay mensajes
  posteriores a tu última lectura, igual de discreto que el punto de Avisos.
- **En solo lectura:** se oculta el campo de escribir y se muestra la frase del punto 2.
- **Sin plaza:** la sección no existe (ni se insinúa que hay una conversación).

Accesibilidad: texto legible, contraste AA, botón «Enviar» grande, el campo y la lista
accesibles con teclado y lector de pantalla, como el resto de la app. Colores del club
(verde `#4CA347`, río, dorado) a través de los tokens que ya usa la app (`text-tinta`,
`bg-cielo-suave`, `bg-rio`, etc.). Nada de plantilla ni estilo de app de mensajería ajena.

En la v1 **no hay tiempo real**: los mensajes se cargan al abrir el partido y tras enviar uno.
Si llega algo mientras miras, lo ves al volver a entrar o al recargar. El tiempo real queda
para la v2.

---

## Qué entra en la v1 y qué se deja para después

**En la v1:**
- Sección «Mensajes» en la ficha del partido, solo para jugadores con plaza.
- Enviar y leer mensajes de texto (máx. 500 caracteres), con nombre y hora.
- Chat escribible hasta 1 h después de acabar el partido; luego solo lectura.
- Aviso dentro de la app (uno por partido) y push genérico agrupado; nunca correo; respeta
  silencio y el interruptor de avisos del socio.
- Al borrar la cuenta, se borran los mensajes de esa persona.
- Freno suave anti-inundación y escapado del texto.

**Para más adelante (v2+):**
- Tiempo real (que los mensajes aparezcan solos).
- Que el autor pueda borrar su propio mensaje; reportar un mensaje.
- Herramienta de moderación para administradores («salvo que haga falta»), con registro.
- Mensajes del sistema («Marta se ha unido», «Pista 3», el resultado).
- Avisar también a la lista de espera, si se ve que ayuda.

---

## Lo construido (manda sobre lo anterior si difiere)

- **Hasta cuándo se escribe:** `chatClosesAt` en `src/lib/domain/chat.ts`: inicio + 90 min + 1 h.
- **Un aviso sin leer por persona y partido.** El nuevo ocupa el lugar del anterior. Los mensajes seguidos no
  vuelven a sonar hasta pasados 15 minutos: así «llego tarde» suena aunque el aviso de ayer siga sin abrir.
- **Dirección propia** (`?tarea=mensajes`): un mensaje no tapa en el móvil un cambio de hora o de pista que aún no
  haya sonado, y al abrirlo se va directo a los mensajes.
- **Leído** cuando se llega al último mensaje, no al abrir la ficha. No hay tabla de lecturas: basta el aviso.
- **Dónde están (31/12/2026, pedido por el dueño):** mientras se puede escribir, en móvil van bajo la pista y la acción
  principal, antes de gestionar la pista, compartir o darse de baja; en escritorio, en su propia columna a la derecha.
  Cuando ya no se puede escribir, bajan al final.
- **Aviso arriba en la ficha** solo si hay mensajes nuevos: dice quién ha escrito y qué. El enlace discreto («3 mensajes»)
  queda para cuando la sección está lejos: hay algo que contestar, una pista que reservar o la conversación está cerrada.
- **Lectura:** cara, nombre y hora una vez por grupo (misma persona en menos de 5 minutos), los tuyos a la derecha y un
  rótulo por día. «Enviar» solo va en verde cuando hay algo escrito, para no competir con la acción principal.
- **Se borran** con la cuenta y 30 días después del partido, como las invitaciones. Los partidos no se borran, así que
  sin esto los mensajes se habrían quedado para siempre.
- **Al darse de baja o cancelarse el partido** se retira el aviso pendiente: no suena un mensaje que ya no se puede leer.
- **Se enseñan los últimos 300** mensajes de cada partido.
- **Sin sondeo.** Se actualiza al enviar y al volver a la pantalla. No añade servicios ni consultas periódicas.
- **Freno:** el general de la app, 30 cambios por minuto y persona.
- Base de datos: `db/migrations/010_mensajes.sql`. Servicio: `src/lib/service/chat.ts`. Pantalla: `Messages.tsx`.
