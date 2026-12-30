# Pala — pádel entre socios del Náutico
Diseño de producto y visual de la V1. Fecha: 2026-12-24. Autor: PO (`nautico-po`). Hechos del club: `docs/club/datos-del-club.md`. Los nombres de personas de los bocetos son inventados.

## 1. Intención
Que un socio abra la app, vea en diez segundos qué partidos de su nivel hay esta semana y cierre uno. O que cree el suyo y encuentre a los que faltan sin perseguir a nadie.

**Metas**
1. Recorrido completo: entrar como socio → nivel → crear, buscar o unirse → pista reservada → jugar → resultado confirmado → nivel actualizado.
2. Un nivel que se entiende y que solo se mueve con resultados confirmados.
3. Que los cuatro sepan siempre si hay pista, cuál es y a nombre de quién está.
4. Que se reconozca el club sin usar su escudo ni su logotipo.

**No metas de la V1**
- Reservar, pagar o anular pistas desde la app. Se hace en el Área de Socios.
- Entrar sin Google, varios clubes u otros deportes. Torneos, ranking, chat, lista de espera, invitados no socios, partidos mixtos con cupo, avisos push, tema oscuro.

**Sería un fracaso si**
- Alguien se presenta en el club creyendo que la app le había reservado la pista.
- Una persona no aprobada ve un nombre, un partido o un nivel.
- El nivel parece arbitrario, o se mueve sin que los rivales hayan podido responder.
- Un partido se queda para siempre en un estado del que nadie puede sacarlo.

## 2. Enfoques considerados
| Enfoque | A favor | En contra |
|---|---|---|
| A. Tablón: anuncios de «falta uno» sin plazas ni niveles | Muy barato | Es el grupo de WhatsApp de siempre; no hay nivel justo |
| **B. Partido con cuatro plazas y pista anotada a mano** | Cierra el recorrido entero sin depender del club | Alguien tiene que apuntar la pista |
| C. Reserva integrada con el Área de Socios | La mejor experiencia | No hay integración conocida; guardar claves de socios sería inaceptable |

**Elegido: B.** Es el único que cumple el recorrido hoy. La pista se modela aparte del partido, de modo que una integración futura solo sustituiría el paso de apuntarla.

**La app se rehace, no se repinta.** Se reutilizan la entrada con Google, Supabase, la fórmula ELO, el envío de correo y la PWA. Se sustituyen navegación, pantallas, estilos, nombre e iconos.

**Torneos y ranking se retiran.** No ayudan a cerrar un partido esta semana. Sus pantallas y enlaces desaparecen y sus rutas redirigen a `/app`. Sus tablas y datos se quedan intactos en la base de datos. El ranking público no vuelve en V1: compara a los socios sin ayudarles a jugar.

## 3. Reglas de producto
Todas las horas son de `Europe/Madrid`. «D» es el día del partido. Toda regla se comprueba en el servidor; la pantalla solo la anticipa.
### 3.1 Acceso y alta de socio
Se entra con Google. La cuenta tiene un estado:

| Estado | Cómo se llega | Qué puede hacer |
|---|---|---|
| `sin_alta` | Primera entrada | Solo el formulario de alta |
| `pendiente` | Envía el alta | Contestar el cuestionario de nivel y ver su estado |
| `aprobado` | Un administrador aprueba | Todo lo de socio |
| `rechazado` | Un administrador rechaza, con motivo | Corregir y reenviar (vuelve a `pendiente`) |
| `suspendido` | Un administrador suspende, con motivo | Ver el aviso, la privacidad y borrar su cuenta |

- **Campos del alta:** nombre (2–40 caracteres), apellidos (2–60), número de socio (opcional; 1–12 letras, cifras o guiones), «Para partidos masculinos y femeninos» (Mujer, Hombre, Prefiero no decirlo) y dos casillas obligatorias: mayoría de edad y política de privacidad.
- Los **aspirantes** también pueden: usan su número igual que los socios.
- **El número puede repetirse,** porque no sabemos si las familias lo comparten. Al solicitante no se le dice nada; el administrador ve la etiqueta «Número repetido».
- **Cómo se comprueba:** la app no consulta el censo. El administrador reconoce a la persona o le pide el carnet en el club.
- **Cargos:** hay tres. El **superadministrador** sale de la variable de entorno `ADMIN_EMAILS` (correos separados por comas; nunca en el repositorio): al entrar con uno de esos correos, verificado por Google, el alta se aprueba sola, y si el correo sale de la lista pierde el cargo en su siguiente petición. Los **administradores** y **gestores** los nombra y los quita solo el superadministrador, desde Administración, entre socios aprobados. El cambio vale en la siguiente petición y la persona recibe un aviso. No se puede suspender a nadie con cargo: antes hay que quitárselo.
- **Mayores de 18.** La casilla dice «Tengo 18 años o más». Los menores pueden usar las pistas del club, pero la app enseña dónde y cuándo va a estar una persona, y la pone a jugar con desconocidos. No se abre a menores sin decidirlo aparte (§9).
- **Usuarios actuales:** pasan por el alta y el cuestionario como todos. Su ELO de torneos no se traslada.
### 3.2 Nivel
**Escala:** de **1,0 a 7,0**, con un decimal y coma. Se guarda como ELO y se muestra como nivel:
```
nivel = 1 + (elo − 800) / 200        elo = 800 + (nivel − 1) × 200
```
El ELO guardado no baja de 800 ni sube de 2000. Un punto de nivel son 200 de ELO: quien está un nivel por encima gana unas 76 de cada 100 veces. Se redondea al decimal más cercano, y la mitad hacia arriba. **Las comparaciones de rango usan el nivel con un decimal,** el mismo que ve el socio. Perfil y resultado muestran dos decimales, para que se note el movimiento. Los cortes de ELO de la tabla son los del nivel ya redondeado.

| Nivel | Nombre | ELO | Descripción que se muestra |
|---|---|---|---|
| 1,0–1,9 | Iniciación | 800–989 | Estás aprendiendo a mantener la bola en juego. |
| 2,0–2,9 | Básico | 990–1189 | Mantienes peloteos y empiezas a usar la pared. |
| 3,0–3,9 | Medio | 1190–1389 | Te colocas bien, usas la pared y subes a la red. |
| 4,0–4,9 | Medio alto | 1390–1589 | Controlas la red y sabes defender. |
| 5,0–5,9 | Avanzado | 1590–1789 | Dominas los golpes y eliges cómo jugar cada punto. |
| 6,0–7,0 | Competición | 1790–2000 | Compites con regularidad a buen nivel. |

**Cuestionario inicial.** Cinco preguntas, una respuesta en cada una. `nivel inicial = 1,0 + puntos / 10`: mínimo 1,0 y máximo 5,5. A Competición solo se llega jugando.
1. **¿Cuánto tiempo llevas jugando al pádel?** Estoy empezando (0) · Menos de un año (3) · De uno a tres años (6) · Más de tres años (9)
2. **¿Cada cuánto juegas ahora?** Casi nunca (0) · Una o dos veces al mes (2) · Una vez por semana (5) · Dos o más veces por semana (8)
3. **¿Qué haces cuando la bola rebota en la pared de cristal?** Intento darle antes (0) · La devuelvo si viene fácil (3) · La devuelvo casi siempre (7) · Elijo dónde la pongo (10)
4. **¿Cómo te manejas en la red?** Prefiero quedarme atrás (0) · Voleo las bolas fáciles (3) · Voleo con control y hago bandejas (7) · Decido el punto con bandeja, víbora o remate (10)
5. **¿Has competido?** No (0) · Torneos sociales o entre amigos (2) · Liga por equipos o torneos federados (5) · Compito a menudo en categorías altas (8)

