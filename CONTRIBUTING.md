# Cómo contribuir

## Antes de empezar

1. Lee la [documentación](docs/README.md) de la parte que vas a tocar.
2. Lee la guía de Next.js 16 en `node_modules/next/dist/docs/`: cambia cosas respecto a versiones anteriores.
3. Usa Node 26, la versión de `.nvmrc`.
4. Arranca la app con datos inventados:

```bash
npm install
```

```bash
PALA_DEMO=1 npm run dev
```

## Ramas y commits

- Sal siempre de `main` actualizada. Nadie trabaja directamente en ella.
- Ramas: `feat/…`, `fix/…`, `docs/…`, `refactor/…`, `chore/…`.
- Commits: `tipo: qué cambia`, en español y en presente. Por ejemplo, `fix: avisa cuando vence una plaza`.
- Tipos: `feat`, `fix`, `refactor`, `docs`, `test`, `chore`, `perf`, `ci`.

## Hacer un cambio

1. Escribe la prueba y comprueba que falla.
2. Haz el cambio más pequeño que la pasa.
3. Míralo en móvil y en ordenador.
4. Actualiza la documentación afectada y `CHANGELOG.md`. Si lo notan los socios, también las Novedades, en
   `src/lib/view/news.ts`.
5. Pasa las comprobaciones:

```bash
npm run lint && npm run typecheck && npm test && npm run build && npm run e2e
```

6. Abre una petición de cambio que diga qué cambia, por qué y cómo se ha probado.

> **Unir a `main` publica en producción.** Hace falta el visto bueno de Producto.

## Estilo

- Código en inglés; textos, comentarios y documentos en español.
- Funciones cortas y archivos de menos de 800 líneas.
- Datos inmutables: se devuelve una copia.
- Las reglas van en `src/lib/domain`, sin red ni reloj.
- Los comentarios explican el porqué.
- Sin `any` y sin `console.log`.

## Nunca

- Datos reales de socios, claves o correos en el código, las pruebas, las capturas o los documentos. El repositorio es
  público.
- Cambiar una migración ya publicada.
- Contar un fallo de seguridad en una incidencia pública: ver [Seguridad](docs/06-seguridad-y-privacidad/seguridad.md).
- Usar el escudo o el logotipo del club.

La lista completa está en la [definición de hecho](docs/07-calidad/definicion-de-hecho.md).
