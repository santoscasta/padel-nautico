# Traspaso

Para que otra persona o equipo se haga cargo sin depender de quien lo hizo.

## Primer día

1. Lee [Visión y alcance](../01-producto/vision-y-alcance.md) y [Arquitectura](../03-arquitectura/vision-general.md).
2. Arranca la app en local: [Entornos](../08-operacion/entornos-y-despliegue.md).
3. Recórrela con los ocho perfiles de la demostración.
4. Pasa `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` y `npm run e2e`.

## Primera semana

1. Sigue una acción de principio a fin: `joinMatch`, de `src/app/actions/matches.ts` a `club_commit`.
2. Lee `src/lib/domain/match.ts`, `advance.ts` y `src/lib/service/matches.ts`. Es el centro de la app.
3. Lee las [decisiones](../03-arquitectura/adr/README.md).
4. Haz un cambio pequeño con su prueba y llévalo hasta la revisión.

## Accesos

Se entregan a mano, a nombre de cada persona. **Nunca se comparte una contraseña ni se escribe aquí.**

| Servicio | Para qué | Permiso mínimo |
|---|---|---|
| GitHub | Código y avisos de la vigilancia | Escritura, sin administración |
| Railway | Servidor, base y variables | Miembro del proyecto |
| Google Cloud | Entrada con Google | Edición de credenciales |
| Resend | Correos | Miembro |
| Registrador del dominio | `padelnautico.es` y su correo | Gestión de DNS |
| La propia app | Administración | Superadministrador, en `ADMIN_EMAILS` |

## Lista de traspaso

- [ ] Accesos dados y probados por la persona nueva.
- [ ] Secretos cambiados tras retirar a quien se va.
- [ ] Una publicación hecha por la persona nueva, acompañada.
- [ ] Decisiones abiertas repasadas: [Hoja de ruta](../01-producto/hoja-de-ruta.md).
- [ ] [Riesgos](riesgos.md) repasados.
- [ ] Contacto y responsable de la página de Privacidad actualizados.
- [ ] Accesos antiguos retirados.

## Lo que no es evidente

- **Unir a `main` publica en producción**, también si solo cambia un documento.
- La vigilancia se apaga sola tras 60 días sin cambios en el repositorio. Su correo llega solo a quien la creó: en un traspaso,
  la persona nueva tiene que apagarla y encenderla.
- Leer un partido puede escribir: antes de enseñarlo se aplican sus plazos.
- La lógica supone **un solo servidor**.
- `club_forget` no tiene vuelta atrás.
- Los nombres internos con «pala» son de la marca anterior. La cookie `pala_sesion` no se puede renombrar sin cerrar la
  sesión de todos.
- `src/proxy.ts` es lo que en versiones anteriores de Next.js se llamaba `middleware.ts`.
- `next dev` reescribe `AGENTS.md`. No subas ese cambio sin querer.
- Los diseños de `docs/superpowers` son históricos: si no coinciden con el código, manda el código.