Ejemplo: 6 + 5 + 7 + 7 + 2 = 27 puntos → nivel 3,7 (Medio, ELO 1340).
- Los puntos no se enseñan; el nivel resultante, sí.
- Se puede repetir mientras se tengan **0 partidos cerrados con ganador**. Después nadie lo edita, tampoco un administrador. Sin cuestionario no se puede crear ni unirse.

**Movimiento.** Se usa la fórmula ELO actual (`rating.ts`), sin la parte de parejas: media de cada pareja, K 48 en los 10 primeros partidos cerrados con ganador y K 32 después. Entre parejas iguales, ganar suma 0,12 niveles al principio y 0,08 después. Se aplica una sola vez, al cerrarse el resultado, con los niveles de ese momento. El tanteo no influye: cuenta quién gana.

**Fiabilidad.** Dos valores: **Provisional** (menos de 10 partidos cerrados con ganador) y **Estable** (10 o más). Provisional se marca con «≈» delante del nivel («≈3,4»), que el lector de pantalla lee «nivel provisional 3,4».
### 3.3 Crear un partido
Cualquier socio aprobado y con nivel. Quien lo crea es el **organizador** y ocupa la plaza 1.

| Dato | Opciones | Por defecto |
|---|---|---|
| Día | De hoy a 7 días después | El día que se estaba mirando |
| Hora | Lista del administrador; al menos 60 min por delante | Ninguna: hay que elegir |
| Quién puede verlo | **Abierto** (todos los socios) o **Privado** (solo con enlace) | Abierto |
| Nivel | **Parecido** ±0,5 · **Amplio** ±1,0 · **Cualquiera** | Parecido |
| Tipo | **Todos** · **Femenino** · **Masculino** | Todos |
| ¿Tienes ya la pista? | Todavía no · Sí, pista 1, 2, 3 o 4 | Todavía no |

- El rango se calcula con el nivel del organizador al crear, se recorta a 1,0–7,0 y ya no cambia.
- Nivel y tipo solo aparecen, y solo se exigen, en partidos abiertos.
- Femenino solo lo puede crear quien indicó Mujer; Masculino, quien indicó Hombre. Mixto se organiza en privado.
- «¿Tienes ya la pista?» solo aparece si la reserva de ese día ya está abierta (hoy o mañana).
- Si las 4 pistas de esa hora ya están apuntadas en la app, la hora sale desactivada: «Las 4 pistas están ocupadas».
- **Sin invitados no socios.** Las cuatro plazas son de socios con cuenta aprobada; las normas publicadas no dicen nada de invitados. No se guardan plazas a nombre de terceros: quien falte entra con el enlace.

**Horas y turnos.** El partido dura 1 h 30. **La lista de horas la configura el administrador**. Valor inicial: `09:00, 10:30, 12:00, 13:30, 15:00, 16:30, 18:00, 19:30, 21:00`, los turnos vistos en el Área de Socios el 2026-12-24. Las horas van de 09:00 a 21:30, con 90 minutos o más entre ellas. Cambiar la lista no toca los partidos ya creados. Al crear se avisa de que manda el Área de Socios.
### 3.4 Unirse, moverse y darse de baja
Para **unirse** tienen que cumplirse todas. Se muestra la primera que falle, en este orden:

| Condición | Texto si no se cumple |
|---|---|
| Nivel hecho | «Antes de jugar, contesta cinco preguntas para saber tu nivel.» |
| El partido no ha empezado ni está cancelado | «Este partido ya no admite jugadores.» |
| Queda plaza | «El partido se acaba de completar.» |
| No tiene otro partido ese día | «Ya tienes un partido ese día. El club permite un turno por persona y día.» |
| Tipo compatible (solo abiertos) | «Es un partido femenino.» / «Es un partido masculino.» |
| Nivel dentro del rango (solo abiertos) | «Es para niveles de 3,0 a 4,0 y el tuyo es 2,6.» |

- **Un partido por persona y día:** cuenta cualquier partido no cancelado con esa fecha, también al crear.
- Se elige plaza en el dibujo de la pista: 1 y 2 forman una pareja; 3 y 4, la otra. Quien ya está dentro puede pasarse a una plaza libre hasta la hora de inicio.
- Si dos personas piden la última plaza a la vez, entra una; la otra recibe el texto de la tabla.
- **Privados:** se ven y se entra solo con el enlace. No aparecen en ninguna lista ajena, y la base de datos no los entrega a quien no sea jugador, administrador o presente el código del enlace. Cuentan para el nivel como los demás.
- El organizador puede **abrir a todos los socios** un privado con plazas libres, eligiendo nivel y tipo. No se deshace.
- **Darse de baja:** cualquiera, hasta la hora de inicio y sin sanción. Siempre se confirma y se avisa al resto.
- Si se va el **organizador**, pasa a serlo quien lleve más tiempo dentro. Si no queda nadie, el partido se cancela. Si se va el **titular de la reserva**, la pista vuelve a «sin reservar» y se avisa a los demás. Si se va el **encargado de reservar**, el encargo pasa al organizador.
- **Sin lista de espera:** al quedar una plaza libre, el partido vuelve a la lista con «Falta 1», y cualquiera lo comparte.
- El organizador no puede echar a nadie. Un administrador puede quitar a un jugador o cancelar un partido, con motivo. **Cancelar** puede hacerlo el organizador hasta la hora de inicio, con confirmación.
### 3.5 La pista
La pista tiene su propio estado, independiente de cuántos jugadores haya:

| Estado | Significado | Quién lo pone |
|---|---|---|
| `sin_reservar` | Nadie ha apuntado pista | Inicial |
| `reservada` | Hay número de pista (1–4) y titular | Cualquier jugador del partido |
| `no_conseguida` | Se intentó y no había | Cualquier jugador del partido |

- **Quién reserva:** hay un **encargado**, que al principio es el organizador. Otro jugador puede pulsar «Me encargo yo» mientras no haya pista. Es un compromiso visible, no un permiso.
- **Cuándo:** desde las 00:00 del día anterior a D. Antes no se puede apuntar pista ni marcar que no hay, y se muestra cuándo se abre.
- **Apuntarla:** número de pista y titular (uno de los jugadores; por defecto, quien la apunta; al crear, el organizador). Dos partidos no pueden tener la misma pista el mismo día a la misma hora: «La pista 2 ya está apuntada en otro partido a las 19:30. Revisa el número.»
- **Corregir:** cualquier jugador puede cambiar el número o el titular, o quitar la pista, hasta la hora de inicio.
- **Si no hay pista:** alguien pulsa «No hay pista» y se avisa a todos. El organizador puede cambiar la hora o cancelar. Cualquiera puede apuntar una pista después, si se consigue.
- **Cambiar la hora:** solo el organizador, el mismo día, a una hora de la lista con 60 min por delante y sin pista reservada. La pista queda en `sin_reservar`. Los jugadores conservan la plaza y reciben aviso; a quien no le venga bien, se da de baja.
- **La app nunca anula la reserva del club.** Al quitar la pista o cancelar con pista apuntada, recuerda: «La reserva sigue a nombre de [titular]. Se anula por teléfono hasta 8 horas antes.»
### 3.6 Estados del partido
| Estado | Entra cuando | Sale hacia |
|---|---|---|
| `programado` | Se crea | `por_resultado`, `cancelado` |
| `por_resultado` | Llega la hora con 4 jugadores, haya pista apuntada o no | `propuesto`, `sin_resultado` |
| `propuesto` | Un jugador apunta el resultado | `cerrado`, `discutido` |
| `discutido` | Un rival propone otro resultado | `cerrado`, `en_revision` |
| `en_revision` | No hay acuerdo | `cerrado`, `sin_resultado` |
| `cerrado` | Resultado confirmado, por acuerdo, plazo o administrador | Final |
| `sin_resultado` | Nadie lo apuntó, o no se resolvió | Final; no mueve el nivel |
| `cancelado` | Lo cancela el organizador o un administrador, se queda sin jugadores, o llega la hora con menos de 4 | Final |

