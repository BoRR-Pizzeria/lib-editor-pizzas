// API pública de @borr-pizzeria/editor-pizzas/nucleo — TS puro, sin DOM ni
// React: corre en browser, Workers y Node. Los BFF importan solo esta entrada.

export {
  SPRITES,
  ESCALA_PIEZA_DEFECTO,
  COLOR_MASA_DEFECTO,
  BrochaConfigSchema,
  DistribucionConfigSchema,
  RenderConfigSchema,
  esDiscreto,
} from './catalogo';
export type {
  SpriteId,
  UnidadBase,
  Forma,
  EstiloMasa,
  BrochaConfig,
  DistribucionConfig,
  RenderConfig,
  IngredienteCatalogo,
  MasaCatalogo,
  Catalogo,
  UmbralMolde,
  SobreprecioAvanzado,
  ConfigEditor,
} from './catalogo';

export {
  TOLERANCIA_BORDE,
  MARGEN_DISTRIBUCION,
  dentroDeMascara,
  areaMascara,
  hash01,
  distribuirPiezas,
  reubicarEnMascara,
} from './layout';
export type { BaseGeom } from './layout';

export { fraccionCubierta, porcionesConsumidas, barridoUniforme } from './brocha';
export type { Trazo } from './brocha';

export {
  MAX_CAPAS,
  RecetaSchema,
  CapaSchema,
  TrazoSchema,
  crearReceta,
  indiceHorno,
  superaUmbralMolde,
  validarReceta,
} from './receta';
export type {
  RecetaV3,
  Capa,
  CapaContinua,
  CapaPiezas,
  CapaPintada,
  CapaHorno,
  BaseReceta,
  ValidacionReceta,
} from './receta';

export { convertirABase, consumo, precio } from './unidades';
export type { UnidadCompra, ConsumoItem, PrecioReceta } from './unidades';

export { compilarPlan, pasosReceta } from './plan';
export type { PlanRender, BasePlan, ItemPlan, PasoPlan, PasoReceta } from './plan';

export { crearEstado, reducir } from './edicion';
export type { EstadoEdicion, AccionEdicion, ContextoEdicion } from './edicion';
