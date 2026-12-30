# Pala — mejoras: avisos, plazas, compañeros y competiciones
Fecha: 2026-12-24. Autor: PO (`nautico-po`). Amplía `2026-12-24-club-nautico-design.md` (aquí, «V1»). Hechos del club: `docs/club/datos-del-club.md`. Las personas de los ejemplos son inventadas.

## 1. Qué se hace y qué no
Encargo del dueño: funciones 1 a 8, sin la 7. **Orden: 1 → 2 y 3 → 4, 5 y 6 → 8.** Cada entrega funciona sola y no enseña botones de la siguiente.

**Sustituye a la V1** en: avisos push, lista de espera (§3.4), torneos (§2) y «quien falte entra con el enlace» (§3.3). Todo lo demás sigue igual.

**Fuera:** reservar pista desde Pala, chat, pagos, clasificación por nivel, buscador de socios, invitados no socios y sanciones automáticas.

**Reglas comunes**
- Todo se comprueba en el servidor, con hora de Madrid. Los plazos se calculan al leer o al actuar; la tarea programada solo avisa y deja escrito el cambio.
- **Un partido por persona y día** no tiene excepciones, tampoco en competición. Esperar, estar invitado o tener disponibilidad no ocupa el día; jugar, sí.
- **Suspendido:** no recibe avisos de partidos, invitaciones ni ofertas, y sale de listas de espera y competiciones. Sus compañeros y su disponibilidad se conservan ocultos y vuelven si se le readmite. **Dado de baja:** se borra todo (§10).
- **La pantalla nunca revela por qué otra persona no puede jugar** (otro partido, suspensión, invitaciones silenciadas).
- Errores al guardar y sin permiso: los textos de V1 §4.2.

**Navegación: ninguna pestaña nueva.** Siguen Partidos, Crear, Mis partidos y Perfil.

| Pantalla nueva | Ruta | Se llega desde |
|---|---|---|
| Avísame | `/app/avisame` | Partidos y Perfil |
| Compañeros | `/app/companeros` | Perfil, Crear y la ficha |
| Torneos y liga | `/app/competiciones` y `/app/competiciones/[id]` | Partidos (si hay alguna abierta o en juego), Mis partidos y Perfil |
| Administrar competiciones | `/app/admin?seccion=competiciones` | Administración |

En Perfil, las filas nuevas van tras «Editar perfil», en este orden: «Avisos en este dispositivo», «Avísame si sale un partido», «Compañeros», «Torneos y liga».

## 2. Avisos en el móvil (1)
**Objetivo:** que quien tiene que hacer algo se entere sin abrir la app.

**Reglas**
- Se activan **por dispositivo**, siempre tras pulsar un botón. El permiso del navegador no se pide nunca al abrir la app. Máximo 5 dispositivos por socio; el sexto sustituye al más antiguo.
- **iPhone:** iOS 16.4 o posterior y Pala abierta desde el icono de la pantalla de inicio. La app instalada no comparte la sesión con Safari: hay que entrar otra vez, y se dice.
- El aviso en la app se crea siempre. El móvil es una copia; si falla, no se pierde nada. Un dispositivo que el servicio de avisos da por caducado se borra.
- «Salir» quita los avisos de ese dispositivo. Si entra otra persona en el mismo, tiene que activarlos ella.
- **En la pantalla bloqueada no salen nombres, motivos ni tanteos.** Por eso el texto del móvil es propio (§8).
- Pulsar el aviso abre su pantalla y lo marca leído. Un aviso nuevo del mismo partido sustituye en el móvil al anterior.
- **El correo es el respaldo:** cuando esté encendido, solo sale si el socio no tiene ningún dispositivo activo. Los de cuenta salen siempre. Hoy está apagado y no se ofrece.
- Un solo interruptor, sin ajustes por tipo de aviso. Los de oportunidad se gobiernan en «Avísame».
- Se envían al momento, no en la tarea de cada hora. La tarea pasa a **cada 5 minutos** para recordatorios, turnos de espera y avisos retenidos de noche.

**Perfil, fila «Avisos en este dispositivo»**

| Situación | Se ve |
|---|---|
| Se puede y está apagado | Interruptor apagado. Ayuda: «Te avisamos si falta gente, te toca reservar o hay un resultado por confirmar.» |
| Encendido | Interruptor encendido y botón «Enviar un aviso de prueba» |
| iPhone sin instalar | Botón «Cómo activarlos», que abre la hoja |
| Permiso denegado | «Los avisos están bloqueados. Actívalos en los ajustes del navegador o del móvil, en Pala.» |
| No compatible | «Este navegador no admite avisos. Los verás aquí, en la campana.» |