Etiqueta visible de un partido `programado`:

| Situación | Etiqueta | Color |
|---|---|---|
| 1–3 jugadores | «Falta 1», «Faltan 2», «Faltan 3» | Oro |
| 4 jugadores y pista reservada | «Listo · Pista 2» | Césped |
| 4 jugadores, sin reservar | «Completo · Falta pista» | Cielo suave |
| Pista no conseguida, con cualquier número de jugadores | «No hay pista» | Casco suave |

La última fila manda sobre las demás. Con 1–3 jugadores y pista reservada se añade al lado «Pista 2». Un partido completo sin pista apuntada **no se cancela solo**: pueden haber reservado sin apuntarlo. Se avisa con claridad hasta el inicio y, si no se jugó, acaba en `sin_resultado`.

**Los plazos no dependen de una tarea programada:** el estado se calcula al leer o al actuar. La tarea solo envía avisos y deja escrito el cambio. Si se retrasa, nadie ve un estado falso.
### 3.7 Resultado, confirmación y disputa
- **Apuntar:** cualquiera de los cuatro, desde 60 min después del inicio y hasta 7 días después. Indica las parejas (salen las de la pista y se pueden cambiar) y los juegos de cada set.
- **Sets:** de 1 a 3. Completo es 6-0 a 6-4, 7-5 o 7-6. **Solo el último puede estar sin terminar** (cada pareja de 0 a 6 juegos), porque el turno se acaba. Con 2-0 no hay tercero. Tiene que haber al menos un juego.
- **Quién gana:** la pareja con más sets completos. Si van igualadas, la que vaya por delante en el set sin terminar. Si siguen igualadas, es **empate**: se guarda, no mueve el nivel ni cuenta para la fiabilidad.
- **Confirmar:** uno de los dos rivales, según las parejas propuestas. Si no contestan en **48 h, se da por confirmado**. Se les avisa al apuntarlo y a las 24 h, siempre con el plazo a la vista.
- **No es correcto:** el rival envía su versión (sets y, si hace falta, parejas) y el partido pasa a `discutido`. Responde uno de los dos de la pareja que propuso primero: la acepta (`cerrado`) o la rechaza (`en_revision`). Si en 48 h no contestan, va a revisión: **una contrapropuesta nunca se confirma por silencio**.
- **Revisión:** un administrador elige una de las dos versiones o anula. No escribe una tercera. Si es uno de los cuatro jugadores, no puede decidir. A los 14 días sin decisión, `sin_resultado`.
- Lo cerrado no se reabre. El nivel se mueve en la misma operación que cierra el partido, una sola vez.
- Un partido `por_resultado` a los 7 días pasa a `sin_resultado`, sin aviso.
### 3.8 Quién puede hacer qué
| Acción | Socio | Jugador | Organizador | Administrador |
|---|---|---|---|---|
| Ver partidos abiertos, crear, unirse | Sí | Sí | Sí | Sí |
| Ver un privado | Con enlace | Sí | Sí | Sí |
| Compartir | Solo abiertos | Sí | Sí | Solo abiertos |
| Encargarse, apuntar o quitar pista, darse de baja | — | Sí | Sí | — |
| Apuntar resultado; confirmar o discutir si le toca | — | Sí | Sí | — |
| Cambiar hora, abrir a todos | — | — | Sí | — |
| Cancelar | — | — | Sí | Sí, con motivo |
| Aprobar altas, suspender, quitar jugadores, horas, revisar | — | — | — | Sí |

| En Administración | Gestor | Administrador | Superadministrador |
|---|---|---|---|
| Aprobar altas y revisar resultados (ve los partidos privados) | Sí | Sí | Sí |
| Corregir, suspender y readmitir socios; ajustar niveles; ausencias; horas; cancelar partidos y quitar jugadores; torneos y liga | — | Sí | Sí |
| Dar y quitar cargos | — | — | Sí |

Un administrador que juega tiene, además, los permisos de su papel en ese partido. Al suspender a un socio se le da de baja de sus partidos `programado` con las reglas de §3.4.
### 3.9 Compartir
Sin chat propio. «Compartir por WhatsApp» abre WhatsApp con el texto escrito, y «Copiar enlace» lo copia. Nunca lleva nombres:

> Pádel en el Náutico, sábado 26 a las 19:30. Falta 1. Nivel de 3,0 a 4,0. Apúntate aquí: [enlace]

En un privado se omite la frase del nivel; si está completo, la de plazas. El enlace es `/p/[código]`, con código aleatorio de 16 caracteres. Sin sesión de socio aprobado no enseña ningún dato, y su vista previa es siempre genérica.

## 4. Pantallas
### 4.1 Mapa
| Ruta | Pantalla | Quién |
|---|---|---|
| `/login` | Entrada | Cualquiera |
| `/privacidad`, `/offline` | Privacidad, sin conexión | Cualquiera |
| `/p/[codigo]` | Enlace compartido: lleva a la ficha o explica qué falta | Cualquiera, sin datos si no es socio |
| `/alta` | Formulario y estado de la solicitud | Con sesión |
| `/nivel` | Cuestionario | `pendiente` o `aprobado` |
| `/app` | **Partidos** | Aprobado |
| `/app/partidos/nuevo` | Crear | Aprobado con nivel |
| `/app/partidos/[id]` | Ficha del partido | Según §3.8 |
| `/app/partidos/[id]/resultado` | Apuntar o corregir resultado | Jugadores |
| `/app/mis-partidos` | Mis partidos | Aprobado |
| `/app/avisos` | Avisos | Aprobado |
| `/app/perfil`, `/app/perfil/editar` | Mi perfil | Aprobado |
| `/app/socios/[id]` | Perfil de otro socio | Aprobado |
| `/app/admin` | Solicitudes, resultados, socios, equipo y horas | Quien tenga cargo, cada uno sus secciones |

`/` lleva a `/app` con sesión y a `/login` sin ella. Redirecciones: `/app/me` → `/app/perfil`, `/app/notifications` → `/app/avisos`, `/app/players/[id]`, `/app/leaderboard`, `/app/tournaments/*` e `/invite/*` → `/app`.

**Navegación móvil:** barra inferior con cuatro destinos con texto: **Partidos · Crear · Mis partidos · Perfil**. Arriba, la marca y la campana de avisos con contador, en una cabecera que se queda fija al bajar (en horizontal, no). Si la pantalla tiene «Volver», ocupa el sitio de la marca. **Escritorio (desde 1024 px):** los mismos destinos en la cabecera, con «Crear partido» como botón a la derecha; sin barra inferior. «Administración» aparece en Perfil y en la cabecera de escritorio, con el número de asuntos pendientes. Siempre se marca dónde estás: torneos y «Avísame» cuentan como Partidos; compañeros, como Perfil; Administración, en el móvil, también como Perfil.
### 4.2 Reglas comunes de estados
- **Carga:** siluetas con la forma del contenido, sin girador. Los botones en curso dicen «Guardando…» y no se repiten.
- **Error al cargar:** «No hemos podido cargar esto. Comprueba tu conexión.» y botón «Reintentar».
- **Error al guardar:** junto al botón, «No se ha guardado. Inténtalo otra vez.» Lo escrito se conserva.
- **Sin permiso o no existe:** el mismo texto, para no revelar cuál es: «No encontramos este partido. Puede que sea privado o que el enlace esté incompleto.» y botón «Ver partidos».
- **Sin sesión:** va a `/login` y después vuelve a donde iba. **Sin aprobar:** va a `/alta`.
- **Hecho:** mensaje breve que el lector de pantalla anuncia. Nunca es la única señal: la pantalla también cambia.
### 4.3 Entrada — `/login`
Franja superior césped con la marca y el borde de río. Debajo:
- Título: «Pádel entre socios del Náutico» Texto: «Encuentra partido con gente de tu nivel, o crea el tuyo y completa los cuatro.»
- Botón: «Entrar con Google» Nota: «Solo para socios y aspirantes mayores de 18 años. Un administrador comprueba cada alta.»
- Pie: «Pala es una iniciativa de socios. No es una app oficial del Club Náutico Sevilla ni reserva pistas.» · «Privacidad» Error: «No hemos podido entrar con Google. Inténtalo otra vez.»

