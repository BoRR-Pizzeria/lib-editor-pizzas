import { describe, expect, it } from 'vitest';
import {
  MARGEN_DISTRIBUCION,
  dentroDeMascara,
  distribuirPiezas,
  reubicarEnMascara,
} from '../src/nucleo/layout';
import type { BaseGeom } from '../src/nucleo/layout';

const CIRCULAR: BaseGeom = { forma: 'circular', proporcion: 1 };
const RECT: BaseGeom = { forma: 'rectangular', proporcion: 0.66 };
const DIST = { separacion_piezas: 0.15, separacion_centro: 0.2 };

describe('dentroDeMascara', () => {
  it('circular: radio 1; rectangular: |x| ≤ 1, |y| ≤ proporción', () => {
    expect(dentroDeMascara(CIRCULAR, 0.7, 0.7, 0)).toBe(true);
    expect(dentroDeMascara(CIRCULAR, 0.8, 0.8, 0)).toBe(false);
    expect(dentroDeMascara(RECT, 0.9, 0.6, 0)).toBe(true);
    expect(dentroDeMascara(RECT, 0.9, 0.7, 0)).toBe(false);
  });
});

describe('distribuirPiezas', () => {
  it('es determinística: misma entrada ⇒ mismas posiciones (RD-3)', () => {
    const a = distribuirPiezas(8, CIRCULAR, DIST, 'champi:0');
    const b = distribuirPiezas(8, CIRCULAR, DIST, 'champi:0');
    expect(a).toEqual(b);
  });

  it('semillas distintas producen distribuciones distintas', () => {
    const a = distribuirPiezas(8, CIRCULAR, DIST, 'champi:0');
    const b = distribuirPiezas(8, CIRCULAR, DIST, 'champi:1');
    expect(a).not.toEqual(b);
  });

  it('devuelve n piezas dentro de la máscara con margen', () => {
    for (const base of [CIRCULAR, RECT]) {
      const puntos = distribuirPiezas(12, base, DIST, 'x');
      expect(puntos).toHaveLength(12);
      for (const [x, y] of puntos) {
        expect(dentroDeMascara(base, x, y, MARGEN_DISTRIBUCION - 1e-9)).toBe(true);
      }
    }
  });

  it('respeta separación entre piezas y del centro cuando el espacio alcanza', () => {
    const puntos = distribuirPiezas(6, CIRCULAR, DIST, 'champi:0');
    for (const [x, y] of puntos) {
      expect(Math.hypot(x, y)).toBeGreaterThanOrEqual(DIST.separacion_centro - 1e-9);
    }
    for (let i = 0; i < puntos.length; i++) {
      for (let j = i + 1; j < puntos.length; j++) {
        const d = Math.hypot(puntos[i]![0] - puntos[j]![0], puntos[i]![1] - puntos[j]![1]);
        expect(d).toBeGreaterThanOrEqual(DIST.separacion_piezas - 1e-9);
      }
    }
  });

  it('con demasiadas piezas relaja la separación antes que devolver menos', () => {
    const puntos = distribuirPiezas(60, CIRCULAR, DIST, 'x');
    expect(puntos).toHaveLength(60);
  });
});

describe('reubicarEnMascara', () => {
  it('proyecta hacia adentro conservando el ángulo (circular)', () => {
    const [x, y] = reubicarEnMascara(CIRCULAR, [1.2, 0.9]);
    expect(dentroDeMascara(CIRCULAR, x, y, 0)).toBe(true);
    expect(Math.atan2(y, x)).toBeCloseTo(Math.atan2(0.9, 1.2), 10);
  });

  it('clampea al rectángulo', () => {
    const [x, y] = reubicarEnMascara(RECT, [0.2, 0.9]);
    expect(x).toBeCloseTo(0.2, 10);
    expect(dentroDeMascara(RECT, x, y, 0)).toBe(true);
  });

  it('no toca puntos que ya están adentro', () => {
    expect(reubicarEnMascara(CIRCULAR, [0.3, -0.2])).toEqual([0.3, -0.2]);
  });
});
