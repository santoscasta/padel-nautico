# Base de datos

El esquema se describe en [Modelo de datos](../03-arquitectura/modelo-de-datos.md).

## Conexión

- `src/lib/store/db.ts` abre un grupo de hasta 10 conexiones con `DATABASE_URL`.
- Solo el servidor se conecta, por la red interna de Railway.
- Todas las consultas llevan parámetros. **Nunca se une texto de una persona a una consulta.**

## El contrato `Store`

`src/lib/store/types.ts` define lo que necesitan los servicios. Hay dos versiones:

| Versión | Uso |
|---|---|
| `PgStore` | Producción |
| `MemoryStore` | Pruebas y muestra |

Se reparten por áreas: `social`, `chat`, `competitions` y `farewells` tienen sus propios archivos.

## Migraciones

`npm start` ejecuta `scripts/migrate.mjs` antes de arrancar:

1. Toma un bloqueo, para que dos servidores no migren a la vez.
2. Busca los archivos de `db/migrations` que faltan en `club_migrations`.
3. Borra las copias internas caducadas.
4. Si hay algo pendiente y no es la primera vez, **copia las tablas** en un esquema `respaldo_…`.
5. Aplica cada archivo en su propia transacción.
6. Borra de las copias a quien haya borrado su cuenta mientras se hacían.

Si una migración falla, el servidor no arranca.

### Escribir una

1. Crea `db/migrations/NNN_nombre.sql` con el número siguiente.
2. **No cambies nunca una migración ya publicada.** Escribe otra.
3. Hazla compatible con la versión anterior de la app: durante el despliegue pueden convivir.
4. Si añades una columna a `club_matches`, revisa `club_commit`.
5. Si guardas un dato personal, revisa `club_forget`, `club_forget_copies` y `club_purge`, y la [privacidad](../06-seguridad-y-privacidad/privacidad.md).
6. Añade la prueba en `src/lib/store/__tests__`. PGlite aplica las migraciones de verdad.
7. Actualiza las dos versiones del almacén.

No hay migraciones para deshacer. Para volver atrás se escribe una nueva.

## Rendimiento

- Las búsquedas de vencidos usan índices parciales sobre `next_at`.
- La lista de espera y las invitaciones tienen índices GIN sobre `extra`.
- La búsqueda de socios usa una columna calculada sin tildes ni mayúsculas.
- Las listas que más crecen (partidos, avisos, socios y solicitudes) llevan límite.