En escritorio, dos columnas: texto a la izquierda y, a la derecha, una pista grande dibujada con tres plazas ocupadas y una libre.
### 4.4 Alta — `/alta`
**Formulario.** Título: «Date de alta». Texto: «Comprobamos que eres socio antes de enseñarte partidos.» Campos de §3.1, con el nombre de Google propuesto. Ayudas: número, «Está en tu carnet. Solo lo verá quien administra la app.»; tipo, «Sirve para entrar en partidos femeninos o masculinos. No se muestra en tu perfil.» Casillas: «Tengo 18 años o más» y «He leído la política de privacidad». Botón: «Enviar solicitud». Errores: «Escribe tu nombre.», «Escribe tus apellidos.», «Escribe tu número de socio, solo letras, cifras y guiones.», «Elige una opción.», «Pala es solo para mayores de 18 años.», «Tienes que leer y aceptar la política de privacidad.»

**Estados**

| Estado | Título | Texto | Botón |
|---|---|---|---|
| Pendiente, sin nivel | Solicitud enviada | Un administrador comprobará tu número. Mientras tanto, averigua tu nivel. | Contestar cinco preguntas |
| Pendiente, con nivel | Solicitud enviada | Un administrador comprobará tu número. Te avisaremos por correo. | — |
| Rechazado | No hemos podido comprobar tu alta | Motivo: [motivo]. Corrige los datos y vuelve a enviarla. | Corregir datos |
| Suspendido | Tu acceso está suspendido | Motivo: [motivo]. | Borrar mi cuenta |

Todos llevan «Salir» y «Privacidad». Si se venía de un enlace compartido: «Cuando te aprueben, vuelve a abrir el enlace del partido.»
### 4.5 Nivel — `/nivel`
Una pregunta por pantalla, con «Pregunta 2 de 5», opciones grandes en lista y botones «Atrás» y «Siguiente». Error: «Elige una respuesta para seguir.»

**Resultado:** «Tu nivel es ≈3,7», nombre y descripción, la regla de calado y el texto: «Es un punto de partida. Se ajustará con tus resultados y será provisional hasta que juegues 10 partidos.» Botón: «Guardar mi nivel». Secundario: «Repetir». Con partidos ya cerrados: «Tu nivel ya se mueve con tus partidos. No se puede repetir el cuestionario.» y «Ver mi perfil».
### 4.6 Partidos — `/app`
Jerarquía: 1) tu próximo partido, si lo hay; 2) día; 3) partidos de ese día.
```
[marca] Pala                 [avisos 2]   césped
/\/\/\/\/\/\/\/\/\/\/\/\/\/\/\/\/\/\/\   borde de río
TU PRÓXIMO PARTIDO: Hoy, 19:30 · Listo  >
Partidos
[HOY 24·2] [VIE 25·0] [SÁB 26·3] [DOM 27·1]…
La reserva del sábado se abre el viernes a las 00:00.
[x] Solo los que puedo jugar
┌────────────────────────────────────────────┐
│ 19:30                        [Falta 1 >    │
│ Nivel 3,0–4,0 · Todos                      │
│ ┌───────────────────╥──────────────────┐   │
│ │ (MR) Marta R. 3,5 ║ (JL) Jaime ≈3,6  │   │
│ │ (AP) Ana P. 3,1   ║ ( + ) Libre      │   │
│ └───────────────────╨──────────────────┘   │
└────────────────────────────────────────────┘
Partidos    Crear    Mis partidos    Perfil
```
- **Días:** ocho, de hoy a dentro de 7. Debajo, cuántos partidos visibles hay, o un punto si no hay ninguno.
- **Línea de reserva:** hoy y mañana, «Las pistas de este día ya se pueden reservar en el Área de Socios.»; después, «La reserva del [día] se abre el [día anterior] a las 00:00.»
- **Interruptor** «Solo los que puedo jugar», encendido: oculta los completos, los de otro nivel y los de otro tipo. Día e interruptor se guardan en la dirección (`?dia=2026-12-26&todos=1`).
- Salen los partidos `programado` abiertos y los propios. Orden: hora; a igual hora, primero al que le falte menos gente. El interruptor nunca oculta los propios.
- Si ya juegas ese día, sobre la lista: «Ya juegas este día, así que no puedes unirte a otro.»
- Pulsar la tarjeta abre la ficha; pulsar una plaza libre abre la ficha con esa plaza elegida.
- **Sin nivel:** banda fija «Te falta el nivel para poder jugar.» → «Contestar cinco preguntas».

**Vacíos:** sin partidos, «Nadie ha creado partido para el sábado. Crea el primero y compártelo.» → «Crear partido». Si otro día posterior tiene partidos, se añade «El próximo día con partidos es mañana.» y el botón «Ver mañana». Con partidos ocultos: «Hay 2 partidos que no encajan contigo.» → «Ver todos» y «Crear partido».

**Escritorio:** tres zonas en 1200 px como máximo. Izquierda (208 px), los días en vertical con su recuento. Centro, los partidos en una columna de hasta 640 px. Derecha (304 px), tu próximo partido y tu nivel.
### 4.7 Crear — `/app/partidos/nuevo`
Una sola página, en este orden: día, hora, quién puede verlo, nivel, tipo y pista. Título: «Crear partido».
- Día: el mismo selector. Hora: botones en rejilla de 4. Ayuda: «Dura 1 h 30. Comprueba la hora del turno en el Área de Socios.»
- Quién puede verlo: «**Abierto** Lo ven todos los socios.» / «**Privado** Solo quien tenga el enlace.»
- Nivel: «**Parecido al tuyo** De 2,9 a 3,9» / «**Amplio** De 2,4 a 4,4» / «**Cualquiera**», con los números de cada uno.
- Tipo: «Todos» y el que corresponda a su perfil. Con «Prefiero no decirlo» solo sale «Todos», y la sección se oculta.
- Pista: «¿Tienes ya la pista?» «Todavía no» / «Sí» y número. Si aún no se abre: «La reserva se abre el viernes 25 a las 00:00. Te lo recordaremos.»
- Aviso fijo sobre el botón: «Crear el partido no reserva la pista. Hay que hacerlo en el Área de Socios.»
- Botón: «Crear partido». Al terminar abre la ficha con: «Partido creado. Compártelo para completar los cuatro.»

Errores: «Elige una hora.», «Ya tienes un partido ese día. Elige otro.», «Esa hora ya ha pasado o empieza en menos de una hora.» y el de pista repetida de §3.5. Sin horas disponibles hoy: «Hoy ya no quedan horas. Elige otro día.» Sin nivel, la página muestra solo la llamada al cuestionario. En escritorio, formulario a la izquierda y tarjeta de vista previa a la derecha.
### 4.8 Ficha — `/app/partidos/[id]`
Jerarquía: 1) cuándo y estado; 2) la pista con las plazas; 3) lo que toca hacer ahora; 4) la reserva; 5) lo demás.
```
< Partidos
Sábado 26 de diciembre
19:30–21:00                    [Falta 1 >
Nivel 3,0–4,0 · Todos · Organiza Marta R.
┌────────────── pista grande ──────────┐
│  Marta R. 3,5      ║   Jaime L. ≈3,6 │
│  Ana P. 3,1        ║   ( + ) Libre   │
└──────────────────────────────────────┘
[ Unirme al partido ]
Pista ─────────────────────────────────
Sin reservar. Se encarga Marta R.
La reserva se abre el viernes 25 a las 00:00.
[ Me encargo yo ]
Compartir: [ WhatsApp ]  [ Copiar enlace ]
Darme de baja
(organizador) Cambiar la hora · Abrir a todos los socios · Cancelar partido
```
**Acción principal,** solo una, según quién mira:

| Situación | Acción o texto |
|---|---|
| Puede unirse | «Unirme al partido» |
| No puede | Botón desactivado y el motivo de §3.4 a la vista |
| Dentro, faltan jugadores | «Compartir por WhatsApp» |
| Dentro, completo, reserva abierta y sin pista | «Reservar la pista» si es el encargado; si no, «Apuntar la pista» |
| Dentro, completo y todavía sin abrir la reserva | «Partido completo. La reserva se abre el viernes 25 a las 00:00.» |
| Dentro y listo | «Todo listo. Llegad con tiempo: si el titular no aparece en 10 minutos, se anula la pista.» |
| Organizador y pista no conseguida | «Cambiar la hora» |
| Empezado, menos de 60 min | «Podrás apuntar el resultado a partir de las 20:30.» |
| Por resultado | «Apuntar resultado» |
| Le toca responder | «Confirmar resultado» y «No es correcto», con «Si nadie responde antes del lunes a las 21:10, se dará por confirmado.» |
| Le toca responder a la otra versión | «Aceptar su versión» y «No estoy de acuerdo», con «Si nadie responde antes del lunes a las 21:10, decidirá un administrador.» |
| Espera respuesta | «Esperando a que la otra pareja responda.» |
| En revisión | «No hay acuerdo. Lo está revisando un administrador.» |
| Cerrado | Tanteo, ganadores y cambio de nivel de cada jugador: «3,42 → 3,54» (el cambio, solo lo ven los cuatro) |
| Sin resultado / cancelado | «Este partido se quedó sin resultado.» / «Partido cancelado.» y el motivo si lo hay |

**Hojas de confirmación** (panel inferior en móvil, diálogo en escritorio):
- Unirse: «¿Te apuntas? Sábado 26 a las 19:30, con Jaime L. de pareja. Si luego no puedes, date de baja cuanto antes.» «Unirme» / «Ahora no». Sin pareja todavía: «…a las 19:30. Aún no tienes pareja.»
- Baja: «¿Te das de baja? Avisaremos a los demás y tu plaza quedará libre.» Si es titular se añade: «La reserva está a tu nombre: habla con ellos o anúlala por teléfono hasta 8 horas antes.» «Darme de baja» / «Seguir en el partido».
- Cancelar: «¿Cancelas el partido? Avisaremos a los demás. No se puede deshacer.» y, con pista, el recordatorio de §3.5. «Cancelar partido» / «No cancelar».
- Abrir a todos: nivel, tipo y «Lo verán todos los socios. No podrás volver a hacerlo privado.» «Abrir partido».

**Bloque de pista.** Mientras no haya pista, empieza por: «Pala no reserva. Resérvala en el Área de Socios y apúntala aquí.»
- Reserva abierta: «Reservar la pista», «Apuntar la pista» y «No hay pista». Con el partido completo, «Reservar la pista» es la acción principal del encargado y «Apuntar la pista» la de los demás; no se repiten en el bloque. Ayuda: «4 € por pista y turno, 6 € con luz, según las normas publicadas en 2023.»
- Hoja «Reservar la pista»: los pasos en la web del club con el día y el turno del partido, y «Abrir el Área de Socios» (pestaña nueva; dirección en `datos-del-club.md`). Al pulsarlo, la hoja pasa a «Apuntar la pista», que espera a la vuelta.
- Hoja «Apuntar la pista»: «¿Qué pista os ha tocado?» 1–4; «¿A nombre de quién está?» jugadores; «Guardar pista».
- Reservada: «Pista 2, a nombre de Marta R. El titular deja el carnet al recoger la llave.» «Cambiar» / «Quitar pista».
- No conseguida: «No había pista a las 19:30.» Al organizador: «Cambia la hora o cancela el partido.» A los demás: «Marta R. puede cambiar la hora o cancelar.» Siempre queda «Apuntar la pista», por si se consigue.

El bloque de pista lo ven los jugadores. Los demás solo ven si hay pista y su número. Los cuatro jugadores ven entre ellos nombre y apellidos completos; el resto ve nombre e inicial. En escritorio, pista a la izquierda y acciones fijas a la derecha.
### 4.9 Resultado — `/app/partidos/[id]/resultado`
De arriba abajo: título «Resultado del sábado 26»; las dos parejas y «Cambiar parejas»; una fila por set (`Set 3  [4] – [2]  Sin terminar`); quién gana; botón «Enviar resultado».
- Juegos con botones − y + de 48 px; también se escriben. «Añadir set» y «Quitar set». «Sin terminar» aparece solo.
- Línea viva: «Ganan …» o «Empate: no moverá el nivel». Ayuda: «Si se acabó el tiempo, deja el último set como estaba.» Nota: «La otra pareja tiene 48 horas para confirmarlo.»
- «Cambiar parejas»: «¿Quién jugó con [tu nombre]?» y tres opciones.
- Al corregir: título «¿Cuál fue el resultado?», botón «Enviar mi versión», nota «La otra pareja tendrá que aceptarla. Si no hay acuerdo, decidirá un administrador.»
- Errores: «Solo el último set puede quedar sin terminar.», «Revisa el set 1: 6–5 no es un final posible.», «Con dos sets ganados no hay tercero.», «Apunta al menos un juego.», «Otro jugador ya ha apuntado el resultado.» → «Verlo». Fuera de plazo: «El plazo para apuntar el resultado terminó el [fecha].»
### 4.10 Mis partidos — `/app/mis-partidos`
Tres grupos en la misma página, sin pestañas: **Te toca a ti** (resultados por apuntar o responder y pistas de las que estás encargado con la reserva abierta), **Próximos** y **Jugados** (de 20 en 20, «Ver más»). Un grupo vacío no se muestra. Los jugados son filas compactas: fecha, pareja, rivales, tanteo y cambio de nivel. Los cancelados no salen. Vacío total: «Todavía no tienes partidos. Busca uno de tu nivel o crea el tuyo.» → «Buscar partido» y «Crear partido».
### 4.11 Avisos — `/app/avisos`
Lista de más nuevo a más antiguo, 30 y «Ver más». Cada aviso lleva a su partido y se marca leído al abrirlo. «Marcar todo como leído». Vacío: «No tienes avisos. Aquí verás los cambios de tus partidos.»
### 4.12 Perfil — `/app/perfil`, `/app/perfil/editar` y `/app/socios/[id]`
- **El mío:** nombre, nivel grande con dos decimales, nombre del nivel, regla de calado, «Provisional: te faltan 6 partidos para que sea estable» o «Estable», partidos jugados y ganados, y los cinco últimos cambios de nivel. Después: «Editar perfil», «Cómo funciona el nivel» (desplegable), «Repetir cuestionario» si se puede, «Avisos por correo» (interruptor, encendido), «Instalar la app», «Administración» si procede, «Privacidad», «Salir» y «Borrar mi cuenta».
- **Cómo funciona el nivel:** «Va de 1,0 a 7,0. Sube si ganas y baja si pierdes, y se mueve más cuando el resultado sorprende. Solo cuentan los resultados confirmados. Nadie puede cambiarlo a mano.»
- **Editar:** foto (JPG, PNG o WebP hasta 5 MB) y tipo de partido. Nombre, apellidos y número de socio no se cambian: «Para corregirlos, habla con un administrador.» El administrador los corrige en Socios. Sin foto se ven las iniciales.
- **Otro socio:** foto, nombre e inicial, nivel con un decimal, provisional o estable, y partidos jugados. Nada más. No hay buscador de socios: se llega desde un partido.
- **Borrar cuenta:** «Se borrarán tu nombre, tu foto, tu número de socio y tu nivel. Saldrás de tus próximos partidos. En los ya jugados aparecerás como “Socio dado de baja”. No se puede deshacer.» Pide escribir BORRAR. «Borrar mi cuenta».
### 4.13 Administración — `/app/admin`
Cinco secciones, con recuento de pendientes; cada cargo ve solo las suyas. En escritorio, menú lateral; en móvil, pestañas desplazables.
- **Solicitudes:** nombre, apellidos, número, correo y fecha, de más antigua a más nueva. «Aprobar» / «Rechazar» (motivo obligatorio, 5–200 caracteres: «Lo leerá la persona»). Aviso «Número repetido». Vacío: «No hay solicitudes pendientes.»
- **Resultados:** las dos versiones lado a lado, con «Dar por buena esta» en cada una y «Anular resultado». Si juega en él: «Has jugado este partido. Tiene que decidir otro administrador.» Vacío: «No hay resultados en revisión.»
- **Socios:** buscador por nombre o número, estado, «Corregir datos» (nombre, apellidos, número), «Suspender» con motivo y «Volver a admitir». Sin resultados: «No encontramos a nadie con esos datos.»
- **Equipo** (solo superadministrador): quién tiene cargo, con «Cambiar cargo». Para nombrar a alguien, «Dar un cargo» en Socios.
- **Horas de los turnos:** lista con «Añadir hora» y «Quitar». Texto: «Son las horas que se pueden elegir al crear un partido.» Errores: «Tiene que haber 90 minutos entre una hora y la siguiente.», «Elige una hora entre las 09:00 y las 21:30.», «Deja al menos una hora.»