- **Hoja de iPhone**, «Avisos en el iPhone»: «1. En Safari, pulsa Compartir y “Añadir a pantalla de inicio”.» «2. Abre Pala desde el icono nuevo y entra otra vez con Google.» «3. Ve a Perfil y enciende los avisos.» Botón: «Entendido».
- **Invitación:** en la ficha, debajo de la pista, tras crear o unirse, si el dispositivo aún no los tiene: «¿Te avisamos si cambia algo?» «Activar avisos» / «Ahora no». Con «Ahora no» no vuelve a salir en 30 días en ese dispositivo.
- **Prueba:** «Los avisos funcionan. Te escribiremos solo cuando haga falta.» Error: «No hemos podido activar los avisos. Inténtalo otra vez.»

**Se acepta si**
1. Abrir la app no muestra nunca la petición de permiso del navegador.
2. Con los avisos activos y la app cerrada, una baja llega a los demás en menos de un minuto y abre la ficha correcta.
3. En un iPhone sin instalar sale la hoja, no un interruptor que no hace nada.
4. Tras «Salir», ese dispositivo no recibe nada más.
5. Ningún aviso del móvil contiene el nombre de otra persona, un motivo ni un tanteo.
6. Si falla el servicio de avisos, la acción se guarda y el aviso está en la campana.

## 3. Avísame si sale un partido (2)
**Objetivo:** que un partido encuentre a quien le viene bien sin que tenga que mirar cada día.

**Reglas**
- Hay que tener nivel. Se marcan casillas de una semana tipo: 7 días × 3 franjas, según la hora de inicio: **Mañana** (antes de las 14:00), **Tarde** (de 14:00 a 17:59) y **Noche** (desde las 18:00). Vale para todas las semanas hasta que se cambie. Nueve horas por siete días serían 63 casillas: demasiado.
- Se avisa si se cumple todo: partido `programado` y **abierto**, con plaza libre para cualquiera, su nivel y su tipo encajan, no juega ese día, no está ni ha estado en ese partido, y faltan **90 minutos** o más.
- El partido se vuelve candidato al crearse, al abrirse uno privado, al cambiar de hora o al quedar una plaza que la lista de espera no cubre. Se esperan **10 minutos** y se comprueba otra vez.
- **Límites:** un aviso por partido y persona, y **2 al día en el móvil**. Los demás quedan en la campana.
- Privados y partidos de competición, nunca.
- Quien crea el partido no sabe a quién ni a cuántos se ha avisado.

**Pantallas**
- **Partidos:** debajo de los partidos del día, para que la lista se vea al entrar, una fila: «Avísame si sale un partido» o, si está encendido, «Te avisamos: martes noche, sábado mañana» (con más de dos franjas, «Te avisamos en 5 franjas»). No se repite cuando el día está vacío.
- **`/app/avisame`:** título «Avísame si sale un partido». Texto: «Marca cuándo te viene bien. Te avisaremos si sale un partido de tu nivel.» Interruptor «Avisarme», rejilla y botón «Guardar».
- **Rejilla:** una fila por día. A 320 px, el nombre del día arriba y debajo tres casillas de 48 px de alto a partes iguales; desde 768 px, tabla de cuatro columnas. Marcada: fondo `brote`, borde `cesped` de 2 px y marca de verificación. Cada casilla se lee «Martes, noche, desde las 18:00».
- Al guardar: «Guardado. Te avisaremos.» Sin ninguna franja: «Marca al menos una franja o apaga los avisos.» Sin nivel: «Te falta el nivel para poder jugar.» → «Contestar cinco preguntas». Sin avisos en el dispositivo: «Los verás en la campana. Para recibirlos en el móvil, activa los avisos.» → «Activar avisos».

**Se acepta si**

7. Con «martes noche» y nivel 3,4, un partido abierto del martes a las 19:30 de 3,0 a 4,0 avisa una vez; uno de 4,0 a 5,0, uno privado o uno a las 16:30 no avisan.
8. Quien ya juega ese martes no recibe nada.
9. Un partido cancelado o completado antes de 10 minutos no avisa a nadie.
10. El tercer aviso de oportunidad del día queda en la campana y no llega al móvil.

## 4. Lista de espera (3)
**Objetivo:** que una baja se cubra sola y por orden.

**Entrar**
- En un partido `programado` y completo, abierto o privado con enlace, quien cumpla **todas las demás condiciones para unirse** (nivel, tipo, día libre). Máximo **6 personas** por partido; se puede esperar en varios.
- El nivel se comprueba al apuntarse. Si después se mueve unas décimas, se respeta el sitio.
- Quien se une a otro partido ese día sale de las listas de ese día y se le dice en la hoja de unirse: «Saldrás de la lista de espera del partido de las 19:30.»
- Quien se da de baja puede apuntarse, al final. Quien quitó un administrador, no.
- Los jugadores ven cuántos esperan, no quiénes. Quien espera ve su puesto.

**Cuando queda una plaza:** se **ofrece** al primero; no se le mete sin preguntar, porque entrar compromete su día.

