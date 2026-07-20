// LienzoPizza: dibuja un plan de render en un canvas responsive. Es la base
// de todo lo demás (arquitectura-libreria.md): las vistas lo usan solo; los
// editores le montan overlays como children (posicionados sobre el canvas).

import { useCallback } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { PlanRender } from '../nucleo/plan';
import { dibujarPlan } from '../render/canvas2d';
import type { OpcionesRender, ViewportRender } from '../render/canvas2d';
import { usarLienzo } from './usarLienzo';

export interface PropsLienzoPizza {
  plan: PlanRender;
  /** 'alta' agrega gradientes y sombras; 'baja' para hardware limitado (RNF-1) */
  calidad?: OpcionesRender['calidad'];
  /** dibuja solo hasta ese paso inclusive; -1 = solo la masa (RF-P1) */
  hastaPaso?: number;
  rotacion?: number;
  /** descripción accesible del dibujo */
  etiqueta?: string;
  className?: string;
  style?: CSSProperties;
  /** overlays de los editores; se posicionan sobre el canvas */
  children?: ReactNode;
}

export function LienzoPizza({
  plan,
  calidad,
  hastaPaso,
  rotacion,
  etiqueta,
  className,
  style,
  children,
}: PropsLienzoPizza) {
  const dibujar = useCallback(
    (ctx: CanvasRenderingContext2D, viewport: ViewportRender) =>
      dibujarPlan(ctx, plan, viewport, { calidad, hastaPaso, rotacion }),
    [plan, calidad, hastaPaso, rotacion],
  );
  const [canvasRef] = usarLienzo(dibujar);

  const proporcion = plan.base.forma === 'circular' ? 1 : plan.base.proporcion;
  return (
    <div
      className={className ? `ep-lienzo ${className}` : 'ep-lienzo'}
      style={{ position: 'relative', width: '100%', aspectRatio: `1 / ${proporcion}`, ...style }}
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={etiqueta ?? 'Pizza'}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }}
      />
      {children}
    </div>
  );
}