Sin permiso: el texto de §4.2 con «No encontramos esta página.» En la ficha, el administrador ve además «Cancelar partido» y «Quitar jugador», las dos con motivo.

## 5. Sistema visual
### 5.1 Idea
**La pista vista desde arriba, junto al río.** El césped verde con líneas blancas es donde pasa todo; el oro señala lo que falta; el azul es el agua, y el agua mide el nivel. De los carteles del club se toman la letra geométrica y el borde en zigzag, que aquí es el agua. Fondo frío y claro; nada de crema, terracota ni letras con remate.
### 5.2 Color
Contraste WCAG calculado: el texto pide 4,5 o más; los gráficos y el texto grande, 3 o más.

| Nombre | Hex | Uso | Contraste |
|---|---|---|---|
| `cesped` | `#1F6B2E` | Cabecera, pista, botón principal, enlaces | 6,56 blanco encima; 5,78 sobre niebla |
| `cesped-hondo` | `#175424` | Pulsado y ratón encima; texto sobre `brote` | 9,01 blanco encima; 7,60 sobre brote |
| `verde-club` | `#4CA347` | Solo gráfico: franjas de la pista. Nunca lleva texto ni es texto | 3,16 blanco encima, prohibido |
| `brote` | `#E1F0DF` | Fondo de éxito y de opción elegida | 7,60 cesped-hondo encima |
| `oro` | `#F2C73C` | Etiqueta «Falta», plaza libre, contador de avisos | 8,70 tinta encima; 4,06 sobre cesped, gráfico |
| `oro-suave` | `#FFF3C9` | Fondo de aviso | 12,65 tinta encima |
| `cielo` | `#78A8DC` | Agua: borde de río y regla de calado. Decorativo | 5,64 tinta encima |
| `cielo-suave` | `#DCEAF8` | Etiqueta «Falta pista», fondos informativos | 11,48 tinta encima |
| `rio` | `#1B5A85` | Foco de teclado, marcador de la regla | 7,37 sobre blanco; 6,50 sobre niebla |
| `casco` | `#B3261E` | Error y acciones destructivas | 6,53 sobre blanco; 5,54 sobre casco-suave |
| `casco-suave` | `#FCE8E6` | Fondo de error y «No hay pista» | 5,54 casco encima |
| `tinta` | `#0F2F3D` | Texto principal, día elegido | 14,05 sobre blanco; 12,40 sobre niebla |
| `tinta-suave` | `#45606B` | Texto secundario | 6,69 sobre blanco; 5,90 sobre niebla |
| `borde` | `#6B8591` | Borde de campos y controles | 3,89 sobre blanco, gráfico; 3,43 sobre niebla, gráfico |
| `linea` | `#C5D5DD` | Separadores decorativos | No informa |
| `niebla` / `blanco` | `#EAF2F6` / `#FFFFFF` | Fondo de página / tarjetas y líneas de la pista | Ver arriba |

Sobre blanco, `oro` (1,61) no vale como única señal. El color nunca informa solo: siempre va con texto. **Solo tema claro** (`color-scheme: light`): se usa al aire libre y un tema bien hecho vale más que dos a medias.
### 5.3 Tipografía
Dos familias con `next/font/google`, variables, subconjunto `latin`, `display: swap`:
- **Jost:** títulos, horas, niveles y tanteos. Geométrica, de aire art déco como los carteles.
- **Atkinson Hyperlegible Next:** todo lo demás. Diseñada para leerse bien con poca vista.

| Uso | Familia y peso | Tamaño / línea |
|---|---|---|
| Nivel en perfil | Jost 600 | 64 / 64 px |
| Título de entrada | Jost 600 | 36 / 40; 52 / 56 en escritorio |
| Título de página | Jost 600 | 28 / 34 |
| Hora en tarjeta | Jost 600 | 26 / 30 |
| Título de sección | Jost 600 | 20 / 26 |
| Texto y botones | Atkinson 400 y 600 | 17 / 26 |
| Texto secundario | Atkinson 400 | 15 / 22 |
| Etiquetas y barra inferior | Atkinson 600 | 14 / 18, mínimo absoluto |

Tamaños en `rem`. Cifras tabulares en horas, niveles y tanteos. Mayúsculas solo en las abreviaturas de los días.
### 5.4 Forma y espacio
- **Espacios:** 4, 8, 12, 16, 24, 32, 48 y 64 px. Margen de página 16 en móvil y 32 en escritorio.
- **Radios:** pista 4 (una pista tiene esquinas), campos y botones 10, tarjetas 14, hojas 20 arriba, avatares círculo.
- **Sombras:** tarjeta `0 1px 2px rgb(15 47 61 / .08), 0 6px 16px -10px rgb(15 47 61 / .22)`; hoja `0 -8px 32px rgb(15 47 61 / .20)`. Nada más lleva sombra.
- **Alto contraste del sistema:** lo elegido, los interruptores, la sección actual y los bordes de las tarjetas se ven también con los colores del sistema (`contraste.css`).
- **Foco:** al terminar una acción vuelve al botón que la lanzó; si ya no está, al contenido.
- **Zona táctil:** 48 px como mínimo. Botones 52 de alto; en móvil, el principal a todo el ancho.
- **Foco:** contorno `rio` de 3 px separado 2; sobre césped o tinta, blanco.
### 5.5 Piezas
**La pista** (`PistaPlazas`), la pieza que distingue a la app. Va en la tarjeta, la ficha, el resultado y la vista previa.
- Rectángulo `cesped` con franjas verticales alternas de `verde-club` al 14 %. Líneas blancas de 2 px: perímetro, línea de saque a cada lado, a 3 de los 10 m desde el fondo, y línea central desde ella hasta la red. Los dos lados son espejo: avatares sobre la línea de saque y nombres hacia la red. La red, vertical y en el centro, es blanca de 3 px con una sombra corta a la derecha.
- Dos mitades, dos plazas por mitad, una sobre otra. En la tarjeta mide 136 px de alto; en la ficha, 216, y en escritorio la ficha y la portada guardan la proporción real, 2:1.
- **Plaza ocupada:** avatar de 36 px (56 en ficha) con aro blanco de 2 px y, al lado, nombre e inicial en blanco y el nivel en Jost. El nombre se corta con puntos suspensivos y nunca invade la red. A 320 px todo cabe.
- **Plaza libre:** círculo `oro` con «+» en `tinta` y el texto «Libre» en blanco. Es un botón: «Unirme en la plaza 4, de pareja con Jaime L.» Si no se puede unir, círculo de trazo blanco discontinuo, sin «+» y sin botón.
- **Tu plaza:** aro `oro` y el texto «Tú».
- El lector de pantalla recibe una lista: «Pareja 1: Marta R., nivel 3,5; Ana P., nivel 3,1. Pareja 2: …»