| Falta para el partido | Qué ocurre |
|---|---|
| 24 h o más | Turno de **2 h** para el primero |
| De 3 h a 24 h | Turno de **30 min** |
| Menos de 3 h, o menos de 12 h si son horas de silencio | Sin turnos: se avisa a toda la lista a la vez, la plaza queda libre para todos y entra quien llegue antes |

- El turno no corre de 22:00 a 08:00. Uno abierto a las 21:30 con 2 h acaba a las 09:30. Si durante un turno se llega a la última fila de la tabla, se aplica.
- Durante el turno, la plaza está **guardada**: solo entra quien lo tiene. Con dos plazas libres hay dos turnos a la vez.
- «No puedo» o dejar pasar el turno saca de la lista y pasa al siguiente. Sin nadie más, la plaza queda libre para todos y actúa «Avísame».
- **Cambio de hora:** la lista se conserva, se avisa a todos y los turnos abiertos vuelven a empezar. **Cancelación o inicio:** la lista se borra; si se cancela, se avisa.
- Suspender o borrar una cuenta la saca de la lista; si tenía el turno, pasa al siguiente.

**Ficha**

| Quién mira | Se ve |
|---|---|
| Puede esperar | «Está completo. Si alguien se cae, te avisamos por orden.» Botón: «Apuntarme a la lista de espera» |
| Ya espera | «Eres el 2.º de la lista de espera.» Botón: «Salir de la lista» |
| Tiene el turno | «Hay una plaza para ti hasta las 18:30.» «Unirme al partido» / «No puedo» |
| Lista llena | «El partido y la lista de espera están completos.» |
| Otro socio durante un turno | «La plaza está guardada para la lista de espera hasta las 18:30.» Botón: «Apuntarme a la lista de espera» |
| Jugadores | «2 personas en lista de espera» o, en un turno, «Estamos avisando a la lista de espera.» en lugar de compartir |

Etiqueta durante un turno: «Avisando a la lista», en `cielo-suave`; para quien tiene el turno, «Falta 1». Mis partidos añade el grupo **En espera** tras Próximos, y un turno abierto sale en **Te toca a ti**: «Tienes plaza: contesta». Error al llegar tarde: «Tu turno terminó a las 18:30.»

**Se acepta si**

11. Con dos en espera, una baja a dos días ofrece la plaza solo al primero; a las 2 h, al segundo; después queda libre para todos.
12. Durante el turno, otro socio no puede entrar ni con petición directa.
13. Baja a las 23:00 para un partido a las 19:30 del día siguiente: el aviso sale a las 08:00 y el turno acaba a las 08:30. Para uno a las 09:00, avisa a todos en el momento.
14. Con la tarea parada, un turno vencido ya no deja entrar a su dueño y se ofrece al siguiente en cuanto alguien abre el partido.

## 5. Invitaciones: la pieza común de 4 y 5
- Una **invitación** es un aviso con acceso a un partido, aunque sea privado. **No guarda plaza:** entran los primeros que aceptan.
- Invita cualquier jugador mientras haya plaza. Hasta **8 personas** por partido, una vez cada una, y **20 al día** por socio.
- En un partido abierto, el invitado tiene que encajar en nivel y tipo, como todos. En un privado, no hay límite de nivel.
- Se responde en la ficha: «[Nombre] te invita a este partido.» «Unirme al partido» / «No puedo». «No puedo» avisa a quien invitó, solo en la campana. No contestar no tiene consecuencias.
- Caduca al empezar, cancelarse o completarse el partido; si se completa, puede ir a la lista de espera.
- **Silenciar:** bajo la invitación, «No recibir invitaciones de [Nombre]». Quien invita no se entera: su pantalla dice lo mismo que siempre.
- El invitado que ya juega ese día ve el motivo de siempre. A quien invita no se le dice.

## 6. Repetir partido y compañeros (4 y 5)
### 6.1 Repetir partido
**Objetivo:** cerrar el partido de la semana que viene en dos toques.
- Lo ve cualquiera de los cuatro en un partido que llegó a jugarse: `por_resultado` (pasados 60 min), `propuesto`, `discutido`, `en_revision`, `cerrado` o `sin_resultado`.
- Abre «Crear partido» ya relleno: el **próximo mismo día de la semana**, desde mañana y dentro de los 7 días permitidos; misma hora si sigue en la lista y hay pistas; **privado**. Se puede cambiar el día y la hora. La hora que ya no vale queda sin elegir.
- Se crea con quien lo pide dentro e **invita a los otros tres**. No se les apunta: ocuparía su día sin preguntar. Si alguien no puede, el organizador puede invitar a otro o abrir el partido.
- Solo hay **una repetición viva por partido**. Si otro se adelantó: «Ya se ha repetido este partido.» → «Verlo».
- Con alguien dado de baja o suspendido: «Uno de los cuatro ya no puede jugar. Quedará una plaza libre.» Los demás reciben su invitación.
- Los partidos de competición también se repiten, como partido normal.

