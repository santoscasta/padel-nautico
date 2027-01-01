# Copias y recuperación

## Qué hay hoy

| | |
|---|---|
| **Cuándo** | Solo justo antes de aplicar una migración |
| **Dónde** | En la misma base de datos, en un esquema `respaldo_…` |
| **Cuánto dura** | 7 días. La borra la tarea de plazos |
| **Cuentas borradas** | Quien borra su cuenta desaparece también de las copias |
| **Quién la hace** | `scripts/backup.mjs`, desde `npm start` |

Producto decidió el 30 de diciembre de 2026 seguir así por ahora.

## Qué cubre y qué no

| Problema | ¿Se puede recuperar? |
|---|---|
| Una migración estropea datos | Sí, desde la copia |
| Alguien borra datos por error otro día | **No** |
| Se pierde la base de datos o la cuenta de Railway | **No** |

Es el riesgo más importante del proyecto. Ver [Riesgos](../09-gestion/riesgos.md).

## Recuperar tras una migración

Hazlo con dos personas y sin prisa. **No se ha ensayado.**

1. Para el servicio de la app, para que nadie escriba.
2. Haz una copia completa de la base tal como está, también si está mal:
   ```bash
   pg_dump "$DATABASE_URL" --format=custom --file=antes-de-recuperar.dump
   ```
3. Localiza el esquema `respaldo_…` más reciente y compara el número de filas con las tablas actuales.
4. Recupera **solo las tablas dañadas**, dentro de una transacción y respetando el orden de las claves. Comprueba antes que no
   devuelves los datos de alguien que ha borrado su cuenta.
5. Comprueba recuentos y abre la app en local contra una copia, no contra la real.
6. Vuelve a encender el servicio y haz la comprobación posterior.

Los esquemas de copia guardan datos, pero no índices ni restricciones: no sirven para sustituir las tablas sin más.

El archivo del paso 2 lleva datos de socios. Guárdalo cifrado, no lo subas a ningún sitio y bórralo al acabar.

## Lo que se recomienda

1. Copia diaria automática, conservada al menos 7 días.
2. Una copia semanal fuera de Railway, cifrada.
3. Ensayar la recuperación cada tres meses y anotar cuánto tarda.
4. Decidir con Producto cuántos datos se pueden perder (RPO) y cuánto puede estar parada la app (RTO). Hoy no están
   definidos.
5. Actualizar la página de Privacidad si cambia el tiempo que se guardan los datos.
