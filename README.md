# lib-editor-pizzas

Editor de pizzas compartido por las cuatro aplicaciones BoRR (clientes, admin, pizzeros, repartidores): núcleo TypeScript puro de la [receta v3](https://github.com/BoRR-Pizzeria/.github/blob/main/docs/editor-pizzas/receta-v3.md) + renderer Canvas 2D + componentes React. Creado por [ADR-0006](https://github.com/BoRR-Pizzeria/.github/blob/main/docs/adr/0006-libreria-editor-de-pizzas.md); la arquitectura vive en [arquitectura-libreria.md](https://github.com/BoRR-Pizzeria/.github/blob/main/docs/editor-pizzas/arquitectura-libreria.md).

**Estado: implementación completa, sin release** — núcleo, renderer Canvas 2D y capa `/react` (todos los componentes de las cuatro apps). Falta publicar el repo en GitHub y taggear `v0.1.0`; la migración de los consumidores sigue el [plan por fases](https://github.com/BoRR-Pizzeria/.github/blob/main/docs/editor-pizzas/arquitectura-libreria.md#plan-de-migración).

## Contexto

Parte del sistema [BoRR Pizzería](https://github.com/BoRR-Pizzeria). Regla de oro: **el núcleo no sabe de React ni del DOM; los componentes no saben de red ni de Supabase.** La librería no hace fetch ni persiste: catálogo, configuración y callbacks entran por props ([ADR-0003](https://github.com/BoRR-Pizzeria/.github/blob/main/docs/adr/0003-un-bff-por-aplicacion.md) intacto).

## Entradas del paquete

| Entrada | Qué exporta | Corre en |
|---|---|---|
| `@borr-pizzeria/editor-pizzas/nucleo` | Esquemas Zod de la receta v3, validación, `consumo()`, `precio()`, layout determinístico, presupuesto de brocha, `compilarPlan()`, reducer de edición | Browser, Workers, Node |
| `@borr-pizzeria/editor-pizzas/react` | `EditorPizza` (clientes), `VistaPizza` (clientes/repartidores), `VistaCapas` + `usePedal` (pizzeros), `DisenadorIngrediente` (admin), `LienzoPizza` (base) | Browser; SSR-safe (islas Astro) |
| `@borr-pizzeria/editor-pizzas/render/canvas2d` | `dibujarPlan(ctx, plan, viewport, opciones)` — función pura de dibujo ([decisión Canvas 2D](https://github.com/BoRR-Pizzeria/.github/blob/main/docs/editor-pizzas/arquitectura-libreria.md#renderer-web-canvas-2d-decidido-2026-07-18)) | Browser |

Los BFF importan **solo `/nucleo`** para recalcular consumo y precio server-side. `react` es peer dependency opcional: solo la exige `/react`.

## Uso

```tsx
import { EditorPizza } from '@borr-pizzeria/editor-pizzas/react';

// catálogo, config y callbacks entran por props: la librería no hace fetch
<EditorPizza
  catalogo={catalogo}
  config={{ umbral_molde: { criterio: 'capas', valor: 6 } }}
  alCambiar={(receta, precio) => sesion.guardar(receta, precio)}
  alGuardar={(receta) => bff.crearPizza(receta)}
/>;

// pizzeros: la vista es controlada y el pedal no asume dispositivo (RF-P2)
const [paso, setPaso] = useState(0);
usePedal({ alAvanzar: () => setPaso((p) => p + 1) });
<VistaCapas receta={snapshot} catalogo={catalogo} pasoActual={paso} />;
```

## Desarrollo

```bash
npm install        # el script prepare compila con tsup
npm test           # Vitest sobre el núcleo
npm run typecheck
npm run build
npm run demo       # demo interactiva de los componentes (las 4 variantes)
```

`npm run demo` levanta una web (Vite, con `--host` para probar desde el móvil) que monta los cuatro usos reales cableados entre sí: **Clientes** (EditorPizza), **Pizzeros** (VistaCapas + usePedal, pedal emulado con Espacio/flechas), **Repartidores** (VistaPizza con lista de ingredientes) y **Admin** (DisenadorIngrediente — lo que se diseña ahí cambia el catálogo que ve el editor en vivo). Vive en [demo/](./demo/) y no forma parte del paquete publicado.

Se consume como dependencia git con tags semver, sin registro npm:

```json
"@borr-pizzeria/editor-pizzas": "github:BoRR-Pizzeria/lib-editor-pizzas#semver:^0.1"
```

## Licencia

Uso propio — todos los derechos reservados. Ver [LICENSE](./LICENSE).