Botón en la ficha, tras el resultado: «Repetir partido». En la pantalla de crear, título «Repetir partido»; línea «Invitaremos a Ana P., Jaime L. y Marta R. Entrarán cuando acepten.»; botón «Crear e invitar». Al terminar: «Partido creado. Hemos invitado a los demás.» No se copia la pista: sigue el aviso de que Pala no reserva.

### 6.2 Compañeros
**Objetivo:** invitar directamente a la gente con la que te gusta jugar.
- Lista **privada y de una sola dirección**. La otra persona no lo sabe. Hasta 30.
- Solo se guarda a alguien con quien se haya coincidido en un partido **ya empezado y no cancelado**. Así no hace falta un buscador de socios.
- Se guarda en el perfil de la otra persona: «Guardar en compañeros» / «Quitar de compañeros». Tras cerrarse un resultado, la ficha ofrece «Guardar compañeros», con los tres para marcar.
- Quien se suspende desaparece de la lista; quien se da de baja se borra.
- **`/app/companeros`:** foto, nombre e inicial, nivel y «Quitar». Debajo, si hay: «Invitaciones silenciadas», con «Volver a permitir». Vacío: «Aún no has guardado a nadie. Cuando juegues con alguien, podrás guardarlo desde su perfil.»
- **Crear:** tras «Tipo», plegado, «Invitar a compañeros (opcional)». Texto: «Entran los primeros que acepten.»
- **Ficha:** botón secundario «Invitar a compañeros» mientras falte gente. En partidos abiertos: «Solo salen los que encajan con el nivel y el tipo del partido.» Botón: «Enviar 3 invitaciones». Al terminar: «Invitaciones enviadas.»
- Errores: «Ya has guardado a 30 personas. Quita a alguien antes.», «Puedes invitar a 8 personas por partido.», «Hoy ya has enviado 20 invitaciones. Mañana podrás enviar más.»

**Se acepta si**

15. Repetir un partido del sábado 26 el domingo 27 propone el sábado 2 a la misma hora, privado, con una sola persona dentro y tres invitadas.
16. Dos jugadores que pulsan a la vez crean un único partido.
17. Un invitado entra en el privado sin enlace; otro socio con la misma dirección, no.
18. Invitar a quien te ha silenciado muestra «Invitaciones enviadas.» y no le llega nada.
19. No se puede guardar a alguien con quien no se ha jugado, ni con petición directa.

## 7. Marcar a quien no se presenta (6)
**Objetivo:** que un administrador vea si alguien falla a menudo. Es información, no un castigo.
- Marca cualquiera de los otros jugadores de un partido que empezó con cuatro, desde **15 min** hasta **72 h** después de la hora de inicio. Se puede deshacer en ese plazo. No hay texto libre: evita acusaciones escritas.
- **No toca el resultado ni el nivel.** Si lo hiciera, bastaría marcar una ausencia para no perder nivel. A quien marca, el partido deja de salirle en «Te toca a ti»; si nadie apunta resultado, acaba en `sin_resultado` como hasta ahora.
- **Solo lo ven los administradores:** ni los otros jugadores ni la persona marcada reciben nada. La persona puede pedir sus datos por el contacto de privacidad; se le responde sin decir quién marcó.
- Cuentan **partidos distintos**, no marcas. Con **3 en 90 días** se avisa a los administradores. Nada se suspende solo.
- Un administrador no ve las marcas sobre él ni decide las de un partido que jugó. Puede «Descartar» una marca errónea.
- Cada marca se borra a los **180 días** del partido.

**Pantallas**
- **Ficha,** en «Más opciones»: «Alguien no vino». Hoja «¿Quién no vino?»: los otros tres, para marcar uno o varios. Texto: «Solo lo verán los administradores. No cambia el resultado.» «Enviar» / «Cancelar». Hecho: «Gracias. Lo verán los administradores.» Después, «Deshacer» hasta las 72 h. Fuera de plazo no hay botón; por petición directa: «El plazo para marcarlo ha terminado.»
- **Administración → Socios:** filtro «Con ausencias» y, en la ficha del socio, «No vino a 2 partidos en 90 días». Se despliega: fecha, «Lo dicen 2 de 3», quiénes y, si procede, «Este partido tiene resultado confirmado.» Botón «Descartar». Vacío: «Nadie tiene ausencias marcadas.»

**Se acepta si**

20. Dos marcas sobre la misma persona en el mismo partido cuentan como una ausencia.
21. Ninguna pantalla ni petición de un socio devuelve ausencias, tampoco las suyas.
22. Marcar una ausencia no cambia el estado del partido ni el nivel de nadie.

