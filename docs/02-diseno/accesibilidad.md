# Accesibilidad

**Objetivo:** WCAG 2.2, nivel AA. Es el criterio con el que se diseña y se revisa. **No hay una auditoría externa ni un
certificado de conformidad.**

## Qué se hace

| Criterio | Cómo |
|---|---|
| Contraste | Fichas con contraste calculado: ver [Sistema de diseño](sistema-de-diseno.md) |
| No depender del color | Todo estado lleva texto |
| Teclado | Controles nativos y foco visible de 3 px |
| Foco | Tras una acción vuelve al botón o al contenido (`useReturnFocus`) |
| Diálogos | `<dialog>` nativo: retiene el foco y se cierra con Escape |
| Lector de pantalla | La pista se lee como lista de parejas; los mensajes son un `role="log"` |
| Tamaño del texto | Crece con el navegador y con los Ajustes de iOS |
| Zona táctil | Botones de 48 px o más; filtros y algún enlace, 44 px |
| Movimiento | Se respeta «reducir movimiento» |
| Alto contraste | `src/styles/contraste.css` cubre los colores forzados |
| Errores | Junto al control, con `aria-invalid` en los campos y `aria-describedby` en los grupos de opciones |
| Idioma | `lang="es"` |

## Lista para cada cambio

- [ ] Se hace entero con el teclado, y el foco se ve siempre.
- [ ] El foco no se pierde al guardar, cerrar una hoja o borrar algo.
- [ ] Cada control tiene un nombre que se entiende fuera de contexto.
- [ ] Se lee bien al 200 % y a 320 px, sin desplazar la página de lado.
- [ ] El estado se entiende sin ver el color.
- [ ] Con «reducir movimiento» no se mueve nada.

## Pendiente

- Comprobación automática de accesibilidad en la integración continua.
- Prueba con personas que usen lector de pantalla.
