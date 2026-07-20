// Stubs de lo que jsdom no implementa: contexto Canvas 2D, ResizeObserver y
// pointer capture. Los tests de componentes validan DOM y callbacks, no
// píxeles — el dibujo real lo cubre el spike y la inspección visual.

import { afterEach } from 'vitest';
import { cleanup, fireEvent } from '@testing-library/react';

// sin `globals: true`, testing-library no puede autoregistrar su cleanup
afterEach(cleanup);

/**
 * Despacha un evento de puntero con coordenadas reales. jsdom no implementa
 * PointerEvent y el fallback de testing-library descarta clientX/clientY, así
 * que se construye un MouseEvent con el tipo pointer (React escucha por tipo).
 */
export function eventoPuntero(
  elemento: Element,
  tipo: 'pointerdown' | 'pointermove' | 'pointerup',
  clientX: number,
  clientY: number,
): void {
  const evento = new MouseEvent(tipo, { bubbles: true, cancelable: true, clientX, clientY });
  Object.defineProperty(evento, 'pointerId', { value: 1 });
  fireEvent(elemento, evento);
}

export function instalarStubsDom(): void {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

  const crearCtx = (canvas: HTMLCanvasElement) => {
    const base: Record<string | symbol, unknown> = {
      canvas,
      createRadialGradient: () => ({ addColorStop() {} }),
      createLinearGradient: () => ({ addColorStop() {} }),
      measureText: () => ({ width: 0 }),
      getImageData: () => ({ data: new Uint8ClampedArray(4), width: 1, height: 1 }),
    };
    return new Proxy(base, {
      get: (objetivo, prop) => (prop in objetivo ? objetivo[prop] : () => {}),
      set: (objetivo, prop, valor) => {
        objetivo[prop] = valor;
        return true;
      },
    });
  };

  (HTMLCanvasElement.prototype as unknown as { getContext: unknown }).getContext = function (
    this: HTMLCanvasElement,
  ) {
    return crearCtx(this);
  };

  if (typeof (globalThis as { ResizeObserver?: unknown }).ResizeObserver === 'undefined') {
    (globalThis as { ResizeObserver?: unknown }).ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }

  Element.prototype.setPointerCapture = () => {};
  Element.prototype.releasePointerCapture = () => {};
  Element.prototype.hasPointerCapture = () => false;
}

/** Caja fija para mapear el puntero en tests (jsdom no hace layout). */
export function fijarCaja(elemento: HTMLElement, ancho: number, alto: number): void {
  elemento.getBoundingClientRect = () =>
    ({
      left: 0,
      top: 0,
      width: ancho,
      height: alto,
      right: ancho,
      bottom: alto,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    }) as DOMRect;
}