## 8. Tabla única de avisos
**Silencio: de 22:00 a 08:00** no suena el móvil. Lo retenido sale a las 08:00 si sigue siendo cierto. **Urgente (U)** sí suena de noche cuando el partido empieza en menos de 12 h. La campana recibe todo al momento. «Correo» se aplica cuando esté encendido y sin dispositivo activo (§2). Quien provoca un aviso no lo recibe. Si a alguien le tocan varios por lo mismo, solo recibe el primero de: espera, invitación, avísame.

| Qué | A quién | Cuándo | Móvil (texto) | Correo |
|---|---|---|---|---|
| Alta aprobada, rechazada, suspensión | Interesado | Al momento | Hay novedades sobre tu cuenta. | Siempre |
| Solicitud de alta | Administradores | Al momento | Hay una solicitud de alta por revisar. | Sí |
| Alguien se une y faltan plazas; se encarga otro; cambia el organizador | Jugadores (V1 §6) | Al momento | No | No |
| Se completa | Jugadores | Al momento | Ya sois cuatro para el [partido]. | Sí |
| Baja | Resto | Al momento, U | Queda una plaza libre en tu partido del [partido]. | Sí |
| Baja del titular | Resto | Al momento, U | Revisad la pista del [partido]: el titular se ha dado de baja. | Sí |
| Un administrador te quita | Interesado | Al momento, U | Ha cambiado tu partido del [partido]. Míralo en Pala. | Sí |
| **Te toca reservar** | Encargado | Dos días antes, 20:00, sin pista | Esta noche a las 00:00 se abre la reserva para el [partido]. Te toca reservar. | Sí |
| **Sigue sin pista** (nuevo) | Encargado | Día antes, 08:00, sin pista | La reserva para el [partido] ya está abierta. Resérvala y apúntala en Pala. | No |
| Pista apuntada, quitada o no conseguida | Resto | Al momento, U | Pista [n] para el [partido]. / El [partido] está sin pista. | Sí |
| Cambio de hora | Resto, en espera e invitados | Al momento, U | El partido del [día] pasa a las [hora]. | Sí |
| Víspera: listo, sin pista o falta gente | Jugadores | Día antes, 20:00 | Los textos de V1 §6 | Sí |
| Cancelado | Resto, en espera e invitados | Al momento, U | Se ha cancelado el partido del [partido]. | Sí |
| ¿Cómo quedó? | Jugadores | 90 min tras el inicio | Apunta el resultado del partido. | No |
| **Confirma el resultado** | Quien debe responder | Al apuntarse y a las 24 h | Confirma el resultado del [partido] antes del [día y hora]. | Sí |
| Resultado discutido | Quien debe responder | Al momento | La otra pareja apunta otro resultado. Respóndele en Pala. | Sí |
| En revisión | Jugadores y administradores | Al momento | Solo a administradores: Hay un resultado por revisar. | Sí |
| Resultado cerrado o sin resultado | Los cuatro | Al momento | No | No |
| **Avísame** | Quien encaja (§3) | A los 10 min; 2 al día | Sale un partido para ti: [partido]. [Falta 1 / Faltan n]. | No |
| **Tu turno de espera** | El que toca | Al momento, U | Hay una plaza para ti el [partido]. Contesta antes de las [hora]. (Sin turnos: Entra quien llegue antes.) | Sí |
| Turno perdido | Quien lo tenía | Al vencer | No | No |
| **Invitación** | Invitado | Al momento | Te invitan a un partido: [partido]. | Sí |
| «No puedo» de un invitado | Quien invitó | Al momento | No | No |
| Tres ausencias en 90 días | Administradores | Al llegar a 3 | No | No |
| Te proponen como pareja | La otra persona | Al momento | Te proponen jugar en pareja: [competición]. | Sí |
| Pareja aceptada, rechazada o retirada | Quien queda | Al momento | Hay novedades sobre tu pareja en [competición]. | Sí |
| Cruces publicados, o rival nuevo | Las parejas | Al momento | Ya tienes rival en [competición]. Tenéis hasta el [día y mes] para jugarlo. | Sí |
| Un administrador decide el cruce, da más días o se cierra solo | Los cuatro, salvo quien reciba a la vez «rival nuevo» o «ha terminado» | Al momento | Hay novedades sobre vuestro cruce de [competición]. | Sí |
| Fecha propuesta | Los otros tres | Al momento | Te proponen fecha para [competición]: [partido]. | Sí |
| Fecha descartada | Los otros tres | Al momento, U | Hay que buscar otra fecha para [competición]. | Sí |
| Cruce sin fecha | Los cuatro | 5 días antes del límite, 10:00 | Falta poner fecha a tu cruce de [competición]. | Sí |
| Cruce por decidir, o inscripción cerrada | Administradores | Al momento | Hay algo por decidir en [competición]. | Sí |
| Competición terminada o cancelada | Inscritos | Al momento | [Competición] ha terminado. / se ha cancelado. | Sí |

Los avisos nuevos en la campana usan el texto del móvil, con nombre e inicial cuando ayuda: «Ana P. te invita a un partido: sábado 26, 19:30.» Ningún aviso se repite.

