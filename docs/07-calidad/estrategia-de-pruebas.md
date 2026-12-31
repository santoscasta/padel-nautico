# Estrategia de pruebas

## Qué se prueba y cómo

| Nivel | Qué cubre | Herramienta | Dónde |
|---|---|---|---|
| Reglas | Nivel, tanteo, plazos, turnos, competiciones | Vitest | `src/lib/domain/**/__tests__` |
| Casos de uso | Servicios completos sobre memoria | Vitest | `src/lib/service/__tests__` |
| Base de datos | Migraciones y SQL de verdad | PGlite | `src/lib/store/__tests__` |
| Lo que se enseña | Textos, listas y orden | Vitest | `src/lib/view/__tests__` |
| Piezas | Marcado y accesibilidad básica | Vitest | `src/components/**/__tests__`, `src/app/**/__tests__` |
| Recorridos | De punta a punta en el navegador | **A mano**, en la muestra | [Plan de pruebas](plan-de-pruebas.md) |

La mayor parte del esfuerzo está en las reglas: es donde un error mueve un nivel o deja a alguien sin plaza.

## Estado a 31 de diciembre de 2026

| Medida | Valor | Mínimo exigido |
|---|---|---|
| Pruebas | 667 en 87 archivos, todas pasan | — |
| Sentencias | 95,3 % | 80 % |
| Líneas | 97,2 % | 80 % |
| Funciones | 93,8 % | 80 % |
| Ramas | 87,8 % | 75 % |

La cobertura se mide **solo en la lógica** (`domain`, `service`, `store`, `view`, `auth` y utilidades). No incluye pantallas
ni acciones de servidor. La lista exacta está en `vitest.config.mts`.

## Órdenes

```bash
npm test
```

```bash
npm run test:watch
```

```bash
npm run lint
```

```bash
npm run typecheck
```

```bash
npm run build
```

## Integración continua

`.github/workflows/ci.yml` pasa lint, tipos y pruebas en cada petición de cambio hacia `main`, en `main` y en las ramas
`feat/**`. **No compila la app ni prueba recorridos**: eso se hace en local antes de unir.

## Cómo escribir una prueba

- Primero la prueba, y se comprueba que falla.
- El nombre dice qué pasa, en español: «quien se va pierde la pista a su nombre».
- La hora se pasa como dato. No se espera ni se usa el reloj.
- Un fallo encontrado se reproduce con una prueba antes de arreglarlo.
- Los datos son inventados. Los correos, `@example.com`.

## Qué falta

1. Recorridos automáticos de punta a punta para entrar, unirse, darse de baja y apuntar un resultado.
2. `npm run build` en la integración continua.
3. Comprobación automática de accesibilidad.
4. Comparación automática de capturas.
