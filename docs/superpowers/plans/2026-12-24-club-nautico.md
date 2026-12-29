# Plan: Pala, la app de pádel de los socios

Diseño: `docs/superpowers/specs/2026-12-24-club-nautico-design.md` (escrito por el PO, en quien el dueño delegó el diseño).
Rama: `feat/club-nautico`.

## Arquitectura

- **Dominio puro** (`src/lib/domain`): fechas de Madrid, nivel, ELO, tanteo y partido. Cada orden recibe un partido y
  devuelve partido nuevo + avisos + cambios de nivel. Sin red ni reloj propio.
- **Plazos** (`advance`): cada partido guarda `nextAt`. Toda lectura y toda orden ponen al día lo vencido antes de
  seguir; la tarea programada llama a lo mismo. Así el estado es correcto aunque la tarea no corra.
- **Almacén** (`src/lib/store`): una interfaz y dos versiones, Supabase y memoria (pruebas y modo demo local).
- **Guardado atómico:** la función SQL `club_commit` guarda partido, plazas, niveles y avisos en una transacción, con
  número de versión. Índices únicos impiden dos partidos por persona y día, y dos partidos en la misma pista y hora.
- **Seguridad:** las tablas `club_*` no dan acceso a nadie salvo al servidor. Se cierra también la lectura directa de las
  tablas antiguas, sin borrar datos.

## Pasos

1. Dominio y sus pruebas
2. Base de datos: migración, función de guardado y pruebas del SQL
3. Almacén, sesión y servicios
4. Sistema visual, marca e iconos
5. Entrada, alta y nivel
6. Partidos, crear, ficha y resultado
7. Mis partidos, avisos, perfil y administración
8. Correo, tarea programada, privacidad y limpieza de lo antiguo
9. Pruebas de extremo a extremo, revisión del PO, de código y de seguridad
