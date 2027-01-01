# ADR-0012: La web se vigila desde GitHub

**Decidido:** 2027-01-01 · **Registrado:** 2027-01-01 · **Estado:** aceptada

## Contexto

Si la app se caía, la tarea de plazos se paraba o los correos dejaban de salir, nadie lo sabía hasta que lo decía un socio.
El aviso tiene que venir de fuera: una app caída no puede avisar de que está caída.

## Decisión

La app publica `/api/salud`, que mira la base de datos, la última pasada de la tarea y los correos atascados. Un trabajo de
GitHub Actions la consulta tres veces por hora y acaba en error si falla tres veces seguidas. GitHub avisa por correo.

## Alternativas

| Alternativa | Por qué no |
|---|---|
| Un servicio de vigilancia aparte | Otra cuenta y otro proveedor, para un solo aviso |
| Que avise la propia app | No puede hacerlo cuando está caída |
| Mirar el registro a mano | Es lo que había y se llegaba tarde |

## Consecuencias

- Una caída se conoce en unos 25 minutos como mucho, si GitHub lanza el trabajo a su hora.
- La ruta es pública, así que solo dice qué parte falla, nunca el detalle.
- GitHub apaga el trabajo tras 60 días sin cambios en el repositorio. Hay que volver a activarlo en Actions.
- No sustituye a mirar el registro: un fallo que afecta a una sola función no lo detecta.
