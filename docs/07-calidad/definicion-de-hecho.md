# Definición de hecho

## Listo para empezar

- [ ] Se sabe para quién es y qué problema resuelve.
- [ ] Hay criterios que se pueden comprobar.
- [ ] Las reglas y los textos están decididos.
- [ ] Se sabe quién lo ve y qué datos usa.

## Hecho

- [ ] Hace lo que piden los criterios, también en los casos vacío, de error y sin permiso.
- [ ] Hay pruebas de las reglas nuevas, y fallaban antes del cambio.
- [ ] Pasan `lint`, `typecheck`, `test`, `build` y `e2e`.
- [ ] Se ha visto en móvil y en ordenador.
- [ ] Pasa la [lista de accesibilidad](../02-diseno/accesibilidad.md).
- [ ] Pasa la [lista de seguridad](../06-seguridad-y-privacidad/seguridad.md).
- [ ] La migración, si la hay, es compatible con la versión anterior.
- [ ] La documentación y el [registro de cambios](../../CHANGELOG.md) están al día.
- [ ] Si lo notan los socios, está en la ventana de Novedades (`src/lib/view/news.ts`), con la fecha real.
- [ ] Otra persona, o una revisión aparte, ha leído el cambio.

## Publicado

- [ ] Se ha comprobado `https://padelnautico.es` después del despliegue.
- [ ] El registro no enseña errores nuevos y `/api/salud` responde `ok`.
- [ ] Producto lo sabe.
