// Renderer Canvas 2D — la decisión de arquitectura-libreria.md (2026-07-18).
// Función pura de (plan, ctx, viewport): no crea el canvas, no escucha eventos,
// no anima; eso es de LienzoPizza y los editores (capa /react). Técnicas: sprites
// rasterizados una vez por tamaño (con sombra horneada), trazos como polilínea
// con caps redondos, nunca shadowBlur por frame.

import type { ItemPlan, PlanRender } from '../nucleo/plan';
import type { SpriteId } from '../nucleo/catalogo';
import { spritePoligono } from '../sprites';

export interface ViewportRender {
  ancho: number;
  alto: number;
  /** devicePixelRatio ya aplicado al tamaño físico del canvas; defecto 1 */
  dpr?: number;
}

export interface OpcionesRender {
  /** 'alta' agrega gradientes, relieve y sombras horneadas; defecto 'alta' */
  calidad?: 'alta' | 'baja';
  /** rotación de la escena en radianes (animaciones de los editores) */
  rotacion?: number;
  /**
   * Dibuja solo hasta el paso indicado inclusive (vista por capas del
   * pizzero, RF-P1). Sin definir, dibuja el plan completo.
   */
  hastaPaso?: number;
}

/** fracción del radio disponible que ocupa la masa (deja aire alrededor) */
const AJUSTE = 0.92;
/** radio interior (zona de toppings) relativo a la masa */
const R_INTERIOR = 0.88;

/**
 * Píxeles por unidad normalizada con que dibujarPlan encaja la masa en el
 * viewport. Los editores la usan para mapear el puntero a coordenadas de
 * receta (y sus overlays, para compartir la transformación).
 */
export function escalaEscena(
  base: Pick<PlanRender['base'], 'forma' | 'proporcion'>,
  viewport: ViewportRender,
): number {
  const alto = base.forma === 'circular' ? 1 : base.proporcion;
  return AJUSTE * Math.min(viewport.ancho / 2, viewport.alto / (2 * alto));
}

/**
 * Dibuja un plan de render sobre un contexto Canvas 2D. Limpia y pinta el
 * viewport completo; escala el espacio normalizado de la receta a píxeles.
 */
export function dibujarPlan(
  ctx: CanvasRenderingContext2D,
  plan: PlanRender,
  viewport: ViewportRender,
  op: OpcionesRender = {},
): void {
  const dpr = viewport.dpr ?? 1;
  const calidad = op.calidad !== 'baja';
  const escala = escalaEscena(plan.base, viewport);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, viewport.ancho, viewport.alto);
  ctx.translate(viewport.ancho / 2, viewport.alto / 2);
  ctx.rotate(op.rotacion ?? 0);
  ctx.scale(escala, escala);

  dibujarMasa(ctx, plan, calidad);

  ctx.save();
  trazarMascara(ctx, plan, R_INTERIOR);
  ctx.clip(); // los toppings no pisan la corteza

  const hasta =
    op.hastaPaso != null && plan.pasos.length > 0
      ? (plan.pasos[Math.min(op.hastaPaso, plan.pasos.length - 1)]?.hasta ?? -1)
      : plan.items.length - 1;
  for (let i = 0; i <= hasta; i++) {
    dibujarItem(ctx, plan, plan.items[i]!, escala, calidad);
  }
  ctx.restore();
}

/** Camino de la máscara (r = 1 es el borde de la masa) en el estado de transformación actual. */
function trazarMascara(ctx: CanvasRenderingContext2D, plan: PlanRender, r: number): void {
  const { forma, proporcion } = plan.base;
  ctx.beginPath();
  if (forma === 'circular') {
    ctx.arc(0, 0, r, 0, Math.PI * 2);
  } else {
    const margen = 1 - r;
    ctx.roundRect(-r, -(proporcion - margen), 2 * r, 2 * (proporcion - margen), 0.12);
  }
}

function dibujarMasa(ctx: CanvasRenderingContext2D, plan: PlanRender, calidad: boolean): void {
  const colorMasa = plan.base.color;

  if (calidad) {
    // sombra de apoyo
    const sombra = ctx.createRadialGradient(0.02, 0.05, 0.8, 0.02, 0.05, 1.06);
    sombra.addColorStop(0, 'rgba(0,0,0,0.28)');
    sombra.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sombra;
    ctx.beginPath();
    ctx.arc(0.02, 0.05, 1.06, 0, Math.PI * 2);
    ctx.fill();
  }

  // corteza
  if (calidad) {
    const corteza = ctx.createRadialGradient(-0.15, -0.2, 0.2, 0, 0, 1);
    corteza.addColorStop(0, '#E0B060');
    corteza.addColorStop(0.82, '#D3A24E');
    corteza.addColorStop(1, '#A8722E');
    ctx.fillStyle = corteza;
  } else {
    ctx.fillStyle = sombrear(colorMasa, 0.82);
  }
  trazarMascara(ctx, plan, 1);
  ctx.fill();

  // molde: aro metálico alrededor
  if (plan.base.estilo === 'molde') {
    ctx.strokeStyle = calidad ? '#8A8F98' : '#7A7F88';
    ctx.lineWidth = 0.045;
    trazarMascara(ctx, plan, 1.02);
    ctx.stroke();
  }

  // masa interior
  if (calidad) {
    const masa = ctx.createRadialGradient(-0.2, -0.25, 0.1, 0, 0, 0.9);
    masa.addColorStop(0, aclarar(colorMasa, 0.12));
    masa.addColorStop(1, colorMasa);
    ctx.fillStyle = masa;
  } else {
    ctx.fillStyle = colorMasa;
  }
  trazarMascara(ctx, plan, R_INTERIOR);
  ctx.fill();
}

