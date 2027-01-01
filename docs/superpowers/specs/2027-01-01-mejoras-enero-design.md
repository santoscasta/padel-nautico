# Mejoras de enero

Trece mejoras pedidas el 1 de enero de 2027. Rama `feat/mejoras-enero`. Los números son los de la lista que eligió el dueño.

## Proteger la app
- **2. Alertas.** `/api/salud` responde 200 si la base contesta, la tarea de plazos ha terminado en los últimos 20 minutos y no hay correos atascados más de una hora; si no, 503. No da más detalle que qué parte falla. Un trabajo programado de GitHub la consulta cada 20 minutos y, si falla tres veces seguidas, acaba en error: GitHub manda un correo. No hace falta ninguna cuenta nueva.
- **3. GitHub.** Node 26, la misma versión que usa producción, en las comprobaciones y fijada en `engines`; se compila la app antes de dar el visto bueno.
- **4. Recorridos.** Playwright contra la muestra: alta, unirse, pista y resultado. Corren en GitHub en cada PR.

## Primer partido
- **6. Calendario.** Quien juega descarga un `.ics` desde la ficha. Solo el jugador puede pedirlo.
- **7. Compartir.** Si el dispositivo tiene menú de compartir, se usa; si no, WhatsApp como hasta ahora.
- **8. Invitar.** Además de los compañeros guardados, salen las últimas 30 personas con las que se ha jugado.
- **9. Sesión.** Caduca a los 90 días sin usar la app. Se alarga al usarla, como mucho una vez al mes en la base; la cookie, al abrir una página.

## Llenar partidos
- **10. Partidos sin cuatro.** En el Resumen: cancelados de los últimos 30 días con menos de cuatro jugadores, sin contar cruces, sobre el total.
- **11. Quiero jugar.** Se marcan días concretos de la próxima semana por franjas. Candidatos: quien ha marcado lo mismo y quien tiene esa franja en «Avísame», con nivel parecido y libre ese día. Con tres candidatos o más, quien lo marcó elige la hora y se crea un partido abierto con plaza guardada para tres, por turnos, con las reglas de la lista de espera. Nadie entra sin aceptar. Si aún no hay cuatro, la tarea de plazos avisa una vez cuando los haya. Solo se dice cuántos son, nunca quiénes: «Avísame» es privado. Un solo partido propuesto por persona y día.
- **13. En pareja.** Al unirse se puede elegir a un compañero: entra quien se apunta y al otro se le guarda la plaza con un turno. Si no contesta o dice que no, la plaza sigue su curso normal.

## Motivos para volver
- **14. Por qué cambia el nivel.** En la ficha del partido cerrado, una o dos frases para quien mira: si el rival era superior o inferior y si su nivel era provisional.
- **15. Estadísticas.** En el perfil: victorias, racha actual, mejor racha, mejor nivel y partidos del mes.
- **16. Qué avisos recibes.** Invitaciones, mensajes y recordatorios se pueden apagar en el móvil y el correo. En la campana salen siempre. Los cambios de un partido propio y lo que hay que contestar no se apagan.

## Datos
Migración 013: `club_members.quiet`, tabla `club_wishes` (se borra al pasar el día y con la cuenta) y `club_notify`, `club_forget` y `club_purge` al día.

## Añadido el 1 de enero, a petición del dueño

- **Sugerencias:** la ventana de Novedades empieza con el correo de contacto (`PRIVACY_CONTACT`, si es un correo).
- **Cambiar las condiciones** de un partido creado: nivel, quién juega y si cuenta para el nivel. Solo quien organiza, antes de empezar y fuera de torneos.
  - Quien tiene plaza la conserva aunque ya no encaje. Lo nuevo vale para quien entre después, y se avisa a los demás.
  - Para pasar a mixto, cada uno puede cambiar de lado dentro de su pareja; si una pareja no es de mujer y hombre, no se permite.
  - Quien espera y ya no puede entrar por el tipo de partido sale de la lista con aviso. Con una plaza guardada no se cambia el tipo.
- **Entrar con el enlace aunque no se cumpla:** en un partido abierto, el enlace que comparte cualquiera que juega salta el nivel y lo femenino o masculino, también para la lista de espera.
  - En un mixto salta solo el nivel: cada pareja sigue siendo de una mujer y un hombre.
  - Quien no juega comparte la dirección de la ficha, sin el pase. Un turno por día, tener nivel y que haya plaza se siguen exigiendo.

## Tras la revisión

- La plaza de la pareja es la de al lado y nadie más puede ocuparla. Si quien la guarda se da de baja, se libera.
- Un silencio no se nota al unirse en pareja. Solo se silencia a quien te ha invitado.
- «Quiero jugar» permite una propuesta por persona y día, aunque se cancele.

### Cambiar las posiciones en la pista

- Cualquiera que juega recoloca a los cuatro, también con el partido completo o ya jugado, hasta que alguien apunta el resultado.
- Se pulsa a una persona y después su nuevo sitio. No cambia quién juega. En los cruces de torneo o liga no se puede.
- En un mixto, cada pareja sigue siendo de una mujer y un hombre, en el lado que quieran: revés o derecha. Si uno se va, el otro vuelve a la plaza de su género. La plaza guardada a una pareja tiene que seguir libre a su lado.
- Si cambian las parejas, los demás reciben un aviso en la campana y en el móvil, sin correo. Cambiar solo de lado no avisa.
- **Para el nivel cuentan las parejas con las que se apunta el resultado**, no las del principio.
- Se guardan las parejas anteriores (`formerPairs`), también las de antes de completarse: quien ha sido compañero de quien apunta el resultado no puede confirmarlo; le toca al otro rival. Si no queda nadie que pueda, se cierra solo a las 48 horas salvo que alguien no esté de acuerdo.
- Si otra persona las cambia con la hoja abierta, no se pisa su cambio.

### Vista previa al compartir un partido

- El enlace enseña la pista del partido: día, hora, condiciones, pista, plazas libres y guardadas, y las iniciales y el nivel de cada jugador. **Sin nombres ni fotos**: la ve cualquiera que reciba el enlace.
- Si ya ha empezado, se canceló o es de un torneo o liga, sale la imagen de siempre.
- Quien no juega comparte `/p/<identificador>`, que solo funciona en los abiertos y no da el pase.
- WhatsApp guarda la imagen al enviar el mensaje: no cambia si después se apunta alguien.
