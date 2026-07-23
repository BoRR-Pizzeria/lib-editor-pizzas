// LienzoPizza: dibuja un plan de render en un canvas responsive. Es la base
// de todo lo demás (arquitectura-libreria.md): las vistas lo usan solo; los
// editores le montan overlays como children (posicionados sobre el canvas).
//
// Animación de colocación (RNF-2): cuando aparecen items nuevos — por edición
// o por avanzar de paso — se animan con `aparicion` del renderer (piezas caen
// con rebote, trazos se pintan solos, discos hacen fade). El rAF es imperativo
// (sin estado React): solo repinta el canvas mientras dura.

import { useCallback, useEffect, useMemo, useRef } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { PlanRender } from '../nucleo/plan';
import { dibujarPlan, itemsVisibles } from '../render/canvas2d';
import type { AparicionRender, OpcionesRender, ViewportRender } from '../render/canvas2d';
import { usarLienzo } from './usarLienzo';

export interface PropsLienzoPizza {
  plan: PlanRender;
  /** 'alta' agrega gradientes y sombras; 'baja' para hardware limitado (RNF-1) */
  calidad?: OpcionesRender['calidad'];
  /** dibuja solo hasta ese paso inclusive; -1 = solo la masa (RF-P1) */
  hastaPaso?: number;
  rotacion?: number;
  /** anima la aparición de items nuevos; defecto true */
  animar?: boolean;
  /** descripción accesible del dibujo */
  etiqueta?: string;
  className?: string;
  style?: CSSProperties;
  /** overlays de los editores; se posicionan sobre el canvas */
  children?: ReactNode;
}

/** duración base + tiempo extra por item nuevo (el barrido de una capa llena tarda más) */
const APARICION_BASE_MS = 550;
const APARICION_POR_ITEM_MS = 130;
const APARICION_MAX_MS = 2200;
/** un disco nuevo trae al cucharón: la espiral necesita su tiempo */
const APARICION_CUCHARON_MS = 1200;

export function LienzoPizza({
  plan,
  calidad,
  hastaPaso,
  rotacion,
  animar = true,
  etiqueta,
  className,
  style,
  children,
}: PropsLienzoPizza) {
  const aparicionRef = useRef<AparicionRender | null>(null);

  const dibujar = useCallback(
    (ctx: CanvasRenderingContext2D, viewport: ViewportRender) =>
      dibujarPlan(ctx, plan, viewport, {
        calidad,
        hastaPaso,
        rotacion,
        aparicion: aparicionRef.current ?? undefined,
      }),
    [plan, calidad, hastaPaso, rotacion],
  );
  const [canvasRef, repintar] = usarLienzo(dibujar);

  // firma de cada item visible: permite ubicar DÓNDE se insertaron los nuevos
  // (el reducer inserta antes del divisor de horno, no al final)
  const visibles = itemsVisibles(plan, hastaPaso);
  const firmas = useMemo(
    () => plan.items.slice(0, visibles).map((item) => JSON.stringify(item)),
    [plan, visibles],
  );
  const firmasPreviasRef = useRef(firmas);
  useEffect(() => {
    const previas = firmasPreviasRef.current;
    firmasPreviasRef.current = firmas;
    const agregados = firmas.length - previas.length;
    if (!animar || agregados <= 0 || typeof requestAnimationFrame === 'undefined') return;

    let desde = 0;
    while (desde < previas.length && previas[desde] === firmas[desde]) desde++;
    const hasta = desde + agregados - 1;

    let duracion = APARICION_BASE_MS + (agregados - 1) * APARICION_POR_ITEM_MS;
    for (let i = desde; i <= hasta; i++) {
      if (plan.items[i]?.p === 'disco') {
        duracion = Math.max(duracion, APARICION_CUCHARON_MS);
        break;
      }
    }
    duracion = Math.min(APARICION_MAX_MS, duracion);
    const inicio = performance.now();
    let pedido = 0;
    const cuadro = () => {
      const progreso = (performance.now() - inicio) / duracion;
      aparicionRef.current = progreso >= 1 ? null : { desde, hasta, progreso };
      repintar();
      if (progreso < 1) pedido = requestAnimationFrame(cuadro);
    };
    pedido = requestAnimationFrame(cuadro);
    return () => {
      cancelAnimationFrame(pedido);
      aparicionRef.current = null;
    };
  }, [firmas, plan, animar, repintar]);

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
