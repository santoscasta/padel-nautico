# Pala

App web para que los socios de un club náutico organicen partidos de pádel acordes a su nivel. Es una iniciativa de
socios: no es una app oficial del club y **no reserva pistas**, que se siguen reservando en el Área de Socios.

- Diseño de producto: [docs/superpowers/specs/2026-12-24-club-nautico-design.md](docs/superpowers/specs/2026-12-24-club-nautico-design.md)
- Datos públicos del club y sus fuentes: [docs/club/datos-del-club.md](docs/club/datos-del-club.md)

## Verla en local con datos inventados

```bash
npm install
```

```bash
npm run build && npm run demo
```

Abre `http://localhost:3210` y entra como socia, como administrador o como persona nueva. No necesita base de datos.

## Comprobaciones

`npm run lint`, `npm run typecheck`, `npm test` (con cobertura mínima del 80 %) y `npm run build`.
`npm run icons` regenera los iconos y la imagen social.

## Cómo está hecha

Next.js 16 (App Router), React 19, Tailwind 4 y Supabase.

- `src/lib/domain`: reglas puras (nivel, tanteo, plazos, partido). Sin red ni reloj propio.
- `src/lib/service`: casos de uso. Ponen al día los plazos vencidos antes de leer o cambiar un partido.
- `src/lib/store`: almacén con dos versiones, Supabase y memoria (pruebas y demostración).
- `src/app`: pantallas y acciones de servidor. Cada una comprueba la sesión por su cuenta.
- `supabase/migrations`: `20261224000000_pala_club.sql` crea las tablas `club_*`. El navegador no accede a la base de datos.

## Publicarla

1. Haz copia de seguridad de la base de datos y aplica las migraciones pendientes.
2. Configura las variables de `.env.example` en Railway, con `ADMIN_EMAILS` y `PRIVACY_CONTACT`, y vuelve a desplegar.
3. En Supabase, activa Google y permite la dirección `/auth/callback`.

En Railway (`railway.json`) el propio servidor lanza cada hora los plazos y los recordatorios (`src/instrumentation.ts`).
Con una sola copia del servidor no hace falta nada más. Sin las claves de Supabase, la portada avisa de que aún no está abierta.

En Vercel, `vercel.json` lanza `/api/cron/plazos` una vez al día. La app cierra los plazos también al abrirse, así que funciona
igual; pero los recordatorios por correo salen con esa frecuencia. Para que salgan cada hora, llama a la misma dirección
con `Authorization: Bearer <CRON_SECRET>` desde `pg_cron` de Supabase o con un plan de Vercel que lo permita.
