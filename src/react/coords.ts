// Mapeo puntero ⇄ espacio de receta. Usa la misma escala con que dibujarPlan
// encaja la masa en el viewport, así lo que se toca es lo que se dibuja.

import type { BaseGeom } from '../nucleo/layout';
import { escalaEscena } from '../render/canvas2d';

/**
 * Convierte un punto de cliente (clientX/clientY) a coordenadas normalizadas
 * de la receta, dada la caja del contenedor del lienzo. `null` si la caja aún
 * no tiene tamaño (primer render, tests sin layout).
 */
export function puntoEscena(
  base: BaseGeom,
  caja: { left: number; top: number; width: number; height: number },
  clientX: number,
  clientY: number,
): [number, number] | null {
  const escala = escalaEscena(base, { ancho: caja.width, alto: caja.height });
  if (!(escala > 0)) return null;
  return [
    (clientX - caja.left - caja.width / 2) / escala,
    (clientY - caja.top - caja.height / 2) / escala,
  ];
}
