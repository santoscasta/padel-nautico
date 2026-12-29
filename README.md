# Pádel Náutico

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

Abre `http://localhost:3210` y entra como socia, con cualquiera de los tres cargos (superadministrador, administrador o gestora) o como persona nueva. No necesita base de datos.

## Comprobaciones

`npm run lint`, `npm run typecheck`, `npm test` (con cobertura mínima del 80 %) y `npm run build`.
`npm run icons` regenera los iconos y la imagen social.

## Cómo está hecha

Next.js 16 (App Router), React 19, Tailwind 4 y Postgres.

- `src/lib/domain`: reglas puras (nivel, tanteo, plazos, partido). Sin red ni reloj propio.
- `src/lib/service`: casos de uso. Ponen al día los plazos vencidos antes de leer o cambiar un partido.
- `src/lib/store`: almacén con dos versiones, Postgres y memoria (pruebas y demostración).
- `src/app`: pantallas y acciones de servidor. Cada una comprueba la sesión por su cuenta.
- `src/lib/auth`: entrada con Google (OpenID Connect) y sesiones guardadas en la base de datos.
- `db/migrations`: tablas y funciones. `npm start` aplica las que falten antes de arrancar.

## Publicarla

Todo está en Railway: la app y su Postgres.

1. En el servicio de la app, pon las variables de `.env.example`. `DATABASE_URL` es `${{Postgres.DATABASE_URL}}`.
2. En Google Cloud, crea un cliente de OAuth de tipo «Aplicación web» con la dirección de vuelta `<dirección de la app>/auth/callback`
   y copia su ID y su secreto en `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET`.
3. `railway up`.

En Railway el propio servidor lanza cada hora los plazos y los recordatorios (`src/instrumentation.ts`).
Con una sola copia del servidor no hace falta nada más. Sin base de datos o sin Google, la portada avisa de que aún no está abierta.
