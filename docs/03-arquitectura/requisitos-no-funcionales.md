# Requisitos no funcionales

«Cumple» indica que hay código o pruebas que lo respaldan. «Objetivo» indica que **no se ha medido** de forma continua.

| ID | Requisito | Estado |
|---|---|---|
| RNF-01 | Todas las reglas se comprueban en el servidor | Cumple |
| RNF-02 | Un cambio se guarda entero o no se guarda | Cumple |
| RNF-03 | Dos personas a la vez no ocupan la misma plaza | Cumple |
| RNF-04 | El estado es correcto aunque la tarea de plazos no corra | Cumple |
| RNF-05 | Sin alta aprobada no se obtienen datos de socios, salvo las iniciales y el nivel en la vista previa de un enlace compartido | Cumple |
| RNF-06 | Las horas son siempre las de Madrid, también en los cambios de hora | Cumple |
| RNF-07 | Cobertura mínima en la lógica: 80 % de líneas y 75 % de ramas | Cumple, lo exige `npm test` |
| RNF-08 | Borrar la cuenta elimina los datos personales, también de las copias internas | Cumple |
| RNF-09 | Funciona de 320 a 1920 px | Revisado a mano en cada diseño |
| RNF-10 | WCAG 2.2 AA | Objetivo, sin auditoría externa |
| RNF-11 | LCP < 2,5 s, INP < 200 ms y CLS < 0,1 | Objetivo, sin medir |
| RNF-12 | Menos de 300 kB de JavaScript comprimido por pantalla | Objetivo, sin medir |
| RNF-13 | Disponibilidad | Sin compromiso definido. Se vigila tres veces por hora |
| RNF-14 | Copia diaria y recuperación probada | **No cumple.** Ver [Copias](../08-operacion/copias-y-recuperacion.md) |
| RNF-15 | Los recorridos críticos se prueban en un navegador en cada cambio | Cumple, lo exige la integración continua |
| RNF-16 | Lo que hace el equipo en Administración queda registrado | Cumple |
| RNF-17 | Un corte del proveedor de correo o de avisos no pierde envíos | Cumple, dentro de 24 h |

## Capacidad

La app se ha pensado para **un club**, con un solo servidor y hasta 10 conexiones a la base de datos. No se han hecho
pruebas de carga.

## Coste

- La muestra se duerme cuando nadie la usa.
- Los mensajes no consultan al servidor de forma periódica.
- La tarea de plazos corre cada 5 minutos dentro del propio servidor, sin otro servicio.
