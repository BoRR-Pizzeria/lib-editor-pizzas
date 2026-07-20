// @vitest-environment jsdom
// VistaPizza (RF-C7/R1, RD-2) y VistaCapas (RF-P1/P3/P4).

import { beforeAll, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { VistaCapas } from '../src/react/VistaCapas';
import { VistaPizza } from '../src/react/VistaPizza';
import { CATALOGO, recetaDemo } from './fixtures';
import { instalarStubsDom } from './dom';

beforeAll(instalarStubsDom);

describe('VistaPizza', () => {
  it('sin imagen: renderiza desde la receta, sin toggle (RD-2)', () => {
    render(<VistaPizza receta={recetaDemo()} catalogo={CATALOGO} etiqueta="Napolitana" />);
    expect(screen.getByRole('img', { name: 'Napolitana' }).tagName).toBe('CANVAS');
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('con imagen: muestra la foto por defecto y alterna al render (RF-C7)', () => {
    const { container } = render(
      <VistaPizza receta={recetaDemo()} catalogo={CATALOGO} imagenUrl="/previews/napo.webp" etiqueta="Napolitana" />,
    );
    expect(container.querySelector('img')?.getAttribute('src')).toBe('/previews/napo.webp');
    expect(container.querySelector('canvas')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Ver desde la receta' }));
    expect(container.querySelector('canvas')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ver foto' })).toBeTruthy();
  });

  it('lista los ingredientes con cantidades en unidad base (RF-R1, RD-1)', () => {
    render(<VistaPizza receta={recetaDemo()} catalogo={CATALOGO} mostrarIngredientes />);
    expect(screen.getByText('Salsa de tomate')).toBeTruthy();
    expect(screen.getByText('80 ml')).toBeTruthy();
    expect(screen.getByText('Champignón')).toBeTruthy();
    expect(screen.getByText('40 g')).toBeTruthy(); // 4 unidades × 10 g
  });
});

describe('VistaCapas', () => {
  it('paso 0: preparar la masa', () => {
    render(<VistaCapas receta={recetaDemo()} catalogo={CATALOGO} pasoActual={0} />);
    expect(screen.getByText(/Preparar la masa: Masa madre a la piedra/)).toBeTruthy();
    expect(screen.getByText('Paso 0 de 4')).toBeTruthy();
  });

  it('cada paso nombra el ingrediente, la cantidad y su lado del horno (RF-P3)', () => {
    render(<VistaCapas receta={recetaDemo()} catalogo={CATALOGO} pasoActual={2} />);
    expect(screen.getByText(/Mozzarella: 1 porción, donde marca el dibujo/)).toBeTruthy();
    expect(screen.getByText('AL HORNO')).toBeTruthy();
  });

  it('la primera capa post-horno avisa sacar la pizza (RF-P1)', () => {
    render(<VistaCapas receta={recetaDemo()} catalogo={CATALOGO} pasoActual={4} />);
    expect(screen.getByText('DESPUÉS DEL HORNO')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toMatch(/Sacar la pizza del horno/);
    expect(screen.getByText(/Pizza completa/)).toBeTruthy();
  });

  it('recorta pasoActual a los límites (transporte controlado, RF-P2)', () => {
    render(<VistaCapas receta={recetaDemo()} catalogo={CATALOGO} pasoActual={99} />);
    expect(screen.getByText('Paso 4 de 4')).toBeTruthy();
  });

  it('con alCambiarPaso muestra botones y navega', () => {
    const alCambiarPaso = vi.fn();
    render(
      <VistaCapas receta={recetaDemo()} catalogo={CATALOGO} pasoActual={1} alCambiarPaso={alCambiarPaso} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Siguiente →' }));
    expect(alCambiarPaso).toHaveBeenLastCalledWith(2);
    fireEvent.click(screen.getByRole('button', { name: '← Anterior' }));
    expect(alCambiarPaso).toHaveBeenLastCalledWith(0);
  });
});