**Se acepta si**

23. Una invitación a las 23:00 suena a las 08:00; si el partido se ha cancelado antes, no suena.
24. Cancelar a las 23:00 un partido de las 09:00 suena al momento.

## 9. Torneos sociales y liga interna (8)
**Objetivo:** tener un motivo para jugar cada semana. Una sola pieza, la **competición**, con dos formatos. **Cada cruce se juega como un partido normal de Pala:** misma pista, mismo resultado y mismo nivel.

**Por qué por semanas y no en un día:** el club permite un turno por persona y día. Un torneo de una tarde lo incumpliría.

### 9.1 Formatos
| | Liga | Torneo |
|---|---|---|
| Parejas | De 4 a 24 | De 4 a 16 |
| Forma | Grupos; todos contra todos, una vuelta | Eliminatoria; quien pierde queda fuera |
| Reparto | Por nivel medio de la pareja, de mayor a menor. Grupos = parejas ÷ 6, hacia arriba, lo más iguales posible; los primeros, más grandes. Con 7 parejas, un solo grupo | Cuadro de 4, 8 o 16. Posiciones por nivel medio: la 1.ª contra la última, y así; las dos primeras solo pueden cruzarse en la final. Si faltan parejas, las de más nivel pasan la primera ronda |
| Empate a nivel | Va antes la inscripción más antigua | Igual |
| Rondas | Con *n* parejas en el grupo: *n* − 1 si es par; *n* si es impar, y cada una descansa una vez | Octavos, cuartos, semifinales y final |
| Ganador | Uno por grupo | Uno |

Se usa el nivel del momento de generar los cruces. La posición por nivel no se enseña: hasta el sorteo, las parejas empatadas comparten puesto y van por orden de inscripción.

### 9.2 Crear e inscribirse
- **Crea y dirige un administrador.** Datos: formato, nombre (3–40), tipo (Todos, Femenino, Masculino), nivel mínimo y máximo de cada jugador (por defecto, cualquiera), máximo de parejas (por defecto, 12 en liga y 8 en torneo), cierre de inscripción (23:59 del día elegido), lunes de comienzo (al menos 2 días después) y duración de cada ronda: **1 o 2 semanas**; por defecto, 2.
- **Inscripción por parejas.** Un socio con nivel propone a un compañero guardado o le pasa un enlace. La pareja cuenta **cuando la otra persona acepta**. El enlace vale para una sola persona y hasta el cierre.
- Una pareja por persona y competición. Se puede estar en varias. Nivel y tipo se comprueban a los dos al aceptar; si luego cambia el nivel, siguen dentro.
- Lleno: la pareja queda en **reserva**, por orden de aceptación, y entra si otra se retira antes de generar los cruces.
- Hasta entonces, cualquiera de los dos se retira sin más. No se cambia a un miembro: se retira la pareja y se inscribe otra.
- **Cierre:** el administrador ve los cruces en previsión y pulsa «Publicar cruces». Con menos de 4 parejas solo puede ampliar la inscripción o cancelar. Si a los 7 días del cierre no ha hecho nada, se cancela sola. Si publica tarde, el comienzo pasa al lunes siguiente.
- Después de publicar solo se pueden ampliar plazos, decidir cruces, retirar parejas o cancelar.

Estados: `inscripcion` → `en_juego` → `terminada`; o `cancelada`.

### 9.3 Jugar un cruce
1. Los cuatro ven rival y fecha límite (domingo, fin de la ronda). En liga pueden jugar antes una ronda futura; en torneo, en cuanto se conozcan los dos rivales.
2. Cualquiera pulsa **«Proponer fecha»**: día y hora con las reglas de crear. Nace un partido privado del cruce, con él dentro y las parejas ya puestas. **Solo entran esos cuatro**; no se comparte, no se abre y no tiene lista de espera.
3. Los demás responden «Me viene bien» o «No puedo». Un «No puedo», una baja posterior o llegar a la hora sin los cuatro **cancela esa fecha** y el cruce vuelve a «sin fecha». Solo hay una fecha viva por cruce.
4. Pista, recordatorios, resultado, 48 h y revisión: como en V1. Las parejas no se pueden cambiar al apuntar el resultado.
5. En **torneo tiene que haber ganador**: si el turno acaba en empate, se juega un último juego a punto de oro y se apunta. Error: «En el torneo tiene que haber ganador. Si acabáis igualados, un último juego lo decide.» En liga el empate vale.

**Cambiar la hora** funciona como siempre. **Un partido por persona y día:** quien ya juega ese día ve el texto habitual y propone otro. Un cruce no desplaza a ningún partido.

