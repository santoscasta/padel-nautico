# Entornos y despliegue

## Entornos

| Entorno | Dirección | Datos | Para qué |
|---|---|---|---|
| Local | `http://localhost:3000` con `npm run dev`; `http://localhost:3210` con `npm run demo` | Inventados, en memoria | Desarrollar y revisar |
| Muestra | <https://palacns-muestra-production.up.railway.app> | Inventados, en memoria | Enseñar cambios |
| Producción | <https://padelnautico.es> | Reales | Socios |

La muestra se duerme si nadie la usa: la primera visita tarda un poco. No envía correos ni avisos.

## Arrancar en local

Hace falta Node 26, la versión de `.nvmrc`.

```bash
npm install
```

```bash
npm run build && npm run demo
```

Para desarrollar con recarga y datos inventados:

```bash
PALA_DEMO=1 npm run dev
```

Con una base Postgres propia, copia `.env.example` en `.env.local`, rellena los valores y aplica las migraciones con
`node scripts/migrate.mjs`, que lee `DATABASE_URL` del entorno. **No uses la base de producción.**

## Publicar en producción

**Unir a `main` publica.** Railway está conectado al repositorio.

```mermaid
flowchart LR
    a[Rama] --> b[Petición de cambio]
    b --> c[Pruebas en GitHub]
    c --> d[Revisión y visto bueno]
    d --> e[Unir a main]
    e --> f[Railway compila]
    f --> g[Copia y migraciones]
    g --> h[Arranca]
    h --> i[Comprobar]
```

1. Comprueba que la rama está al día con `main` y que las pruebas pasan. GitHub también compila y prueba los recorridos.
2. Si lo notan los socios, añade su entrada en Novedades (`src/lib/view/news.ts`), con la fecha del día en que se publica.
3. Si hay migración, léela otra vez. No tiene vuelta atrás automática.
4. Pide el visto bueno de Producto y une.
5. Espera a que Railway marque el despliegue como correcto.
6. Haz la comprobación posterior.

### Comprobación posterior

- [ ] `https://padelnautico.es` abre la portada.
- [ ] Se puede entrar con Google.
- [ ] La lista de partidos carga.
- [ ] El registro de Railway no enseña errores, y las migraciones constan como aplicadas.
- [ ] `https://padelnautico.es/api/salud` responde `"ok":true`.
- [ ] El cambio publicado se ve.

## Volver atrás

| Situación | Qué hacer |
|---|---|
| Falla la app y no hubo migración | En Railway, volver a desplegar la versión anterior. Después, revertir el cambio en `main` |
| Falla la app y hubo migración compatible | Lo mismo: la versión anterior funciona con el esquema nuevo |
| La migración dañó datos | Parar y seguir [Copias y recuperación](copias-y-recuperacion.md) |
| La migración no se aplica | El servidor no arranca. Corregir en una rama y volver a unir |

Revertir en `main` es necesario: si no, el siguiente cambio vuelve a publicar el fallo.

## Dominio

`padelnautico.es` apunta a Railway. Las direcciones antiguas redirigen con la lista `OLD_HOSTS` de `next.config.ts`. Si
cambia el dominio, hay que actualizar también `NEXT_PUBLIC_APP_URL` y la dirección de vuelta en Google.
