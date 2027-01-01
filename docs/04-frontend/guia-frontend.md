# Guía de frontend

## Cómo está organizado

| Carpeta | Contenido |
|---|---|
| `src/app` | Pantallas, una por ruta, y sus piezas propias al lado |
| `src/app/actions` | Acciones de servidor: la única forma de cambiar datos desde la interfaz |
| `src/components/ui` | Piezas comunes: botones, hojas, campos y avisos |
| `src/components/{match,competition,profile,admin,push,login,shell,brand}` | Piezas por área |
| `src/lib/view` | Decide qué texto y qué lista se enseña. Sin React, con pruebas |
| `src/styles` | Fichas y estilos de las piezas |

Una pieza que usa una sola pantalla vive junto a esa pantalla. Si la usan dos, pasa a `src/components`.

## Servidor y cliente

- Las páginas son **componentes de servidor**: leen los datos y dibujan.
- `'use client'` solo donde hay interacción: formularios, hojas, calendario, mensajes y avisos.
- El navegador no llama a la base de datos. Solo conserva la sesión, algún dato para los avisos y las fotos, un día.

## Leer datos

```tsx
export default async function Page() {
  const { member } = await requireActive('/app/ejemplo'); // sesión y alta aprobada
  const deps = await freshDeps();                          // plazos al día
  const mine = await deps.store.listForMember(member.id);
  // dibujar
}
```

- **Cada página bajo `/app` llama a `requireActive`.** El layout no protege por sí solo.
- `freshDeps`, `getViewer` y `tasksOfMember` usan `cache` de React: en una petición se calculan una vez.
- Lo que no depende entre sí se pide en paralelo.

## Cambiar datos

```tsx
const { run, pending, error } = useAct();
<button disabled={pending} onClick={() => run(() => leaveMatch(id))}>Darme de baja</button>
<ErrorText>{error}</ErrorText>
```

`useAct` (`src/components/ui/useAct.ts`) evita envíos repetidos, enseña el error al lado, anuncia lo hecho y devuelve el
foco. Todas las acciones responden igual:

```ts
type Result = { ok: true; message?: string; href?: string }
            | { ok: false; error: string; fields?: Record<string, string> };
```

No hay actualización optimista: la pantalla cambia cuando el servidor confirma. Con plazas que se disputan varias personas,
adelantarse sería mentir.

## Dónde vive el estado

| Estado | Lugar |
|---|---|
| Datos | Servidor |
| Día, filtro, sección y origen | Dirección (`?dia=`, `?todos=`, `?seccion=`, `?de=`) |
| Formularios y hojas abiertas | `useState` |
| Último día mirado | Memoria de la navegación |
| Novedades ya leídas | `localStorage` del dispositivo |

No hay biblioteca de estado global y no hace falta.

## Estilos

- Tailwind 4 con las fichas de `tokens.css`. La paleta de serie está desactivada: solo existen los colores del proyecto.
- Las piezas repetidas tienen clase propia (`.boton`, `.campo`, `.opcion`, `.hoja`, `.tarjeta`).
- Para el aspecto y las reglas de uso, ver [Sistema de diseño](../02-diseno/sistema-de-diseno.md).

## App instalable

`public/sw.js` y `src/app/manifest.ts`.

| Petición | Qué hace |
|---|---|
| Abrir una página | Siempre a la red. Sin conexión, enseña `/offline` |
| `/_next/static/` | De la copia guardada; esos archivos no cambian. Caben 150 y se tiran los más antiguos |
| Todo lo demás | No interviene |

**El service worker nunca guarda páginas, respuestas ni fotos:** llevan datos de socios. Si cambia lo que se guarda, sube el número de
`CACHE`.

En iPhone, los avisos necesitan la app añadida a la pantalla de inicio. La pantalla de Perfil lo explica.

## Errores y carga

| Archivo | Cuándo |
|---|---|
| `src/app/app/loading.tsx` | Mientras se prepara una pantalla |
| `src/app/error.tsx`, `src/app/app/error.tsx` | Fallo inesperado, con «Reintentar» |
| `src/app/not-found.tsx` y sus variantes | No existe o no se puede ver |

## Añadir una pantalla

1. Lee la guía de Next.js 16 en `node_modules/next/dist/docs/`.
2. Crea `page.tsx` y llama a `requireActive`.
3. Pon en `src/lib/view` las decisiones sobre qué enseñar, con su prueba.
4. Define los estados vacío, de error y sin permiso.
5. Si es una sección nueva, añádela a `src/lib/view/nav.ts`.
6. Pasa la [lista de accesibilidad](../02-diseno/accesibilidad.md).
7. Actualiza [Rutas y pantallas](rutas-y-pantallas.md).
8. Si lo notan los socios, añade su entrada en `src/lib/view/news.ts`.
