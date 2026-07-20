// compilarPlan(receta, catálogo) → plan de render: la lista de dibujo de tres
// primitivas (disco | trazo | pieza) que consume el renderer, cualquiera sea
// su tecnología. Contrato interno especificado en receta-v3.md#plan-de-render.

import {
  COLOR_MASA_DEFECTO,
  Catalogo,
  ESCALA_PIEZA_DEFECTO,
  EstiloMasa,
  Forma,
  SpriteId,
} from './catalogo';
import { hash01 } from './layout';
import type { Capa, RecetaV3 } from './receta';

export interface BasePlan {
  forma: Forma;
  proporcion: number;
  estilo: EstiloMasa;
  color: string;
}

export type ItemPlan =
  | { p: 'disco'; color: string; alto: number }
  | { p: 'trazo'; color: string; radio: number; puntos: [number, number][] }
  | { p: 'pieza'; sprite: SpriteId; color: string; xy: [number, number]; escala: number; rot: number };

export interface PasoPlan {
  desde: number;
  hasta: number;
}

export interface PlanRender {
  version: 1;
  base: BasePlan;
  items: ItemPlan[];
  pasos: PasoPlan[];
}

const ALTO_DISCO = 0.02;

/**
 * Compila la receta a primitivas en orden de pintado. Determinístico (RD-3):
 * la rotación "orgánica" de cada pieza sale de un hash, no de azar.
 */
export function compilarPlan(receta: RecetaV3, catalogo: Catalogo): PlanRender {
  const items: ItemPlan[] = [];
  const pasos: PasoPlan[] = [];

  receta.capas.forEach((capa, indiceCapa) => {
    if (capa.tipo === 'horno') return;
    const ing = catalogo.ingredientes[capa.ing];
    if (!ing) throw new Error(`ingrediente desconocido «${capa.ing}»`);
    const desde = items.length;

    if (capa.tipo === 'capa') {
      items.push({ p: 'disco', color: ing.render.color, alto: ALTO_DISCO });
    } else if (capa.tipo === 'pintada') {
      for (const trazo of capa.trazos) {
        items.push({ p: 'trazo', color: ing.render.color, radio: trazo.radio, puntos: trazo.puntos });
      }
    } else {
      const escala = ing.render.escala ?? ESCALA_PIEZA_DEFECTO;
      capa.posiciones.forEach((xy, i) => {
        items.push({
          p: 'pieza',
          sprite: ing.render.sprite,
          color: ing.render.color,
          xy,
          escala,
          rot: hash01(`${capa.ing}:rot:${indiceCapa}`, i) * Math.PI * 2,
        });
      });
    }

    pasos.push({ desde, hasta: items.length - 1 });
  });

  const masa = catalogo.masas[receta.base.id];
  return {
    version: 1,
    base: {
      forma: receta.base.forma,
      proporcion: receta.base.proporcion,
      estilo: receta.base.estilo,
      color: masa?.color ?? COLOR_MASA_DEFECTO,
    },
    items,
    pasos,
  };
}

export interface PasoReceta {
  /** índice de la capa en la receta */
  indiceCapa: number;
  capa: Exclude<Capa, { tipo: 'horno' }>;
  /** true si la capa va al horno; false si se agrega al salir */
  preHorno: boolean;
}

/**
 * Capas en orden de colocación para la vista del pizzero (RF-P1/P3), con su
 * posición relativa al divisor de horno. El paso i corresponde a plan.pasos[i].
 */
export function pasosReceta(receta: RecetaV3): PasoReceta[] {
  const pasos: PasoReceta[] = [];
  let preHorno = true;
  receta.capas.forEach((capa, indiceCapa) => {
    if (capa.tipo === 'horno') {
      preHorno = false;
      return;
    }
    pasos.push({ indiceCapa, capa, preHorno });
  });
  return pasos;
}
