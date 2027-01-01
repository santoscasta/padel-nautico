# Decisiones de arquitectura

Cada decisión importante tiene su ficha: qué se eligió, qué se descartó y qué cuesta. Las diez primeras se registraron el
2026-12-31 a partir de los diseños y del código; cada una indica cuándo se tomó.

| ADR | Decisión | Estado |
|---|---|---|
| [0001](0001-monolito-nextjs.md) | Una sola aplicación Next.js | Aceptada |
| [0002](0002-dominio-puro.md) | Reglas en funciones puras | Aceptada |
| [0003](0003-plazos-al-leer.md) | Los plazos se aplican al leer | Aceptada |
| [0004](0004-guardado-atomico.md) | Guardado atómico con versión | Aceptada |
| [0005](0005-todo-en-railway.md) | Servidor y Postgres en Railway | Aceptada |
| [0006](0006-sesiones-propias-con-google.md) | Entrada solo con Google y sesiones propias | Aceptada |
| [0007](0007-almacen-con-dos-versiones.md) | Un contrato de almacén y dos versiones | Aceptada |
| [0008](0008-avisos-en-cola.md) | Avisos guardados antes de enviarse | Aceptada |
| [0009](0009-competicion-como-agregado.md) | La competición se guarda entera | Aceptada |
| [0010](0010-pista-fuera-de-la-app.md) | La pista se apunta, no se reserva | Aceptada |
| [0011](0011-despliegue-al-unir.md) | Se publica al unir a `main` | Aceptada |
| [0012](0012-vigilancia-desde-github.md) | La web se vigila desde GitHub | Aceptada |

## Cuándo escribir una

- Se añade o se cambia un proveedor, una biblioteca principal o la forma de guardar datos.
- Se cambia una frontera entre capas.
- Alguien va a preguntar «¿por qué está hecho así?».

Copia la [plantilla](plantilla.md) con el número siguiente. Una decisión aceptada no se reescribe: se sustituye con otra.
