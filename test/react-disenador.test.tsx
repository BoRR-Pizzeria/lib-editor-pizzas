// @vitest-environment jsdom
// DisenadorIngrediente (RF-A3): edición del objeto `render`, en vivo y
// controlada — cada ajuste emite el objeto completo por alCambiar.

import { beforeAll, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { DisenadorIngrediente } from '../src/react/DisenadorIngrediente';
import { CATALOGO } from './fixtures';
import { instalarStubsDom } from './dom';

beforeAll(instalarStubsDom);

const mozza = CATALOGO.ingredientes['mozza']!;
const champi = CATALOGO.ingredientes['champi']!;

describe('DisenadorIngrediente — continuo', () => {
  it('edita color y brocha emitiendo el render completo', () => {
    const alCambiar = vi.fn();
    render(<DisenadorIngrediente ingrediente={mozza} alCambiar={alCambiar} />);

    fireEvent.change(screen.getByLabelText('Color'), { target: { value: '#123456' } });
    expect(alCambiar).toHaveBeenLastCalledWith({ ...mozza.render, color: '#123456' });

    fireEvent.change(screen.getByLabelText(/Radio de la brocha/), { target: { value: '0.2' } });
    expect(alCambiar).toHaveBeenLastCalledWith({
      ...mozza.render,
      brocha: { ...mozza.render.brocha, radio: 0.2 },
    });
  });

  it('muestra la cobertura del barrido de una porción (RF-C1)', () => {
    render(<DisenadorIngrediente ingrediente={mozza} alCambiar={() => {}} />);
    expect(
      screen.getByText(/El barrido de una porción \(modo simple\) cubre el \d+% de la masa/),
    ).toBeTruthy();
    // y el panel de brocha con el presupuesto por porción (BrochaInfo)
    expect(screen.getByText(/una porción cubre hasta \d+%/)).toBeTruthy();
    expect(screen.getByRole('progressbar')).toBeTruthy();
  });

  it('no ofrece controles de distribución (son de discretos)', () => {
    render(<DisenadorIngrediente ingrediente={mozza} alCambiar={() => {}} />);
    expect(screen.queryByLabelText(/Separación entre piezas/)).toBeNull();
  });
});

describe('DisenadorIngrediente — discreto', () => {
  it('edita escala y distribución conservando el resto del render', () => {
    const alCambiar = vi.fn();
    render(<DisenadorIngrediente ingrediente={champi} alCambiar={alCambiar} />);

    fireEvent.change(screen.getByLabelText(/Tamaño de la pieza/), { target: { value: '0.15' } });
    expect(alCambiar).toHaveBeenLastCalledWith({ ...champi.render, escala: 0.15 });

    fireEvent.change(screen.getByLabelText(/Separación entre piezas/), { target: { value: '0.3' } });
    expect(alCambiar).toHaveBeenLastCalledWith({
      ...champi.render,
      distribucion: { separacion_piezas: 0.3, separacion_centro: 0.2 },
    });
  });

  it('permite alternar la forma de la masa de prueba', () => {
    render(<DisenadorIngrediente ingrediente={champi} alCambiar={() => {}} />);
    const rectangular = screen.getByRole('button', { name: 'Rectangular' });
    fireEvent.click(rectangular);
    expect(rectangular.getAttribute('aria-pressed')).toBe('true');
  });
});