**Tarjeta de partido:** blanca. Primera fila, hora a la izquierda y etiqueta de estado pegada al borde derecho; segunda, nivel, tipo y «Privado» con candado si procede; después, la pista. Un partido propio lleva «Juegas tú» junto a la hora.

**Etiqueta de estado:** banderola rectangular de 32 px con una muesca en V a la izquierda (`clip-path`), en los colores de §3.6. Texto `tinta`, salvo blanco sobre `cesped` y `casco` sobre `casco-suave`. Los demás estados usan `cielo-suave` («Por confirmar», «En revisión»), `brote` («Terminado») y `niebla` («Cancelado», «Sin resultado»).

**Selector de día:** botones de 56 × 76 px, desplazables, con el siguiente asomando. Abreviatura, número en Jost 24 y recuento. El elegido va en `tinta` con texto blanco y una esquina `oro` de 12 px arriba a la derecha. Se recorre con flechas.

**Regla de calado** (indicador de nivel): barra horizontal de 12 px con siete marcas numeradas, del 1 al 7, como las del casco de un barco. El agua, `cielo`, llega hasta tu nivel y acaba en un marcador `rio` con el número. Si es provisional, la superficie del agua es discontinua. Solo en perfil, cuestionario y panel de escritorio; en lo demás basta el número.

**Borde de río:** zigzag de 8 px de alto y 16 de paso, `cielo`, bajo la cabecera césped. Sale en la cabecera, la entrada y la página sin conexión. En ningún otro sitio.

**Botones:** principal `cesped` con texto blanco; secundario blanco con borde `borde`; destructivo, texto `casco`, y fondo `casco` solo dentro de la hoja de confirmación. Desactivado: fondo `niebla`, texto `tinta-suave` y el motivo al lado. **Hoja:** desde abajo en móvil, diálogo centrado de 480 px desde 768. Atrapa el foco, se cierra con Escape y lo devuelve. Si la acción es destructiva o no se puede deshacer, y no pide motivo, el foco empieza en la salida. Mientras está abierta, la página de detrás no se mueve.
### 5.6 Movimiento e iconos
- 150 ms para pulsaciones, 240 ms para hojas, curva `cubic-bezier(0.16, 1, 0.3, 1)`. Solo `transform` y `opacity`.
- Dos momentos propios. Al unirte, tu avatar baja a la plaza en 320 ms; si eres el cuarto, la etiqueta pasa a «Completo · Falta pista» o «Listo». Al mostrar el nivel en el cuestionario, el agua sube en 600 ms.
- Con `prefers-reduced-motion`, todo aparece sin moverse.
- Iconos `lucide-react`, trazo 2, 24 px, siempre con texto salvo la campana (con nombre accesible). Sin emojis.
### 5.7 Marca
**Nombre: Pala.** Con una pala se juega al pádel, y la pala es también la parte del remo que entra en el agua. Subtítulo: «Pádel entre socios». El icono es una pala con cuatro agujeros, uno por jugador, metida en el río como un remo; el agujero dorado es la plaza que falta.
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" fill="#1F6B2E"/>
  <g transform="rotate(24 32 32)">
    <path d="M32 3C22 3 16.5 10 16.5 19.5C16.5 28 21 33 26 37L29 41V57H35V41L38 37C43 33 47.5 28 47.5 19.5C47.5 10 42 3 32 3Z" fill="#FFFFFF"/>
    <g fill="#1F6B2E"><circle cx="26.5" cy="14" r="3.2"/><circle cx="37.5" cy="14" r="3.2"/><circle cx="26.5" cy="24.5" r="3.2"/></g>
    <circle cx="37.5" cy="24.5" r="3.2" fill="#F2C73C" stroke="#1F6B2E" stroke-width="1.6"/>
  </g>
  <path d="M0 64V54L8 48L16 54L24 48L32 54L40 48L48 54L56 48L64 54V64Z" fill="#78A8DC"/>
</svg>
```
- De aquí salen favicon, iconos de la PWA, icono de Apple e imagen social (icono, «Pala» y «Pádel entre socios», sin datos). En la versión adaptable (*maskable*), el dibujo de la pala se reduce al 80 % central; el fondo y el agua llegan al borde.
- Nombre en Jost 600, sin transformar. Manifiesto: nombre «Pala», `theme_color` `#1F6B2E`, `background_color` `#EAF2F6`.
- No se usan el escudo, el logotipo ni el gallardete del club.

## 6. Avisos
Todos salen en la app. Los marcados con ✉ van también por correo si «Avisos por correo» está encendido; los de alta y suspensión se envían siempre. Quien provoca un aviso no lo recibe. El asunto del correo es la primera frase; el cuerpo, el texto y un botón a la pantalla. «[partido]» se escribe «sábado 26, 19:30».

| Evento | Destinatario | Texto |
|---|---|---|
| Cargo nuevo ✉ | Esa persona | Ahora eres [cargo] de Pádel Náutico. Lo encontrarás en Administración. |
| Cargo quitado ✉ | Esa persona | Ya no tienes un cargo en Pádel Náutico. Sigues siendo socio como siempre. |
| Alta enviada ✉ | Todo el equipo | Hay una solicitud de alta por revisar. |
| Alta aprobada ✉ | Solicitante | Ya puedes jugar. Busca un partido de tu nivel o crea el tuyo. |
| Alta rechazada ✉ | Solicitante | No hemos podido comprobar tu alta. Motivo: [motivo]. |
| Suspensión ✉ | Socio | Tu acceso está suspendido. Motivo: [motivo]. |
| Se une alguien y faltan plazas | Resto de jugadores | [Nombre] se une al partido del [partido]. |
| Se completa ✉ | Resto de jugadores | Ya sois cuatro para el [partido]. |
| Baja ✉ | Resto de jugadores | [Nombre] se ha dado de baja del [partido]. Queda una plaza libre. |
| Baja del titular ✉ (sustituye al anterior) | Resto de jugadores | [Nombre] se ha dado de baja del [partido] y la reserva estaba a su nombre. Confirmad qué pasa con la pista. |
| Cambia el organizador | Nuevo organizador | Ahora organizas tú el partido del [partido]. |
| Alguien dice «Me encargo yo» | Resto de jugadores | [Nombre] se encarga de reservar la pista del [partido]. |
| Dos días antes, a las 20:00, sin pista ✉ | Encargado | Esta noche a las 00:00 se abre la reserva para el [partido]. Te toca reservar la pista. |
| Pista apuntada o cambiada ✉ | Resto de jugadores | Tenéis la pista [n] para el [partido], a nombre de [titular]. |
| Pista quitada ✉ | Resto de jugadores | El [partido] vuelve a estar sin pista. |
| No hay pista ✉ | Resto de jugadores | No hay pista para el [partido]. El organizador puede cambiar la hora o cancelar. |
| Cambio de hora ✉ | Resto de jugadores | El partido del [día] pasa de las [hora] a las [hora]. Si no te viene bien, date de baja. |
| Día antes, 20:00, listo ✉ | Jugadores | Mañana juegas a las [hora] en la pista [n]. |
| Día antes, 20:00, completo sin pista ✉ | Jugadores | Mañana jugáis a las [hora] y no hay ninguna pista apuntada. |
| Día antes, 20:00, incompleto ✉ | Jugadores | Para mañana a las [hora] aún falta gente. Comparte el partido. (Con pista: Si vais a anular la reserva, es por teléfono hasta 8 horas antes.) |
| Cancelado ✉ | Resto de jugadores | Se ha cancelado el partido del [partido]. (Con pista: el recordatorio de §3.5. Con motivo: Motivo: [motivo].) |
| Llega la hora con menos de cuatro | Jugadores | El partido del [partido] se ha cancelado porque no llegasteis a cuatro. |
| Un administrador quita a un jugador ✉ | Ese jugador; los demás reciben «Baja» | Un administrador te ha quitado del partido del [partido]. Motivo: [motivo]. |
| 90 min tras el inicio, sin resultado | Jugadores | ¿Cómo quedó el partido? Apunta el resultado. |
| Resultado apuntado ✉ | Rivales | [Nombre] ha apuntado [tanteo]. Confírmalo antes del [fecha y hora]. |
| 24 h sin respuesta ✉ | Quienes deben responder | Responde al resultado del [partido] antes del [día y hora]. |
| Resultado discutido ✉ | Pareja que propuso | La otra pareja apunta otro resultado: [tanteo]. Acéptalo o recházalo antes del [fecha y hora]. |
| En revisión ✉ | Jugadores y administradores | No hay acuerdo en el resultado del [partido]. Decidirá un administrador. |
| Resultado cerrado | Los cuatro, también quien lo cierra | Resultado confirmado: [tanteo]. Tu nivel pasa de [x,xx] a [x,xx]. (Empate: Tu nivel no cambia.) |
| Revisión anulada o caducada | Jugadores | El partido del [partido] se queda sin resultado. No cambia el nivel. |

