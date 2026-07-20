import { describe, expect, it } from 'vitest';
import { barridoUniforme, fraccionCubierta, porcionesConsumidas } from '../src/nucleo/brocha';
import type { BaseGeom } from '../src/nucleo/layout';

const CIRCULAR: BaseGeom = { forma: 'circular', proporcion: 1 };
const RECT: BaseGeom = { forma: 'rectangular', proporcion: 0.66 };
const BROCHA = { radio: 0.12, cobertura_por_porcion: 0.9 };

describe('fraccionCubierta', () => {
  it('sin trazos no cubre nada', () => {
    expect(fraccionCubierta([], CIRCULAR)).toBe(0);
  });

  it('es unión, no suma: repetir el mismo trazo no duplica el área', () => {
    const trazo = { radio: 0.2, puntos: [[-0.4, 0], [0.4, 0]] as [number, number][] };
    const una = fraccionCubierta([trazo], CIRCULAR);
    const dos = fraccionCubierta([trazo, structuredClone(trazo)], CIRCULAR);
    expect(una).toBeGreaterThan(0);
    expect(dos).toBeCloseTo(una, 10);
  });

  it('crece al agregar trazos en zonas nuevas', () => {
    const a = { radio: 0.15, puntos: [[-0.5, -0.3], [0.5, -0.3]] as [number, number][] };
    const b = { radio: 0.15, puntos: [[-0.5, 0.3], [0.5, 0.3]] as [number, number][] };
    expect(fraccionCubierta([a, b], CIRCULAR)).toBeGreaterThan(fraccionCubierta([a], CIRCULAR) * 1.5);
  });
});

describe('porcionesConsumidas', () => {
  it('cualquier trazo consume al menos una porción', () => {
    const chico = { radio: 0.05, puntos: [[0, 0]] as [number, number][] };
    expect(porcionesConsumidas([chico], BROCHA, CIRCULAR)).toBe(1);
  });

  it('sin trazos no consume', () => {
    expect(porcionesConsumidas([], BROCHA, CIRCULAR)).toBe(0);
  });

  it('cubrir más que la cobertura por porción inicia otra porción (RF-C2)', () => {
    const brochaChica = { radio: 0.2, cobertura_por_porcion: 0.2 };
    const barrida = barridoUniforme(CIRCULAR, brochaChica);
    expect(porcionesConsumidas(barrida, brochaChica, CIRCULAR)).toBeGreaterThan(1);
  });
});

describe('barridoUniforme', () => {
  it('la espiral circular cubre la mayor parte de la masa', () => {
    const trazos = barridoUniforme(CIRCULAR, BROCHA);
    expect(fraccionCubierta(trazos, CIRCULAR)).toBeGreaterThan(0.75);
  });

  it('la serpentina rectangular cubre la mayor parte de la bandeja', () => {
    const trazos = barridoUniforme(RECT, BROCHA);
    expect(fraccionCubierta(trazos, RECT)).toBeGreaterThan(0.75);
  });

  it('con cobertura_por_porcion estándar gasta exactamente una porción (RF-C1)', () => {
    const trazos = barridoUniforme(CIRCULAR, BROCHA);
    expect(porcionesConsumidas(trazos, BROCHA, CIRCULAR)).toBe(1);
  });

  it('es determinístico', () => {
    expect(barridoUniforme(CIRCULAR, BROCHA)).toEqual(barridoUniforme(CIRCULAR, BROCHA));
  });
});
