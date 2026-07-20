// La cadena de unidades (RD-1): todo se liquida en unidad base — g o ml.
// Porciones, unidades y brochazos son presentación. Estas funciones también
// corren en los BFF (Workers): nunca se confía en el cálculo del cliente.

import type { Catalogo, ConfigEditor, IngredienteCatalogo, UnidadBase } from './catalogo';
import { esDiscreto } from './catalogo';
import type { RecetaV3 } from './receta';

export type UnidadCompra = 'kg' | 'g' | 'l' | 'ml';

const FACTOR: Record<UnidadCompra, { base: UnidadBase; factor: number }> = {
  kg: { base: 'g', factor: 1000 },
  g: { base: 'g', factor: 1 },
  l: { base: 'ml', factor: 1000 },
  ml: { base: 'ml', factor: 1 },
};

/**
 * Convierte una cantidad de compra/ajuste (kg, g, l, ml) a la unidad base del
 * ingrediente (RF-A4). Rechaza cruces de magnitud (kg → ml).
 */
export function convertirABase(cantidad: number, unidad: UnidadCompra, unidadBase: UnidadBase): number {
  const def = FACTOR[unidad];
  if (def.base !== unidadBase) {
    throw new Error(`no se puede convertir ${unidad} a ${unidadBase}`);
  }
  return cantidad * def.factor;
}

export interface ConsumoItem {
  ing: string;
  /** cantidad en unidad base */
  qty: number;
  unidad: UnidadBase;
}

function ingrediente(catalogo: Catalogo, id: string): IngredienteCatalogo {
  const ing = catalogo.ingredientes[id];
  if (!ing) throw new Error(`ingrediente desconocido «${id}»`);
  return ing;
}

/**
 * Baja la receta a g/ml por ingrediente (RD-1). Alimenta el precio en el
 * editor y, al confirmar pedido, `order_item_ingredients` y el descuento de stock.
 */
export function consumo(receta: RecetaV3, catalogo: Catalogo): ConsumoItem[] {
  const acumulado = new Map<string, ConsumoItem>();
  const sumar = (id: string, qty: number, unidad: UnidadBase) => {
    const previo = acumulado.get(id);
    if (previo) previo.qty += qty;
    else acumulado.set(id, { ing: id, qty, unidad });
  };

  for (const capa of receta.capas) {
    if (capa.tipo === 'horno') continue;
    const ing = ingrediente(catalogo, capa.ing);
    if (capa.tipo === 'piezas') {
      if (ing.peso_unidad_g == null) {
        throw new Error(`«${capa.ing}» no tiene peso_unidad_g: no puede ir en capa de piezas`);
      }
      sumar(ing.id, capa.posiciones.length * ing.peso_unidad_g, ing.unidad_base);
    } else {
      sumar(ing.id, capa.porciones * ing.porcion_qty, ing.unidad_base);
    }
  }
  return [...acumulado.values()];
}

export interface PrecioReceta {
  /** masa + ingredientes, en centavos */
  subtotal_cents: number;
  /** sobreprecio del modo avanzado (RF-A6); 0 en modo simple */
  sobreprecio_cents: number;
  total_cents: number;
}

/**
 * Precio en vivo (RF-C6). Las porciones de una capa de piezas se derivan de
 * las unidades colocadas: la pieza n.º (unidades_por_porcion + 1) inicia otra
 * porción (RF-C2). El desglose queda a disposición de la UI — si el sobreprecio
 * se muestra o no, lo decide cada app (pendiente en RF-C6).
 */
export function precio(receta: RecetaV3, catalogo: Catalogo, config?: ConfigEditor): PrecioReceta {
  const masa = catalogo.masas[receta.base.id];
  if (!masa) throw new Error(`masa desconocida «${receta.base.id}»`);

  let subtotal = masa.precio_cents;
  for (const capa of receta.capas) {
    if (capa.tipo === 'horno') continue;
    const ing = ingrediente(catalogo, capa.ing);
    if (capa.tipo === 'piezas') {
      if (!esDiscreto(ing)) {
        throw new Error(`«${capa.ing}» no es discreto: no puede ir en capa de piezas`);
      }
      subtotal += Math.ceil(capa.posiciones.length / ing.unidades_por_porcion!) * ing.precio_cents;
    } else {
      subtotal += capa.porciones * ing.precio_cents;
    }
  }

  let sobreprecio = 0;
  const extra = config?.sobreprecio_avanzado;
  if (receta.modo === 'avanzado' && extra) {
    sobreprecio =
      extra.tipo === 'monto_cents' ? extra.valor : Math.round((subtotal * extra.valor) / 100);
  }

  return { subtotal_cents: subtotal, sobreprecio_cents: sobreprecio, total_cents: subtotal + sobreprecio };
}
