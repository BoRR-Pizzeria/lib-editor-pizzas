// Tipos del catálogo de ingredientes y masas, y configuración del editor.
// El catálogo lo inyecta cada app por props (la librería no hace fetch); la
// fuente de verdad es backend-supabase (docs/editor-pizzas/modelo-de-ingredientes.md).

import { z } from 'zod';

export const SPRITES = ['circle', 'shred', 'blob', 'leaf', 'mushroom', 'chunk'] as const;
export type SpriteId = (typeof SPRITES)[number];

export type UnidadBase = 'g' | 'ml';
export type Forma = 'circular' | 'rectangular';
export type EstiloMasa = 'piedra' | 'molde';

export const ESCALA_PIEZA_DEFECTO = 0.1;
export const COLOR_MASA_DEFECTO = '#E8C386';

export const BrochaConfigSchema = z.object({
  /** radio del trazo en espacio normalizado */
  radio: z.number().gt(0).max(0.5),
  /** fracción del área de la masa que cubre una porción */
  cobertura_por_porcion: z.number().gt(0).max(1),
});
export type BrochaConfig = z.infer<typeof BrochaConfigSchema>;

export const DistribucionConfigSchema = z.object({
  /** distancia mínima entre unidades (espacio normalizado) */
  separacion_piezas: z.number().min(0).max(1),
  /** distancia mínima al centro de la masa */
  separacion_centro: z.number().min(0).max(1),
});
export type DistribucionConfig = z.infer<typeof DistribucionConfigSchema>;

/** Objeto `render` (jsonb) que el admin diseña por ingrediente (RF-A3). */
export const RenderConfigSchema = z.object({
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  sprite: z.enum(SPRITES),
  /** tamaño de la pieza en espacio normalizado (discretos) */
  escala: z.number().gt(0).max(0.5).optional(),
  /** continuos: pinta en avanzado y barre uniforme en simple */
  brocha: BrochaConfigSchema.optional(),
  /** discretos: distribución automática del modo simple */
  distribucion: DistribucionConfigSchema.optional(),
});
export type RenderConfig = z.infer<typeof RenderConfigSchema>;

export interface IngredienteCatalogo {
  /** slug único; es lo que referencia la receta (`ing`) */
  id: string;
  nombre: string;
  categoria: string;
  unidad_base: UnidadBase;
  /** g/ml por porción; en discretos = unidades_por_porcion × peso_unidad_g */
  porcion_qty: number;
  /** precio por porción, en centavos */
  precio_cents: number;
  /** discretos: gramos por unidad (hongo = 10 g) */
  peso_unidad_g?: number;
  /** discretos: unidades que trae una porción */
  unidades_por_porcion?: number;
  render: RenderConfig;
}

/** Un ingrediente es discreto cuando se coloca por unidades (RF-A1). */
export function esDiscreto(ing: IngredienteCatalogo): boolean {
  return ing.peso_unidad_g != null && ing.unidades_por_porcion != null;
}

export interface MasaCatalogo {
  id: string;
  nombre: string;
  forma: Forma;
  /** alto/ancho de la máscara; 1 en circular */
  proporcion: number;
  precio_cents: number;
  /** color de la masa en el plan de render */
  color?: string;
}

export interface Catalogo {
  ingredientes: Record<string, IngredienteCatalogo>;
  masas: Record<string, MasaCatalogo>;
}

/** Umbral que obliga al molde (RF-C5); el criterio exacto lo define administración. */
export interface UmbralMolde {
  criterio: 'capas' | 'peso_g';
  valor: number;
}

/** Sobreprecio del modo avanzado (RF-A6); monto en centavos o porcentaje 0-100. */
export interface SobreprecioAvanzado {
  tipo: 'monto_cents' | 'porcentaje';
  valor: number;
}

export interface ConfigEditor {
  umbral_molde?: UmbralMolde;
  sobreprecio_avanzado?: SobreprecioAvanzado;
}
