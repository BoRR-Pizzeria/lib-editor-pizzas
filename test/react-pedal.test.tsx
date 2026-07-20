// @vitest-environment jsdom
// usePedal (RF-P2): la entrada es configurable y el dispositivo no se asume.

import { beforeAll, describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { fireEvent } from '@testing-library/react';
import { usePedal } from '../src/react/usePedal';
import type { OpcionesPedal } from '../src/react/usePedal';
import { instalarStubsDom } from './dom';

beforeAll(instalarStubsDom);

function Sonda(props: OpcionesPedal) {
  usePedal(props);
  return null;
}

describe('usePedal', () => {
  it('las teclas por defecto avanzan y retroceden', () => {
    const alAvanzar = vi.fn();
    const alRetroceder = vi.fn();
    render(<Sonda alAvanzar={alAvanzar} alRetroceder={alRetroceder} />);

    fireEvent.keyDown(window, { key: ' ' });
    fireEvent.keyDown(window, { key: 'PageDown' });
    expect(alAvanzar).toHaveBeenCalledTimes(2);

    fireEvent.keyDown(window, { key: 'PageUp' });
    expect(alRetroceder).toHaveBeenCalledTimes(1);
  });

  it('mantener apretado (repeat) no saltea capas', () => {
    const alAvanzar = vi.fn();
    render(<Sonda alAvanzar={alAvanzar} />);
    fireEvent.keyDown(window, { key: ' ' });
    fireEvent.keyDown(window, { key: ' ', repeat: true });
    expect(alAvanzar).toHaveBeenCalledTimes(1);
  });

  it('escucha los CustomEvents del wrapper de la estación (ESP32)', () => {
    const alAvanzar = vi.fn();
    const alRetroceder = vi.fn();
    render(<Sonda alAvanzar={alAvanzar} alRetroceder={alRetroceder} />);

    window.dispatchEvent(new Event('pedal:avanzar'));
    window.dispatchEvent(new Event('pedal:retroceder'));
    expect(alAvanzar).toHaveBeenCalledTimes(1);
    expect(alRetroceder).toHaveBeenCalledTimes(1);
  });

  it('la configuración de teclas y eventos reemplaza a la de defecto', () => {
    const alAvanzar = vi.fn();
    render(
      <Sonda
        alAvanzar={alAvanzar}
        teclas={{ avanzar: ['F13'], retroceder: [] }}
        eventos={{ avanzar: 'estacion:pedal', retroceder: 'estacion:atras' }}
      />,
    );
    fireEvent.keyDown(window, { key: ' ' }); // ya no mapeada
    expect(alAvanzar).not.toHaveBeenCalled();
    fireEvent.keyDown(window, { key: 'F13' });
    window.dispatchEvent(new Event('estacion:pedal'));
    expect(alAvanzar).toHaveBeenCalledTimes(2);
  });

  it('habilitado=false apaga todo', () => {
    const alAvanzar = vi.fn();
    render(<Sonda alAvanzar={alAvanzar} habilitado={false} />);
    fireEvent.keyDown(window, { key: ' ' });
    window.dispatchEvent(new Event('pedal:avanzar'));
    expect(alAvanzar).not.toHaveBeenCalled();
  });
});