**Si no se juega.** El cruce pasa a **por decidir** si llega el límite sin partido jugado, si el partido acaba en `sin_resultado` o si un jugador pulsa «No se ha jugado» (desde 15 min después de la hora y antes de que haya un resultado apuntado). Una fecha ya cerrada dentro del límite espera a su resultado.
- Un administrador que no juegue el cruce elige: «Gana [pareja]», «Dar 7 días más» o, solo en liga, «Dejar sin jugar».
- **Sin decisión en 7 días:** en liga, 0 puntos para ambas; en torneo, pasa la pareja que propuso fecha primero. Si nadie propuso, no pasa ninguna y su siguiente rival avanza; si es la final, queda sin ganador.
- Ganar así cuenta como 6-0, 6-0 en la tabla y **no mueve el nivel**.
- Si una ronda del torneo se retrasa, la siguiente dura al menos 7 días desde que se conocen los dos rivales.

### 9.4 Clasificación de la liga
Ganar, **3 puntos**; empatar, 1; perder, 0. Quien no juega, 0. Con igualdad a puntos, en este orden: 1) puntos en los partidos entre las empatadas; 2) diferencia de sets completos; 3) diferencia de juegos; 4) sorteo, una sola vez al acabar el grupo, y se dice. Los criterios 2 y 3 usan todos los partidos del grupo. Solo cuentan resultados cerrados.

### 9.5 Retiradas
- Se retira la pareja entera, por decisión de cualquiera de los dos, del administrador, o porque uno queda suspendido o borra su cuenta. Se cancela su fecha pendiente. Un resultado ya apuntado sigue su curso, salvo si se borra la cuenta (V1 §7): ese cruce lo gana la otra pareja.
- **Liga:** si había jugado menos de la mitad de sus partidos, no cuenta ninguno para la tabla; si había jugado la mitad o más, los pendientes los ganan sus rivales. **Torneo:** pasa el rival. Los niveles ya movidos no cambian.
- Si se retiran las dos de un cruce, en liga no puntúa nadie y en torneo avanza el siguiente rival.
- **Cancelar la competición** exige motivo, cancela las fechas pendientes y conserva lo jugado.

### 9.6 Pantallas y textos
- **Entrada en Partidos:** una fila fija bajo el título. Con algo abierto o en juego, destacada: «Liga de primavera · Inscripción hasta el 12 de marzo»; por debajo de 640 px, solo el nombre. Si no, «Torneos y liga», que lleva a la lista.
- **`/app/competiciones`:** «Torneos y liga», con «Inscripción abierta», «En juego» y «Terminadas». Vacío: «Ahora no hay torneos ni liga. Los verás aquí cuando se abra la inscripción.»
- **Ficha en inscripción:** fechas, nivel, tipo, «7 de 12 parejas», lista de parejas y botón «Inscribirme con mi pareja». Hoja: compañeros que encajan o «Enviar enlace a mi pareja». Aviso: «Los socios verán vuestros nombres y resultados en esta competición.»
- Estados propios: «Esperando a que Jaime L. acepte.» · «Estáis inscritos.» · «Sois la 1.ª pareja en reserva.» Quien recibe la propuesta: «Aceptar» / «No, gracias». Retirarse: «¿Os retiráis? Se retira la pareja entera y no se puede deshacer.» «Retirarnos» / «Seguir».
- **Ficha en juego:** 1) **tu cruce**, con rival, límite y acción; 2) tabla o cuadro; 3) todos los cruces.
- **Tabla:** a 320 px, puesto, pareja (dos líneas y, debajo, sets y juegos), J y Pts; desde 768 px, además G, E, P, sets y juegos. Tu pareja, sobre `brote`. Desplegable «Cómo se ordena» con §9.4.
- **Cuadro:** en móvil, una ronda cada vez, con selector y lista; desde 1024 px, columnas unidas por líneas `borde` de 2 px. Ganador en negrita y con «Pasa». Cruce futuro: «Por decidir».
- **Mis partidos → Te toca a ti:** «Pon fecha a tu cruce» y «Contesta a la fecha propuesta». La ficha del partido lleva el nombre de la competición y la ronda.
- **Administración → Torneos y liga:** «Crear competición», cruces por decidir, «Publicar cruces», «Dar 7 días más», «Retirar pareja» y «Cancelar competición». Si juega el cruce: «Juegas este cruce. Tiene que decidir otro administrador.»
- **Errores:** «La inscripción se cerró el [día].», «Ya estás en otra pareja de esta competición.», «Esa persona ya está en otra pareja.», «Vuestro nivel tiene que estar entre 3,0 y 4,0.», «Este cruce ya tiene una fecha propuesta.», «Elige un día hasta el [límite].»; si quien no encaja es la otra persona, «Esa persona no puede jugar esta competición.», «Hacen falta al menos 4 parejas.»
- **Quién ve qué:** los socios aprobados ven parejas, cruces, resultados y tabla. El día y la hora de un partido pendiente solo los ven los cuatro y los administradores; el resto lee «Con fecha».
- Las rutas antiguas `/app/tournaments/*` llevan a `/app/competiciones`. Sus tablas antiguas no se tocan ni se reutilizan.

