# Riesgos

Revisado el 31 de diciembre de 2026. Probabilidad e impacto son una valoración del equipo, no una medición.

| ID | Riesgo | Prob. | Impacto | Qué se hace hoy | Siguiente paso |
|---|---|:-:|:-:|---|---|
| R-01 | Perder la base de datos sin una copia aparte | Baja | Muy alto | Copia solo antes de migrar | Copia diaria y otra fuera de Railway |
| R-02 | Que el club no apruebe la app o el uso de su nombre | Media | Alto | Se dice que es una iniciativa de socios y no se usa su marca | Hablar con el club |
| R-03 | Un texto o un tratamiento de datos que no cumpla la ley | Media | Alto | Pocos datos, borrado y plazos | Revisión legal |
| R-04 | Que entre un menor sin control | Media | Alto | Se declara la mayoría de edad en el alta | Decidir la política de menores |
| R-05 | Que un fallo tarde en verse | Media | Medio | Registro que se mira a mano | Alertas de disponibilidad y errores |
| R-06 | Que un cambio rompa un recorrido entero | Media | Alto | Pruebas de reglas y revisión a mano | Pruebas de punta a punta |
| R-07 | Que el conocimiento dependa de una persona | Alta | Alto | Esta documentación | Una segunda persona con accesos |
| R-08 | Que suba el gasto del servidor | Media | Bajo | Sin consultas periódicas y muestra dormida | Límite de gasto en Railway |
| R-09 | Que haya poca gente y no salgan partidos | Media | Alto | «Avísame», invitaciones y enlaces | Empezar con un grupo del mismo nivel |
| R-10 | Que lo apuntado no coincida con la reserva real | Media | Medio | La app repite que no reserva | Integración, si el club la ofrece |
| R-11 | Que un cambio de Next.js rompa algo | Media | Medio | Versión fijada | Actualizar aparte y con pruebas |
| R-12 | Que se caiga Google, Railway o Resend | Baja | Medio | Las sesiones duran y los avisos quedan en la app | Aceptado |

**Los tres primeros que conviene cerrar:** R-01, R-07 y R-03.
