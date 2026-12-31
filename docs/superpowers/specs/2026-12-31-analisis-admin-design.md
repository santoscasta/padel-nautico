# Resumen del club (análisis en Administración)

Pedido el 31-12-2026 por Santos: «En administración pon una página de análisis de datos. Números de socios etc.».

Una pestaña de solo lectura dentro de `/app/admin` con los números del club: cuántos socios hay, de qué nivel y
cuánto se juega. Todo en agregado, sin señalar a nadie por su nombre. No sustituye a las listas de Socios ni de
Solicitudes: resume.

## 1. Nombre y permiso

- **Nombre de la pestaña:** `Resumen`. Encabezado de la sección: «Resumen del club». Es la primera pestaña, así que
  es lo que ve el administrador al entrar. Descarto «Análisis» (suena a vigilancia) y «Estadísticas» (más largo y frío).
- **Permiso: `socios`** (el que ya existe). Lo tienen admin y super; no lo tiene el gestor. Motivo: son el retrato de la
  masa social (estados, sexo, nivel), el mismo tipo de dato sensible que ya protege la pestaña Socios. El gestor solo
  gestiona altas y resultados, no necesita la foto global. **No se toca `roles.ts`**: se reutiliza `'socios'` tal cual.
- **Id de sección:** `resumen`. Se añade como primera entrada de `SECTIONS` en `src/app/app/admin/page.tsx`
  (`resumen: { name: 'Resumen', needs: 'socios' }`), sin contador en la pestaña (count 0, no es una bandeja de tareas).

## 2. Bloques y números (en orden)

Todo se calcula en el servidor al abrir la pestaña. Donde no diga otra cosa, «socios» = los de estado **aprobado**.

### KPIs destacados (4 cifras, arriba)

| Título (literal) | De dónde sale | Cómo se ve |
|---|---|---|
| **Socios activos** | `club_members` con `status = 'aprobado'` | número grande |
| **Pendientes de revisar** | `club_members` con `status = 'pendiente'` | número grande |
| **Partidos (30 días)** | `club_matches` con `day` en los últimos 30 días | número grande |
| **Pista reservada** | de esos partidos, % con `court_state = 'reservada'` | número grande con `%` |

«Pista reservada» recuerda, sin decirlo, que la pista se saca en el Área de Socios: mide cuántos partidos acabaron con
pista de verdad.

### Bloque «Socios»

Estado actual, no un periodo. Barato (ya se listan los socios).

- **Por estado** — barras con recuento: `Aprobados`, `Pendientes`, `Suspendidos`, `Rechazados`, `De baja`
  (`status`: aprobado / pendiente / suspendido / rechazado / borrado). Este es el único número que cuenta a todos.
- **Por sexo** — barras: `Mujeres`, `Hombres`, `Sin indicar` (`gender`: mujer / hombre / nd), sobre aprobados.
- **Con foto** — % de aprobados con `photo`.
- **Aceptan correos** — % de aprobados con `mail`.

### Bloque «Nivel»

Sobre socios aprobados que tienen `elo`.

- **Nivel medio** — media de `elo` traducida con `formatLevel` (ej. «3,4»). Cifra mediana destacada.
- **Reparto por nivel** — histograma de barras por banda de `LEVEL_BANDS` (`levelBand`), en este orden de abajo arriba:
  `Iniciación`, `Básico`, `Medio`, `Medio alto`, `Avanzado`, `Competición`. Cada barra con su recuento.
- **Con nivel medido** — % de aprobados con `rated ≥ 10` (lo contrario de `isProvisional`). Debajo, en letra menor:
  «El resto tiene nivel provisional del cuestionario.»

### Bloque «Actividad»

Partidos. Requiere una consulta nueva sobre `club_matches`, asumible.

- **Partidos jugados** — dos cifras lado a lado: `Últimos 30 días` y `Últimos 90 días` (recuento por `day`).
- **Por modalidad** — barras sobre los últimos 30 días: `Todos`, `Femenino`, `Masculino`, `Mixto` (`kind`).
- **Amistosos y competitivos** — dos barras sobre los últimos 30 días: `Amistosos` (`friendly = true`) y
  `Competitivos` (resto).
- **Cómo acabó la pista** — barras sobre los últimos 30 días: `Reservada`, `Sin reservar`, `No conseguida`
  (`court_state`: reservada / sin_reservar / no_conseguida).

## 3. Textos exactos