function dibujarItem(
  ctx: CanvasRenderingContext2D,
  plan: PlanRender,
  item: ItemPlan,
  escala: number,
  calidad: boolean,
): void {
  if (item.p === 'disco') {
    if (calidad) {
      const g = ctx.createRadialGradient(0, 0, 0.1, 0, 0, R_INTERIOR);
      g.addColorStop(0, item.color);
      g.addColorStop(1, sombrear(item.color, 0.82));
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = item.color;
    }
    trazarMascara(ctx, plan, R_INTERIOR);
    ctx.fill();
  } else if (item.p === 'trazo') {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (item.puntos.length === 1) {
      const [x, y] = item.puntos[0]!;
      ctx.fillStyle = item.color;
      ctx.beginPath();
      ctx.arc(x, y, item.radio, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    if (calidad) {
      // pasada de profundidad: borde apenas más ancho y oscuro
      ctx.strokeStyle = sombrear(item.color, 0.8);
      ctx.lineWidth = item.radio * 2.15;
      trazarPolilinea(ctx, item.puntos);
      ctx.stroke();
    }
    ctx.strokeStyle = item.color;
    ctx.lineWidth = item.radio * 2;
    trazarPolilinea(ctx, item.puntos);
    ctx.stroke();
  } else {
    const px = Math.max(8, Math.round(item.escala * escala * 2));
    const img = spriteRaster(item.sprite, item.color, px, calidad);
    ctx.save();
    ctx.translate(item.xy[0], item.xy[1]);
    ctx.rotate(item.rot);
    const lado = (img.width * (item.escala * 2)) / (px * MARGEN_SPRITE);
    ctx.drawImage(img, -lado / 2, -lado / 2, lado, lado);
    ctx.restore();
  }
}

function trazarPolilinea(ctx: CanvasRenderingContext2D, puntos: [number, number][]): void {
  ctx.beginPath();
  puntos.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
}

// ---------------------------------------------------------------------------
// Cache de sprites: el polígono se rasteriza UNA vez por (sprite, color,
// tamaño, calidad) — con sombra horneada — y después es un drawImage.
// ---------------------------------------------------------------------------

/** factor de lienzo extra alrededor del sprite para la sombra horneada */
const MARGEN_SPRITE = 1.45;
const MAX_CACHE = 256;

type LienzoSprite = OffscreenCanvas | HTMLCanvasElement;
const cacheSprites = new Map<string, LienzoSprite>();

function crearLienzo(lado: number): LienzoSprite {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(lado, lado);
  const cv = document.createElement('canvas');
  cv.width = cv.height = lado;
  return cv;
}

function spriteRaster(sprite: SpriteId, color: string, px: number, calidad: boolean): LienzoSprite {
  const clave = `${sprite}|${color}|${px}|${calidad}`;
  const existente = cacheSprites.get(clave);
  if (existente) return existente;
  if (cacheSprites.size >= MAX_CACHE) cacheSprites.clear();

  const lado = Math.ceil(px * MARGEN_SPRITE);
  const cv = crearLienzo(lado);
  const c = cv.getContext('2d') as CanvasRenderingContext2D;
  const centro = lado / 2;
  const r = px / 2;
  const poly = spritePoligono(sprite, sprite);

  const pintar = (dx: number, dy: number, estilo: string, factor = 1) => {
    c.fillStyle = estilo;
    c.beginPath();
    poly.forEach(([x, y], i) => {
      const X = centro + dx + x * r * factor;
      const Y = centro + dy + y * r * factor;
      i === 0 ? c.moveTo(X, Y) : c.lineTo(X, Y);
    });
    c.closePath();
    c.fill();
  };

  if (calidad) {
    pintar(r * 0.16, r * 0.2, 'rgba(0,0,0,0.30)'); // sombra horneada
    pintar(0, 0, sombrear(color, 0.78)); // borde inferior
    pintar(-r * 0.06, -r * 0.08, color, 0.96); // cuerpo con luz
  } else {
    pintar(0, 0, color);
  }
  cacheSprites.set(clave, cv);
  return cv;
}

function sombrear(hex: string, factor: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * factor);
  const g = Math.round(((n >> 8) & 255) * factor);
  const b = Math.round((n & 255) * factor);
  return `rgb(${r},${g},${b})`;
}

function aclarar(hex: string, cuanto: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * (1 + cuanto)));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * (1 + cuanto)));
  const b = Math.min(255, Math.round((n & 255) * (1 + cuanto)));
  return `rgb(${r},${g},${b})`;
}
