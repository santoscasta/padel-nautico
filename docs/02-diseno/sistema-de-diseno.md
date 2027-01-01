# Sistema de diseño

Fuente única: `src/styles/tokens.css`. Los estilos de las piezas están en los demás archivos de `src/styles` y sus
componentes, en `src/components`. Si esta página y el código no coinciden, manda el código.

## Color

Solo hay tema claro: la app se usa al aire libre. El contraste está calculado con la fórmula de WCAG 2; el texto normal
necesita 4,5 y los gráficos, 3.

| Ficha | Valor | Uso | Contraste |
|---|---|---|---|
| `cesped` | `#1F6B2E` | Pista, acción principal y enlaces | 6,56 con blanco encima; 6,03 sobre niebla |
| `cesped-hondo` | `#144A27` | Cabecera, botón pulsado | 10,30 con blanco encima |
| `verde-club` | `#4CA347` | Solo gráficos. **Nunca texto** | 3,16 sobre blanco; 2,67 sobre brote |
| `brote` | `#E1F0DF` | Opción elegida, terminado | 8,70 con cesped-hondo encima |
| `oro` | `#F2C73C` | Falta gente, te toca | 8,71 con tinta encima |
| `oro-suave` | `#FFF3C9` | Fondo de aviso | 12,66 con tinta encima |
| `cielo` | `#78A8DC` | Agua, decorativo | No informa |
| `cielo-suave` | `#DCEAF8` | Información, mensajes propios | 11,49 con tinta encima |
| `rio` | `#1B5A85` | Foco de teclado | 7,37 sobre blanco |
| `casco` | `#B3261E` | Error y destruir | 6,54 sobre blanco |
| `casco-suave` | `#FCE8E6` | Fondo de error | 5,55 con casco encima |
| `tinta` | `#0F2F3D` | Texto principal | 14,05 sobre blanco |
| `tinta-suave` | `#45606B` | Texto secundario | 6,69 sobre blanco |
| `borde` | `#6B8591` | Borde de controles | 3,90 sobre blanco |
| `linea` | `#D5DFDC` | Separadores | No informa |
| `niebla` | `#F3F6F3` | Fondo de página | — |

Las barras del resumen usan `verde-club` sobre `brote`, por debajo de 3. Por eso cada barra lleva siempre su cifra al lado.

**Significado:** oro es lo que falta o te toca; verde, la acción o lo listo; azul, información; rojo, un problema.

## Tipografía

| Familia | Uso |
|---|---|
| **Jost** 600 | Títulos, horas, niveles y tanteos |
| **Atkinson Hyperlegible Next** | Todo lo demás. Está pensada para leerse con poca vista |

Se sirven desde la propia app con `next/font`.

| Ficha | Tamaño base | Uso |
|---|---|---|
| `etiqueta` | 14 px | Mínimo, salvo la marca de cada día (12 px) |
| `menor` | 15 px | Texto secundario |
| `base` | 17 px | Texto y botones |
| `seccion` | 20 px | Título de sección |
| `hora` | 26 px | Hora de un partido |
| `pagina` | 28 px | Título de página |
| `dato` | 32 px | Cifras del resumen |
| `entrada` | 36 px, 52 en ancho | Portada |
| `nivel` | 64 px | Nivel en el perfil |

Los tamaños dependen de `--unidad`, que crece con la letra elegida en el navegador y, en iOS, con la de Ajustes.

## Forma, espacio y movimiento

| Ficha | Valor |
|---|---|
| Espacio | Múltiplos de 4 px. Con letra grande crece hasta 6 px |
| Radio | Pista 6, campo 12, tarjeta 18, hoja 24 px |
| Sombra | `shadow-tarjeta` y `shadow-hoja`. Ninguna más |
| Curva | `cubic-bezier(0.16, 1, 0.3, 1)` |
| Duración | 150 ms al pulsar, 240 ms en hojas |
| Altura de control | Botón 52 px, breve 48; opción 56 |

Las animaciones usan `transform` y `opacity`; las transiciones, también el color de fondo. Con «reducir movimiento» no se anima.

## Piezas

| Pieza | Componente | Para qué |
|---|---|---|
| Pista con plazas | `match/Pista` | Ver quién juega y elegir plaza |
| Tarjeta de partido | `match/MatchCard` | Un partido en la lista |
| Etiqueta de estado | `match/Tag` | «Falta 1», «Completo» |
| Calendario | `match/DayNav` | Los ocho días |
| Tareas | `match/Tasks` | «Te toca a ti» |
| Escala de nivel | `profile/LevelScale` | Nivel de 1 a 7 |
| Evolución | `profile/LevelTrend` | Últimos cambios de nivel |
| Hoja | `ui/Sheet` | Diálogo nativo, desde abajo en el móvil |
| Confirmación | `ui/Confirm` | Dice qué va a pasar y siempre tiene salida |
| Elección | `ui/Choice`, `ui/Checks` | Una opción o varias |
| Campo | `ui/TextField` | Texto con ayuda y error |
| Aviso | `ui/Notice` | Error, información y estado vacío |
| Mensaje breve | `ui/Toast` | Confirma lo hecho. Nunca es la única señal |

### Botones

| Clase | Uso |
|---|---|
| `boton-principal` | La acción de la pantalla. Una sola |
| `boton-secundario` | Alternativas |
| `boton-oro` | «Crear partido» en la cabecera de escritorio |
| `boton-baja` | Empezar algo que se pierde |
| `boton-destruir` | Confirmarlo, solo dentro de una hoja |

### Etiquetas de estado

Las decide `tagFor` (`src/lib/view/match-view.ts`), que se apoya en `statusTag` (`src/lib/domain/match.ts`). La pista va
aparte, en su propia línea: «Pista pendiente», «Pista 2 reservada» o «No hay pista».

| Situación | Texto | Tono |
|---|---|---|
| Faltan jugadores | Falta 1, Faltan 2 | Oro |
| Cuatro jugadores | Completo | Césped con pista; cielo sin ella |
| Plaza guardada mientras alguien contesta | Esperando respuesta | Cielo |
| Cruce con respuestas pendientes | Falta 1 respuesta | Oro |
| Jugado, sin resultado | Falta el resultado. En un amistoso, Jugado | Cielo. En un amistoso, niebla |
| Esperando respuesta | Por confirmar, En revisión | Cielo |
| Cerrado | Terminado | Brote |
| Sin efecto | Cancelado, Sin resultado | Niebla |

## Escritorio

| Entrada | Partidos |
|---|---|
| ![Entrada en el ordenador](pantallas/escritorio-entrada.webp) | ![Partidos en el ordenador](pantallas/escritorio-partidos.webp) |

| Resumen del club | Solicitudes |
|---|---|
| ![Resumen en Administración](pantallas/escritorio-administracion-resumen.webp) | ![Solicitudes en Administración](pantallas/escritorio-administracion-solicitudes.webp) |

## Marca

- Nombre: **Pádel Náutico**. Subtítulo: «Pádel entre socios».
- El icono es una pala metida en el agua como un remo.
- Los iconos, la imagen social y las de los correos se generan con `npm run icons`.
- **No se usan el escudo ni el logotipo del club.** Son suyos y haría falta su permiso.
- Las propuestas de logo están en [docs/marca](../marca/logos-2026-12-29).

## Añadir o cambiar una pieza

1. Busca antes si ya existe en `src/components/ui`.
2. Usa las fichas. No escribas colores ni tamaños sueltos.
3. Prueba a 320, 390, 768, 1024 y 1440 px, con teclado y con la letra al 200 %.
4. Actualiza esta página si cambia una ficha o una pieza común.
