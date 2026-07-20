// Máscaras por forma de masa y distribución automática determinística de
// piezas (modo simple de ingredientes discretos). Sin Math.random (RD-3):
// toda variación sale de hash01 y de secuencias de baja discrepancia.

import type { DistribucionConfig, Forma } from './catalogo';

export interface BaseGeom {
  forma: Forma;
  /** alto/ancho; 1 en circular */
  proporcion: number;
}

/** Margen para que el sprite no se corte contra el borde (también tolerancia de validación). */
export const TOLERANCIA_BORDE = 0.05;
/** Margen interior donde la distribución automática no coloca piezas. */
export const MARGEN_DISTRIBUCION = 0.14;

/**
 * ¿El punto cae dentro de la máscara de la masa?
 * `margen` > 0 encoge la máscara (para no apoyar piezas en el borde);
 * `margen` < 0 la agranda (tolerancia de validación).
 */
export function dentroDeMascara(base: BaseGeom, x: number, y: number, margen = 0): boolean {
  if (base.forma === 'circular') return Math.hypot(x, y) <= 1 - margen;
  return Math.abs(x) <= 1 - margen && Math.abs(y) <= base.proporcion - margen;
}

/** Área de la máscara en unidades normalizadas². */
export function areaMascara(base: BaseGeom): number {
  return base.forma === 'circular' ? Math.PI : 4 * base.proporcion;
}

/** Hash determinístico FNV-1a → [0, 1). */
export function hash01(semilla: string, i: number): number {
  const s = `${semilla}:${i}`;
  let h = 2166136261 >>> 0;
  for (let c = 0; c < s.length; c++) {
    h ^= s.charCodeAt(c);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 8) % 100000) / 100000;
}

/** Secuencia de Halton: cobertura pareja del cuadrado unitario sin azar. */
function halton(indice: number, base: number): number {
  let f = 1;
  let r = 0;
  let i = indice;
  while (i > 0) {
    f /= base;
    r += f * (i % base);
    i = Math.floor(i / base);
  }
  return r;
}

const DISTRIBUCION_DEFECTO: DistribucionConfig = {
  separacion_piezas: 0.15,
  separacion_centro: 0,
};

/**
 * Distribuye `n` piezas dentro de la máscara respetando las separaciones
 * configuradas (RF-A3). Determinística: misma entrada ⇒ mismas posiciones.
 * Si el espacio no alcanza, relaja la separación gradualmente antes que
 * devolver menos piezas.
 */
export function distribuirPiezas(
  n: number,
  base: BaseGeom,
  distribucion: DistribucionConfig = DISTRIBUCION_DEFECTO,
  semilla = '',
): [number, number][] {
  const puntos: [number, number][] = [];
  if (n <= 0) return puntos;

  let sepPiezas = distribucion.separacion_piezas;
  const sepCentro = distribucion.separacion_centro;
  // arranque distinto por semilla para que dos capas del mismo ingrediente no coincidan
  let k = 1 + Math.floor(hash01(semilla, 0) * 4096);

  for (let relajacion = 0; relajacion < 24 && puntos.length < n; relajacion++) {
    const limite = k + 600 * (n - puntos.length);
    for (; k < limite && puntos.length < n; k++) {
      const x = halton(k, 2) * 2 - 1;
      const y = (halton(k, 3) * 2 - 1) * (base.forma === 'circular' ? 1 : base.proporcion);
      if (!dentroDeMascara(base, x, y, MARGEN_DISTRIBUCION)) continue;
      if (Math.hypot(x, y) < sepCentro) continue;
      if (puntos.some(([px, py]) => Math.hypot(x - px, y - py) < sepPiezas)) continue;
      puntos.push([x, y]);
    }
    sepPiezas *= 0.8; // el espacio no alcanzó: relajar antes que perder piezas
  }
  return puntos;
}

/**
 * Reubica dentro de la máscara un punto que quedó afuera (cambio de forma,
 * RF-C5): lo proyecta hacia el centro hasta entrar, conservando el ángulo.
 */
export function reubicarEnMascara(
  base: BaseGeom,
  [x, y]: [number, number],
  margen = TOLERANCIA_BORDE,
): [number, number] {
  if (dentroDeMascara(base, x, y, margen)) return [x, y];
  if (base.forma === 'circular') {
    const d = Math.hypot(x, y) || 1;
    const f = (1 - margen) / d;
    return [x * f, y * f];
  }
  const lx = 1 - margen;
  const ly = base.proporcion - margen;
  return [Math.min(lx, Math.max(-lx, x)), Math.min(ly, Math.max(-ly, y))];
}
