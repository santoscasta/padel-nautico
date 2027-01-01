# Seguridad

> El repositorio es público. Aquí se describe cómo se protege la app. **Un fallo encontrado no se escribe aquí ni en una
> incidencia pública:** se avisa en privado al contacto de la página de Privacidad.

## Qué se protege

| Activo | Riesgo principal |
|---|---|
| Identidad, correo y número de socio | Que los vea quien no debe |
| Dónde y cuándo juega una persona | Que se conozca fuera del grupo |
| Sesiones | Que alguien entre como otra persona |
| Nivel y resultados | Que se manipulen |
| Mensajes, ausencias y listas privadas | Que se vean fuera de su círculo |

## Quién entra

- La identidad la comprueba Google. Un correo sin verificar no se guarda ni sirve para reconocer a nadie, tampoco a un
  superadministrador.
- Entrar **no da acceso**: alguien del equipo aprueba cada alta.
- La sesión es un identificador aleatorio de 32 bytes, válido 90 días, en una cookie `HttpOnly`, `SameSite=Lax` y
  `Secure`. En la base solo está su huella SHA-256.
- Al usar la app, la sesión vuelve a 90 días cuando le quedan menos de 60. Sin usarla, caduca entre los 60 y los 90 días.
- Cerrar sesión la borra también en el servidor.
- Los superadministradores salen de una variable de entorno, no de la base de datos.

## Qué puede hacer cada uno

- **Cada página y cada acción comprueba el permiso por su cuenta.** Ocultar un botón no protege nada.
- Los cargos y sus permisos están en `src/lib/domain/roles.ts`. Ver [Roles y permisos](../01-producto/roles-y-permisos.md).
- Lo que no existe y lo que no se puede ver responden igual.
- Nadie se ajusta el nivel a sí mismo ni decide un resultado que le afecta.
- Lo que se hace desde Administración queda en un historial que solo ve el superadministrador.

## Controles

| Amenaza | Control | Dónde |
|---|---|---|
| Inyección de SQL | Consultas con parámetros | `src/lib/store` |
| Código inyectado en la página | React escapa el texto y la política de contenido solo admite scripts de la propia app o con un valor por petición | `src/proxy.ts` |
| Peticiones desde otra web | Comprobación de origen de Next.js en las acciones y cookie `SameSite` | Next.js, `src/lib/auth/cookies.ts` |
| Que la app se incruste en otra | `X-Frame-Options: DENY` | `next.config.ts` |
| Redirección a otra web | Solo rutas internas | `src/lib/safe-path.ts` |
| Entrada manipulada | Validación con Zod en las acciones | `src/app/actions` |
| Fotos con contenido oculto | Se vuelven a crear como WebP de 256 px, sin metadatos | `src/app/actions/members.ts` |
| Que el servidor llame a direcciones internas | Lista cerrada de servicios de avisos | `src/lib/domain/device.ts` |
| Abuso | 30 cambios por minuto y persona, y límites de invitaciones | `src/lib/security/rate-limit.ts`, `src/lib/service/seats.ts` |
| Cambios simultáneos | Versión, transacción e índices únicos | `club_commit` |
| Llamadas ajenas a la tarea de plazos | Secreto comparado en tiempo constante | `src/app/api/cron/plazos/route.ts` |
| Datos guardados en el móvil | El service worker no guarda páginas ni respuestas | `public/sw.js` |
| Que la ruta pública de estado cuente de más | Solo dice si funciona y qué parte falla | `src/app/api/salud/route.ts` |
| Que un enlace compartido cuente de más | La vista previa no lleva nombres ni fotos, no existe para privados sin su código ni para partidos empezados, y tiene límite de uso | `src/lib/service/shared.ts`, `src/lib/view/preview.ts` |
| Respuestas de baja falsas o repetidas | Enlace aleatorio de un solo uso, que caduca, y límite de uso | `src/app/actions/farewell.ts` |
| Aparecer en buscadores | `X-Robots-Tag: noindex` | `next.config.ts` |

## Secretos

- Viven en las variables de Railway. **Nunca en el código, en los documentos ni en una incidencia.**
- `.env*` está fuera de git, salvo `.env.example`, que no lleva valores.
- Las claves de los avisos web las crea la app y las guarda en su base.
- Si uno se expone: se cambia en su proveedor, se actualiza en Railway y se revisa el registro.

| Secreto | Cómo se cambia | Efecto |
|---|---|---|
| `GOOGLE_CLIENT_SECRET` | Google Cloud | Ninguno sobre las sesiones abiertas |
| `RESEND_API_KEY` | Resend. Pon la nueva en Railway **antes** de anular la antigua | Un correo rechazado por clave no válida no se reintenta |
| `CRON_SECRET` | Cualquier valor largo y aleatorio | Ninguno |
| `DATABASE_URL` | Railway | La app se reinicia |

## Lista para cada cambio

- [ ] ¿La acción usa `asMember` o `asStaff` con el permiso correcto?
- [ ] ¿La página llama a `requireActive`?
- [ ] ¿La entrada se valida y tiene un tamaño máximo?
- [ ] ¿Se envía al navegador solo lo que la persona puede ver?
- [ ] ¿El registro queda libre de datos personales?
- [ ] ¿Un dato nuevo se borra con la cuenta, también de las copias?
- [ ] ¿Una acción de administración queda en el historial?
- [ ] ¿`npm audit --omit=dev` sale limpio?

## Pendientes

Los pendientes de seguridad los lleva Producto fuera del repositorio, porque es público.
