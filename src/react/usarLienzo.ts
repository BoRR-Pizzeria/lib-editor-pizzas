// Hook interno: ajusta el buffer del canvas al tamaño de su contenedor (con
// devicePixelRatio) y programa redibujos por rAF. Lo comparten LienzoPizza y
// los overlays de interacción de los editores — un solo lugar donde vive la
// mecánica de medición, para que escena y overlay nunca desalineen.

import { useCallback, useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import type { ViewportRender } from '../render/canvas2d';

export type DibujoLienzo = (ctx: CanvasRenderingContext2D, viewport: ViewportRender) => void;

/**
 * Devuelve [ref del canvas, repintar]. El canvas se redibuja al montar, al
 * cambiar `dibujar` (memoizarlo con las deps de la escena) y al redimensionar
 * el contenedor; `repintar` fuerza un cuadro (gestos del overlay).
 */
export function usarLienzo(
  dibujar: DibujoLienzo,
): [RefObject<HTMLCanvasElement | null>, () => void] {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const dibujarRef = useRef(dibujar);
  const pedidoRef = useRef(0);

  const pintar = useCallback(() => {
    pedidoRef.current = 0;
    const canvas = ref.current;
    const caja = canvas?.parentElement?.getBoundingClientRect();
    if (!canvas || !caja || caja.width <= 0 || caja.height <= 0) return;
    const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
    const ancho = Math.round(caja.width);
    const alto = Math.round(caja.height);
    if (canvas.width !== ancho * dpr) canvas.width = ancho * dpr;
    if (canvas.height !== alto * dpr) canvas.height = alto * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    dibujarRef.current(ctx, { ancho, alto, dpr });
  }, []);

  const repintar = useCallback(() => {
    if (pedidoRef.current || typeof requestAnimationFrame === 'undefined') return void pintar();
    pedidoRef.current = requestAnimationFrame(pintar);
  }, [pintar]);

  useEffect(() => {
    const contenedor = ref.current?.parentElement;
    if (!contenedor || typeof ResizeObserver === 'undefined') return;
    const observador = new ResizeObserver(repintar);
    observador.observe(contenedor);
    return () => {
      observador.disconnect();
      if (pedidoRef.current) cancelAnimationFrame(pedidoRef.current);
    };
  }, [repintar]);

  useEffect(() => {
    dibujarRef.current = dibujar;
    repintar();
  }, [dibujar, repintar]);

  return [ref, repintar];
}
