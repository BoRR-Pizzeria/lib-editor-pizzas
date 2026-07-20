// @vitest-environment jsdom
// LienzoPizza (montaje y accesibilidad) + puntoEscena (mapeo puntero → receta).

import { beforeAll, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { compilarPlan } from '../src/nucleo/plan';
import { LienzoPizza } from '../src/react/LienzoPizza';
import { puntoEscena } from '../src/react/coords';
import { CATALOGO, recetaDemo } from './fixtures';
import { instalarStubsDom } from './dom';

beforeAll(instalarStubsDom);

describe('LienzoPizza', () => {
  it('monta un canvas accesible con la proporción de la base', () => {
    const plan = compilarPlan(recetaDemo(), CATALOGO);
    const { container } = render(<LienzoPizza plan={plan} etiqueta="Pizza demo" />);
    expect(screen.getByRole('img', { name: 'Pizza demo' }).tagName).toBe('CANVAS');
    const envoltorio = container.querySelector('.ep-lienzo') as HTMLElement;
    expect(envoltorio.style.aspectRatio).toBe('1 / 1');
  });

  it('los overlays de los editores se montan como children sobre el canvas', () => {
    const plan = compilarPlan(recetaDemo(), CATALOGO);
    const { container } = render(
      <LienzoPizza plan={plan}>
        <canvas data-overlay />
      </LienzoPizza>,
    );
    expect(container.querySelectorAll('canvas')).toHaveLength(2);
  });
});

describe('puntoEscena', () => {
  const caja = { left: 0, top: 0, width: 300, height: 300 };

  it('mapea el centro y el borde con la misma escala que dibujarPlan', () => {
    const base = { forma: 'circular', proporcion: 1 } as const;
    expect(puntoEscena(base, caja, 150, 150)).toEqual([0, 0]);
    // AJUSTE 0.92 × 150 px = 138 px por unidad ⇒ x=288 es el borde derecho (r=1)
    const borde = puntoEscena(base, caja, 288, 150)!;
    expect(borde[0]).toBeCloseTo(1, 10);
    expect(borde[1]).toBeCloseTo(0, 10);
  });

  it('en rectangular respeta la proporción de la máscara', () => {
    const base = { forma: 'rectangular', proporcion: 0.66 } as const;
    const p = puntoEscena(base, { left: 0, top: 0, width: 300, height: 200 }, 150, 100 + 0.66 * 138);
    expect(p![1]).toBeCloseTo(0.66, 10);
  });

  it('devuelve null cuando la caja no tiene tamaño', () => {
    expect(puntoEscena({ forma: 'circular', proporcion: 1 }, { left: 0, top: 0, width: 0, height: 0 }, 0, 0)).toBeNull();
  });
});