**Queda fuera:** torneos de un día, americanos, consolación, ida y vuelta, ascensos, suplentes, mixto con cupo, «busco pareja», cuotas, premios, competiciones creadas por socios, equipos y clasificación histórica.

**Se acepta si**

25. 13 parejas dan grupos de 5, 4 y 4; 7 dan uno; 6 en torneo dan cuadro de 8 y las dos de más nivel pasan la primera ronda.
26. En un grupo de 5 hay 5 rondas, 10 cruces y ningún rival repetido.
27. Un quinto socio no entra en el partido de un cruce, ni con el enlace.
28. Proponer un día en que otro del cruce ya juega se permite, pero ese jugador no puede aceptar y ve el motivo.
29. Un 6-4, 4-6, 3-3 se rechaza en torneo y vale 1 punto por pareja en liga.
30. Confirmar un resultado mueve el nivel y la tabla una sola vez; ganar sin jugar mueve la tabla y no el nivel.
31. Ningún cruce queda bloqueado: sin nadie que actúe, la competición llega a `terminada`.
32. Una pareja retirada con 1 de 5 partidos jugados desaparece del cálculo; con 3 de 5, sus rivales pendientes ganan 6-0, 6-0.

## 10. Privacidad
| Dato | Quién lo ve | Cuánto se guarda | Al borrar la cuenta |
|---|---|---|---|
| Dispositivo para avisos | Nadie; lo usa el servidor | Hasta apagarlo, salir o caducar | Se borra |
| Disponibilidad | Solo su dueño | Mientras esté encendida; 90 días después de apagarla | Se borra |
| Lista de espera | Su dueño; los jugadores, solo el número | Hasta que el partido empieza o se cancela | Se borra |
| Compañeros y silenciados | Solo su dueño | Hasta quitarlos | Se borran en los dos sentidos |
| Invitaciones | Quien invita y quien recibe | 30 días tras el partido | Se borran en los dos sentidos |
| Ausencias | Administradores, salvo las propias | 180 días tras el partido | Se borran las recibidas y las hechas |
| Pareja y resultados de competición | Socios aprobados | Mientras exista la competición | Queda «Socio dado de baja» |

- El contenido de un aviso viaja cifrado hasta el dispositivo. El servicio del fabricante (Apple, Google, Mozilla) sabe que se envía algo, no qué dice.
- Los registros del servidor no guardan la dirección del dispositivo, la disponibilidad ni las ausencias. El repositorio no contiene claves ni datos reales.

**Texto para `/privacidad`.** Se añade con cada entrega, no antes:
- **Qué guardamos** (1): «Si activas los avisos, guardamos un identificador de tu dispositivo para enviártelos.» (2, 3): «También guardamos los días y horas que marcas en “Avísame” y las listas de espera en las que estás.» (4–6): «Guardamos tus compañeros, las invitaciones y si alguien indica que una persona no se presentó a un partido.» (8): «Si participas en un torneo o en la liga, guardamos tu pareja y vuestros resultados.»
- **Quién lo ve:** «Tu disponibilidad y tus compañeros solo los ves tú. A quien guardas no se lo decimos.» «Las ausencias solo las ven los administradores. No cambian tu nivel ni suspenden tu cuenta de forma automática. Puedes pedir las tuyas, o que se corrijan, en el contacto de esta página.» «Los socios ven las parejas y los resultados de los torneos y la liga.»
- **Cuánto tiempo:** «La disponibilidad se borra 90 días después de apagarla; las invitaciones, 30 días después del partido; y las ausencias, a los 180 días.»
- **Dónde está:** «Los avisos en el móvil pasan, cifrados, por el servicio de Apple, Google o Mozilla, según tu dispositivo.»

**Se acepta si**

33. Borrar una cuenta elimina sus filas de los siete datos de la tabla, salvo los resultados, que quedan sin nombre.
34. Pasados 180 días no queda ninguna ausencia de ese partido.
35. Cada pantalla nueva funciona con teclado, a 320 px y con el texto al 200 %, sin fallos graves de accesibilidad.

## 11. Para el dueño
Nada de esto impide empezar a construir.

| Asunto | Por defecto | ¿Bloquea? |
|---|---|---|
| **Visto bueno del club** a organizar torneos y liga entre socios | Se llaman «de Pala», nunca «del club», hasta que lo aprueben | Abrir la primera competición |
| **Texto de privacidad** de §10 | El propuesto; conviene que lo revise alguien que sepa | Publicar cada entrega |
| **Ausencias:** ¿se avisa a la persona marcada? | No, como pediste; sí puede pedir sus datos | No |
| **Correo de respaldo** | Sigue apagado; se decide tras ver cuántos activan el móvil | No |
| **Claves de los avisos** en Railway | Las prepara el equipo; tú apruebas ponerlas al publicar | Publicar la entrega 1 |