Un recordatorio cuya hora ya había pasado al crear el partido no se envía. Ningún aviso se repite. En los avisos se usa nombre e inicial. Si el correo falla, el aviso en la app se crea igual.

## 7. Privacidad
- **Quién ve qué**

| Dato | El propio | Compañeros de partido | Otros socios | Administradores |
|---|---|---|---|---|
| Nombre e inicial, foto, nivel, partidos jugados | Sí | Sí | Sí | Sí |
| Apellidos completos | Sí | Sí | No | Sí |
| Número de socio y correo | Sí | No | No | Sí |
| Tipo de partido indicado | Sí | No | No | No |
| Historial de resultados | Sí | Solo ese partido | Solo cada partido abierto | Cada partido |

- Sin ser socio aprobado no se obtiene ningún dato, tampoco llamando directamente a la base de datos. Las reglas de acceso de Supabase lo imponen, no la pantalla.
- La foto de Google no se copia: se empieza con iniciales y se sube foto si se quiere. No se pide teléfono, fecha de nacimiento, DNI ni ubicación. No hay analítica de terceros ni publicidad.
- Todo lleva `noindex`. La caché de la PWA guarda solo archivos de la app, nunca datos de socios.
- **Conservación:** una solicitud rechazada y no corregida se borra a los 90 días; los avisos, a los 90. El resto, mientras exista la cuenta.
- **Borrar cuenta:** elimina el perfil y la entrada, y anonimiza los partidos cerrados. En partidos `programado` cuenta como baja; los que tengan el resultado a medias pasan a `sin_resultado`.
- **Repositorio público:** ni nombres, ni números, ni correos en código, pruebas, semillas o capturas. Los administradores van en variables de entorno. Las pruebas usan personas inventadas y correos `@example.com`.
- `/privacidad` explica lo anterior en lenguaje sencillo. Quién es el responsable y el texto definitivo los aprueba el dueño (§9).

## 8. Criterios de aceptación
1. Sin sesión, o con cuenta no aprobada, ninguna ruta ni consulta directa devuelve nombres, partidos ni niveles.
2. Una cuenta de `ADMIN_EMAILS` queda aprobada al enviar el alta y ve Administración; otra queda pendiente y no la ve.
3. Rechazar exige motivo; la persona lo lee, corrige y vuelve a `pendiente`. Sin marcar «Tengo 18 años o más» no se envía el alta.
4. Respuestas de 27 puntos dan 3,7 y ELO 1340; todo a cero da 1,0 y ELO 800; todo al máximo da 5,5 y ELO 1700. Con un partido cerrado con ganador no se puede repetir el cuestionario, ni por pantalla ni por petición directa.
5. Entre cuatro jugadores de ELO 1200 con 10 o más partidos, ganar deja 1216 y perder 1184; con menos de 10, 1224 y 1176.
6. Un organizador de 3,4 con «Parecido» crea un rango de 2,9 a 3,9; un socio de 2,8 ve el motivo y el servidor lo rechaza.
7. Dos peticiones simultáneas por la última plaza dejan exactamente cuatro jugadores.
8. Nadie puede estar en dos partidos no cancelados el mismo día, ni creando ni uniéndose.
9. Un privado no aparece en la lista de quien no juega en él; con el enlace, un socio aprobado puede unirse.
10. Al irse el organizador, lo es el más antiguo; al irse el último, el partido se cancela.
11. Para el sábado 26 no se puede apuntar pista el jueves 24 a las 23:59; sí el viernes 25 a las 00:00, hora de Madrid. Dos partidos del mismo día y hora no pueden tener la misma pista.
12. «No hay pista» avisa a los demás, y el organizador puede cambiar la hora o cancelar.
13. Si se va el titular, la pista vuelve a «sin reservar» y los demás reciben el aviso.
14. Crear, ficha y entrada dicen que la app no reserva la pista. Ningún texto da a entender lo contrario.
15. No se puede apuntar antes de 60 min del inicio ni después de 7 días.
16. 6-4, 3-6 y 4-2 sin terminar da ganador; 6-4, 4-6 y 3-3 da empate y no mueve el nivel.
17. Confirmar dos veces, o a la vez que vence el plazo, mueve el nivel una sola vez.
18. Una propuesta sin respuesta se cierra a las 48 h; una contrapropuesta sin respuesta va a revisión. Un administrador que jugó el partido no puede decidir su revisión.
19. Con la tarea programada parada, los estados que se ven siguen siendo correctos.
20. A 320, 375, 768, 1024 y 1440 px no hay desplazamiento horizontal de página ni nombres sobre la red.
21. Todo el recorrido se hace con teclado, y el análisis automático de accesibilidad no da fallos graves.
22. Con el texto al 200 % no se pierde contenido. En el iPhone la letra crece con el tamaño elegido en Ajustes y nunca baja del normal; la cabecera y la barra de abajo apenas crecen. Con movimiento reducido no hay animaciones.
23. No queda rastro visible de la app anterior, torneos, ranking, tema oscuro ni verde neón; las rutas antiguas redirigen.
24. En el repositorio no hay correos, nombres ni números de socio reales.

## 9. Para el dueño
| Asunto | Recomendación | ¿Bloquea? |
|---|---|---|
| **Hablar con el club** antes de ofrecerla a los socios. La app se dirige a ellos y cita sus normas | Enseñársela terminada, pedir su visto bueno y, de paso, preguntar por los turnos. Hasta entonces, probarla con conocidos | No bloquea construir. Sí abrirla a los socios |
| **Quién administra.** Hacen falta los correos de Google de los administradores | Dos personas: tú y otro socio, para que nadie decida sobre sus propios partidos | Bloquea la primera alta real |
| **Privacidad:** quién es el responsable de los datos y el texto legal | Que figure una persona o el club, con un correo de contacto, y que lo revise alguien que sepa | Bloquea abrirla a los socios |
| **Publicar sobre la app actual,** que tiene usuarios y torneos reales | Usar la misma base de datos con tablas nuevas, sin borrar nada, y hacer copia antes | Bloquea publicar |
| **Horas de los turnos** | Confirmadas el 2026-12-24. Volver a mirarlas en verano | No |
| **Menores de 18** | Empezar solo con adultos y decidirlo con el club más adelante | No |
