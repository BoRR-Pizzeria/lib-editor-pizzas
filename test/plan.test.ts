import { describe, expect, it } from 'vitest';
import { compilarPlan, pasosReceta } from '../src/nucleo/plan';
import { CATALOGO, recetaDemo } from './fixtures';

describe('compilarPlan', () => {
  it('compila cada tipo de capa a su primitiva en orden de pintado', () => {
    const plan = compilarPlan(recetaDemo(), CATALOGO);
    expect(plan.version).toBe(1);
    expect(plan.base).toEqual({ forma: 'circular', proporcion: 1, estilo: 'piedra', color: '#E8C386' });

    const tipos = plan.items.map((i) => i.p);
    // salsa (disco) + mozza (1 trazo) + 4 champis + 2 aceitunas
    expect(tipos).toEqual(['disco', 'trazo', 'pieza', 'pieza', 'pieza', 'pieza', 'pieza', 'pieza']);
  });

  it('pasos referencia rangos contiguos de items por capa (sin el horno)', () => {
    const plan = compilarPlan(recetaDemo(), CATALOGO);
    expect(plan.pasos).toEqual([
      { desde: 0, hasta: 0 },
      { desde: 1, hasta: 1 },
      { desde: 2, hasta: 5 },
      { desde: 6, hasta: 7 },
    ]);
  });

  it('usa sprite, color y escala del catálogo; la rotación es determinística (RD-3)', () => {
    const a = compilarPlan(recetaDemo(), CATALOGO);
    const b = compilarPlan(recetaDemo(), CATALOGO);
    expect(a).toEqual(b);

    const pieza = a.items[2];
    if (pieza?.p !== 'pieza') throw new Error('se esperaba una pieza');
    expect(pieza.sprite).toBe('mushroom');
    expect(pieza.color).toBe('#C9B299');
    expect(pieza.escala).toBe(0.11);
  });

  it('el plan es JSON puro (serializable)', () => {
    const plan = compilarPlan(recetaDemo(), CATALOGO);
    expect(JSON.parse(JSON.stringify(plan))).toEqual(plan);
  });
});

describe('pasosReceta', () => {
  it('marca pre/post horno en orden de colocación (RF-P1/P3)', () => {
    const pasos = pasosReceta(recetaDemo());
    expect(pasos).toHaveLength(4);
    expect(pasos.map((p) => p.preHorno)).toEqual([true, true, true, false]);
    expect(pasos.map((p) => p.capa.tipo)).toEqual(['capa', 'pintada', 'piezas', 'piezas']);
    // el paso i corresponde a plan.pasos[i]
    const plan = compilarPlan(recetaDemo(), CATALOGO);
    expect(plan.pasos).toHaveLength(pasos.length);
  });
});
