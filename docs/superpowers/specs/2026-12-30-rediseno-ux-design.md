# Pádel Náutico — rediseño de la experiencia

Origen: auditoría de UX del 30-12-2026 sobre la app publicada. Amplía `2026-12-24-club-nautico-design.md`; en lo visual y en estas pantallas, manda este documento.

## Intención

Que un socio abra la app en el móvil y sepa en cinco segundos cuándo puede jugar, con quién, de qué nivel, cuántas plazas quedan y si hay pista.

**No cambia:** reglas de negocio, datos, permisos, avisos ni direcciones.

## Enfoques considerados

1. **Retocar estilos.** Barato, pero deja el orden de la portada y el formulario largo, que son el problema.
2. **Evolucionar pieza a pieza (elegido).** Mismas rutas y servicios; se rehacen portada, calendario, tarjeta, crear, disponibilidad, acceso y perfil sobre las fichas de estilo existentes.
3. **Adoptar una biblioteca de componentes.** Más peso y aspecto genérico.

## Dirección visual: «club de ribera»

- La **pista** es la firma. Es el único elemento con color pleno dentro del contenido; todo lo demás se aquieta.
- Cabecera en verde hondo, 56 px en móvil, con una sola línea de agua suave en lugar de los picos.
- Fondo casi blanco. Menos cajas: solo son tarjeta el partido, el resumen y las listas de opciones.
- **Oro = plaza libre o te toca.** Verde = acción o listo. Azul = información. Rojo = problema. Nunca sin texto.
- Jost para horas, niveles y títulos; Atkinson Hyperlegible para leer. Espacios de 4 y 8.

## Decisiones

| Tema | Decisión | Por qué |
|---|---|---|
| Calendario | Los ocho días caben a la vez, sin desplazar. Con letra grande, se desplaza y centra el elegido. | Mejor que «facilitar el desplazamiento»: no hace falta. |
| Hoy y elegido | «Hoy» se lee en verde; el elegido va relleno. Un cambio de mes se rotula encima. | Son dos cosas distintas y se veían igual. |
| Recuento | Número en una píldora; sin partidos, nada. El título del día lo dice en palabras. | Los puntos no se entendían. |
| Filtro | Va sobre la lista, pero solo si cambia algo, y dice cuántos hay en cada lado. | Debajo de la lista no se vería lo que filtra. |
| Torneos | Baja tras los partidos. Sube solo si hay algo que contestar. En escritorio entra en el menú. | La auditoría lo pide y no se pierde de vista. |
| Avisos en la portada | Una sola vez: en el estado vacío o en la columna de extras. | Ya molestó verlo repetido. |
| Crear desde cualquier sitio | Conserva el último día mirado en Partidos. | Era un error. |
| Botón final | «Publicar partido»; si es privado, «Crear partido privado», porque no se publica. | Distingue ir a crear de crear. |
| Duración | No se elige: el turno del club es de 1 h 30. | Es una regla. |
| Franja de las 18:00 | Sigue siendo Noche, con las horas siempre a la vista. | Cambiarla movería lo que ya guardaron los socios. |
| Derrotas | Se calculan de los partidos que cuentan. Se enseñan desde tres. | Con menos no dicen nada. |

## Estados de un día

| Estado | Mensaje | Acciones |
|---|---|---|
| Sin partidos | ¿Montamos un partido? | Crear para ese día · Avísame · Ver el próximo día con partidos |
| Hay, pero no encajan | Hay partidos, pero no encajan contigo | Crear · Ver todos |
| Todos completos | Este día está completo | Ver listas de espera · Crear |
| Ya juega | Aviso sobre la lista | Su partido sale el primero |

## Comprobación

320, 375, 390, 430, 768, 1024, 1440 y 1920 px; teclado; lector; contraste; letra al 200 %; movimiento reducido; alto contraste.