- Encabezado: «Resumen del club».
- KPIs: «Socios activos», «Pendientes de revisar», «Partidos (30 días)», «Pista reservada».
- Títulos de bloque: «Socios», «Nivel», «Actividad».
- Subtítulos: «Por estado», «Por sexo», «Con foto», «Aceptan correos», «Nivel medio», «Reparto por nivel»,
  «Con nivel medido», «Partidos jugados», «Por modalidad», «Amistosos y competitivos», «Cómo acabó la pista».
- Periodos: «Últimos 30 días», «Últimos 90 días».
- Vacío por bloque (cuando el recuento base es 0): «Aún no hay datos.»
- Caso extremo sin socios aprobados (club recién abierto): los bloques Socios y Nivel muestran «Aún no hay datos.» y los
  KPIs enseñan `0` (o `—` en «Pista reservada» si no hay partidos, nunca `NaN`).

## 4. Periodos y por qué

- **Socios y Nivel: foto del momento.** Son estados, no flujos; una media móvil los enturbiaría.
- **Actividad: últimos 30 días como referencia**, con 90 días al lado para ver si la cosa sube o baja. 30 días encaja con
  el pulso semanal de «jugar esta semana» y suaviza el ruido entre semanas. Se descarta el histórico total: infla cifras y
  esconde la tendencia reciente. El corte es por `day` (fecha del partido), no por `created_at`.

## 5. Fuera a propósito / fase 2

**Fuera (para no hinchar):**
- Rankings o listados de personas concretas. Nada que señale a un socio por su nombre.
- Desglose por edad: no hay campo de fecha de nacimiento fiable, no se inventa.
- Reparto por pista (`court_number` 1–4) y por franja horaria: dato de operación del club, no de producto.
- Filtros de fecha a medida, comparadores y exportar a CSV.

**Fase 2 (si Santos lo pide):**
- Evolución mes a mes (altas nuevas, partidos) en una línea o barras por mes.
- Horas punta de juego y modalidad que más tira, para orientar la agenda.
- Retención: cuántos socios aprobados han jugado al menos un partido en 30/90 días.

## 6. Boceto del layout

Estilo igual que Socios y Solicitudes: tarjetas `rounded-tarjeta` (18px) con `shadow-tarjeta` sobre fondo claro.
Cada número es etiqueta a la izquierda (`text-etiqueta`, color `tinta-suave`) y cifra a la derecha (`cifras`,
color `tinta`). Las barras: carril `brote` (#e1f0df), relleno `verde-club` (#4ca347), alto ~8px, esquinas redondas;
el relleno es proporción, no ancho animado por JS. Las cifras KPI en `text-dato`. Nada de color por adorno: el verde es
la única tinta de dato.

**Móvil (390px), una columna:**

```
Resumen del club
┌──────────────┬──────────────┐
│ Socios       │ Pendientes   │   ← KPIs en rejilla 2×2
│   248        │   6          │
├──────────────┼──────────────┤
│ Partidos 30d │ Pista reserv.│
│   73         │   64 %       │
└──────────────┴──────────────┘
┌───────────────────────────────┐
│ Socios                        │
│  Por estado  ▇▇▇▇▇▇▁ 248 ...  │
│  Por sexo    ...              │
│  Con foto            71 %     │
│  Aceptan correos     88 %     │
└───────────────────────────────┘
┌───────────────────────────────┐
│ Nivel   · Nivel medio  3,4    │
│  Reparto por nivel (6 barras) │
│  Con nivel medido    42 %     │
└───────────────────────────────┘
┌───────────────────────────────┐
│ Actividad                     │
│  30 días 73 · 90 días 201     │
│  Por modalidad (4 barras)     │
│  Amistosos / Competitivos     │
│  Cómo acabó la pista (3)      │
└───────────────────────────────┘
```

(Las cifras del boceto son de ejemplo, no datos reales.)

**Ordenador** (dentro del `max-w-3xl` de la sección, a la derecha de las pestañas):
- KPIs en una fila de 4 tarjetas.
- Debajo, rejilla de 2 columnas: «Socios» y «Nivel» lado a lado; «Actividad» a ancho completo debajo.
- El escritorio se diseña, no se estira: en una columna las barras se alargan, no se dejan huecos muertos.

## Nota

Lee datos reales de socios, pero solo en agregado y solo para quien ya tiene el permiso `socios`. No expone nada nuevo de
ninguna persona, no publica nada y no toca datos. No hay aquí nada de «Para el dueño».
</content>
</invoke>
