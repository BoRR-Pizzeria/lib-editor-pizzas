// Renderer Canvas 2D — la decisión de arquitectura-libreria.md (2026-07-18).
// Función pura de (plan, ctx, viewport): no crea el canvas, no escucha eventos,
// no corre rAF; las animaciones se expresan como parámetros (`aparicion`,
// `rotacion`) y quien anima es el componente. Técnicas: sprites rasterizados
// una vez por tamaño (con sombra horneada), trazos como polilínea con caps
// redondos, texturas determinísticas por hash, nunca shadowBlur por frame.

import type { ItemPlan, PlanRender } from '../nucleo/plan';
import type { SpriteId } from '../nucleo/catalogo';
import { hash01 } from '../nucleo/layout';
import { spritePoligono } from '../sprites';

export interface ViewportRender {
  ancho: number;
  alto: number;
  /** devicePixelRatio ya aplicado al tamaño físico del canvas; defecto 1 */
  dpr?: number;
}

/**
 * Animación de colocación (RNF-2): los items desde `desde` (inclusive) se
 * dibujan "apareciendo" según `progreso` [0,1] — las piezas caen con rebote,
 * los trazos se pintan punto a punto y los discos hacen fade. El componente
 * corre el rAF y va subiendo `progreso`; el renderer solo interpreta.
 *
 * Dentro de una capa, las piezas no aparecen todas juntas: entran de a una en
 * barrido angular, con un patrón determinístico por capa — 360° horario,
 * antihorario, o alternando desde ambos lados (progresosAparicion).
 */
export interface AparicionRender {
  desde: number;
  /** último item animado, inclusive; defecto: hasta el final. Permite animar
   * inserciones en el medio del plan (el reducer inserta antes del horno). */
  hasta?: number;
  progreso: number;
}

export interface OpcionesRender {
  /** 'alta' agrega gradientes, texturas y sombras; defecto 'alta' */
  calidad?: 'alta' | 'baja';
  /** rotación de la escena en radianes (animaciones de los editores) */
  rotacion?: number;
  /**
   * Dibuja solo hasta el paso indicado inclusive (vista por capas del
   * pizzero, RF-P1). Sin definir, dibuja el plan completo.
   */
  hastaPaso?: number;
  aparicion?: AparicionRender;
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
 * Cantidad de items del plan que quedan visibles con un `hastaPaso` dado —
 * la misma cuenta que hace dibujarPlan. LienzoPizza la usa para detectar
 * cuántos items nuevos aparecieron y animarlos (RNF-2).
 */
export function itemsVisibles(plan: PlanRender, hastaPaso?: number): number {
  if (hastaPaso == null || plan.pasos.length === 0) return plan.items.length;
  return (plan.pasos[Math.min(hastaPaso, plan.pasos.length - 1)]?.hasta ?? -1) + 1;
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

  const hasta = itemsVisibles(plan, op.hastaPaso) - 1;
  const progresos = op.aparicion ? progresosAparicion(plan, op.aparicion, hasta) : null;
  for (let i = 0; i <= hasta; i++) {
    dibujarItem(ctx, plan, plan.items[i]!, escala, calidad, progresos ? progresos[i]! : 1);
  }

  if (calidad) dibujarVineta(ctx, plan);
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

/** Punto sobre el anillo de la corteza parametrizado por t ∈ [0,1) (ambas formas). */
function puntoBorde(plan: PlanRender, t: number, r: number): [number, number] {
  const { forma, proporcion } = plan.base;
  if (forma === 'circular') {
    const a = t * Math.PI * 2;
    return [Math.cos(a) * r, Math.sin(a) * r];
  }
  // rectangular: caminar el perímetro del rectángulo interior
  const w = 2 * r;
  const h = 2 * (proporcion - (1 - r));
  const per = 2 * (w + h);
  let d = t * per;
  if (d < w) return [-r + d, -(h / 2)];
  d -= w;
  if (d < h) return [r, -(h / 2) + d];
  d -= h;
  if (d < w) return [r - d, h / 2];
  d -= w;
  return [-r, h / 2 - d];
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
    corteza.addColorStop(0, '#E5B564');
    corteza.addColorStop(0.78, '#D3A24E');
    corteza.addColorStop(0.97, '#B07A32');
    corteza.addColorStop(1, '#95601F');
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
    if (calidad) {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 0.012;
      trazarMascara(ctx, plan, 1.035);
      ctx.stroke();
    }
  }

  if (calidad) {
    // burbujas y tostado de horno sobre la corteza: irregulares a propósito
    for (let i = 0; i < 17; i++) {
      const t = (i + hash01('borde', i) * 1.6) / 17;
      const [x, y] = puntoBorde(plan, t, 0.9 + hash01('borde-r', i) * 0.065);
      const radio = 0.012 + hash01('borde-tam', i) ** 2 * 0.05;
      ctx.fillStyle = `rgba(122, 74, 22, ${0.14 + hash01('borde-a', i) * 0.24})`;
      ctx.beginPath();
      ctx.ellipse(x, y, radio * (1 + hash01('borde-ex', i) * 0.8), radio, hash01('borde-rot', i) * Math.PI, 0, Math.PI * 2);
      ctx.fill();
      if (i % 2 === 0) {
        ctx.fillStyle = 'rgba(255, 226, 170, 0.3)';
        ctx.beginPath();
        ctx.arc(x - radio * 0.35, y - radio * 0.4, radio * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // motas quemadas chicas
    for (let i = 0; i < 9; i++) {
      const t = hash01('quemado', i);
      const [x, y] = puntoBorde(plan, t, 0.9 + hash01('quemado-r', i) * 0.07);
      ctx.fillStyle = `rgba(74, 40, 8, ${0.25 + hash01('quemado-a', i) * 0.2})`;
      ctx.beginPath();
      ctx.arc(x, y, 0.006 + hash01('quemado-t', i) * 0.012, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // masa interior
  if (calidad) {
    const masa = ctx.createRadialGradient(-0.2, -0.25, 0.1, 0, 0, 0.9);
    masa.addColorStop(0, aclarar(colorMasa, 0.14));
    masa.addColorStop(0.85, colorMasa);
    masa.addColorStop(1, sombrear(colorMasa, 0.88));
    ctx.fillStyle = masa;
  } else {
    ctx.fillStyle = colorMasa;
  }
  trazarMascara(ctx, plan, R_INTERIOR);
  ctx.fill();

  if (calidad) {
    // moteado de la masa: harina y poros, determinísticos
    ctx.save();
    trazarMascara(ctx, plan, R_INTERIOR);
    ctx.clip();
    const proporcion = plan.base.forma === 'circular' ? 1 : plan.base.proporcion;
    for (let i = 0; i < 46; i++) {
      const x = (hash01('poro-x', i) * 2 - 1) * 0.84;
      const y = (hash01('poro-y', i) * 2 - 1) * 0.84 * proporcion;
      const radio = 0.006 + hash01('poro-t', i) * 0.014;
      ctx.fillStyle =
        i % 3 === 0 ? 'rgba(255,246,224,0.5)' : `rgba(146, 100, 44, ${0.06 + hash01('poro-a', i) * 0.1})`;
      ctx.beginPath();
      ctx.arc(x, y, radio, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

/** Sombra interior contra la corteza: da profundidad al plato (solo calidad alta). */
function dibujarVineta(ctx: CanvasRenderingContext2D, plan: PlanRender): void {
  const vineta = ctx.createRadialGradient(0, 0, 0.55, 0, 0, R_INTERIOR);
  vineta.addColorStop(0, 'rgba(0,0,0,0)');
  vineta.addColorStop(0.82, 'rgba(0,0,0,0)');
  vineta.addColorStop(1, 'rgba(60, 30, 5, 0.28)');
  ctx.fillStyle = vineta;
  trazarMascara(ctx, plan, R_INTERIOR);
  ctx.fill();
}

/** easing cúbico de salida (esparcido del cucharón) */
function suaveSalida(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

/**
 * Cucharón esparciendo la capa (RNF-2): visto desde arriba — bol metálico con
 * el ingrediente adentro y mango de madera hacia afuera — recorriendo una
 * espiral que va justo detrás del borde del barrido radial.
 */
function dibujarCucharon(ctx: CanvasRenderingContext2D, color: string, p: number): void {
  const alpha = p < 0.12 ? p / 0.12 : p > 0.86 ? Math.max(0, (1 - p) / 0.14) : 1;
  if (alpha <= 0) return;
  const borde = suaveSalida(Math.min(1, p / 0.85));
  const angulo = -Math.PI / 2 + suaveSalida(p) * Math.PI * 3;
  const radio = Math.max(0.05, borde * R_INTERIOR - 0.14);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(Math.cos(angulo) * radio, Math.sin(angulo) * radio);
  ctx.rotate(angulo);

  // sombra del cucharón sobre la capa
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(0.03, 0.04, 0.15, 0.13, 0, 0, DOS_PI);
  ctx.fill();

  // mango de madera hacia afuera (+x apunta radialmente hacia el borde)
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#6E4218';
  ctx.lineWidth = 0.05;
  ctx.beginPath();
  ctx.moveTo(0.11, 0);
  ctx.lineTo(0.8, 0);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 0.014;
  ctx.beginPath();
  ctx.moveTo(0.14, -0.01);
  ctx.lineTo(0.76, -0.01);
  ctx.stroke();

  // bol metálico con el ingrediente adentro
  ctx.fillStyle = '#9A9FA8';
  ctx.beginPath();
  ctx.arc(0, 0, 0.13, 0, DOS_PI);
  ctx.fill();
  ctx.fillStyle = '#6F747D';
  ctx.beginPath();
  ctx.arc(0, 0, 0.115, 0, DOS_PI);
  ctx.fill();
  ctx.fillStyle = sombrear(color, 0.92);
  ctx.beginPath();
  ctx.arc(0, 0, 0.095, 0, DOS_PI);
  ctx.fill();
  ctx.fillStyle = aclarar(color, 0.08);
  ctx.beginPath();
  ctx.arc(-0.022, -0.026, 0.06, 0, DOS_PI);
  ctx.fill();

  ctx.restore();
  ctx.globalAlpha = 1;
}

// easing con rebote suave para la caída de piezas (juego casual, RNF-2)
function reboteSalida(t: number): number {
  const c1 = 1.25;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function acotar01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

const DOS_PI = Math.PI * 2;
const normalizarAngulo = (a: number) => ((a % DOS_PI) + DOS_PI) % DOS_PI;

/**
 * Progreso individual de cada item animado. Reparte el `progreso` global de la
 * capa entre sus piezas para que entren de a una: el orden es un barrido
 * angular con patrón determinístico por capa (horario, antihorario o alternado
 * desde ambos lados); los trazos de una capa pintada entran en secuencia.
 */
function progresosAparicion(plan: PlanRender, ap: AparicionRender, hasta: number): number[] {
  const P = acotar01(ap.progreso);
  const limite = Math.min(ap.hasta ?? hasta, hasta);
  const progresos: number[] = new Array(hasta + 1).fill(1);
  for (let i = ap.desde; i <= limite; i++) progresos[i] = P;

  plan.pasos.forEach((rango, idxPaso) => {
    const desde = Math.max(rango.desde, ap.desde);
    const fin = Math.min(rango.hasta, limite);
    if (fin < desde) return;

    const animados: number[] = [];
    for (let i = desde; i <= fin; i++) {
      if (plan.items[i]!.p !== 'disco') animados.push(i);
    }
    const n = animados.length;
    if (n <= 1) return;

    let orden = animados;
    const primero = plan.items[animados[0]!]!;
    if (primero.p === 'pieza') {
      // barrido angular; el patrón y el ángulo de arranque salen de un hash
      const arranque = hash01('aparicion-arranque', idxPaso) * DOS_PI;
      orden = [...animados].sort((a, b) => {
        const ia = plan.items[a]!;
        const ib = plan.items[b]!;
        const aa = ia.p === 'pieza' ? normalizarAngulo(Math.atan2(ia.xy[1], ia.xy[0]) - arranque) : 0;
        const ab = ib.p === 'pieza' ? normalizarAngulo(Math.atan2(ib.xy[1], ib.xy[0]) - arranque) : 0;
        return aa - ab;
      });
      const patron = hash01('aparicion-patron', idxPaso * 31 + n);
      if (patron < 0.33) {
        orden.reverse(); // antihorario
      } else if (patron < 0.66) {
        // alternado: avanza por ambos lados a la vez (media vuelta cada uno)
        const alternado: number[] = [];
        for (let k = 0; k < n; k++) {
          alternado.push(k % 2 === 0 ? orden[k >> 1]! : orden[n - 1 - (k >> 1)]!);
        }
        orden = alternado;
      }
    }

    // ventanas escalonadas: cada item ocupa una fracción del timeline de la capa
    const fraccion = n <= 3 ? 0.55 : Math.max(0.28, 0.72 - n * 0.035);
    const pasoT = (1 - fraccion) / (n - 1);
    orden.forEach((indice, k) => {
      progresos[indice] = acotar01((P - k * pasoT) / fraccion);
    });
  });

  return progresos;
}

function dibujarItem(
  ctx: CanvasRenderingContext2D,
  plan: PlanRender,
  item: ItemPlan,
  escala: number,
  calidad: boolean,
  progreso: number,
): void {
  if (progreso <= 0) return;

  if (item.p === 'disco') {
    // aparición: la capa no hace fade — se ESPARCE desde el centro siguiendo
    // al cucharón (barrido radial recortado por clip)
    const esparciendo = progreso < 1;
    if (esparciendo) {
      const alcance =
        plan.base.forma === 'circular'
          ? R_INTERIOR
          : Math.hypot(R_INTERIOR, plan.base.proporcion); // llegar a las esquinas
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, alcance * suaveSalida(Math.min(1, progreso / 0.85)), 0, DOS_PI);
      ctx.clip();
    }
    if (calidad) {
      const g = ctx.createRadialGradient(-0.1, -0.12, 0.1, 0, 0, R_INTERIOR);
      g.addColorStop(0, aclarar(item.color, 0.06));
      g.addColorStop(1, sombrear(item.color, 0.8));
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = item.color;
    }
    trazarMascara(ctx, plan, R_INTERIOR);
    ctx.fill();
    if (calidad) {
      // esparcido del cucharón: vetas finas concéntricas, sin extremos duros
      ctx.lineCap = 'round';
      const cx = (hash01(`veta:${item.color}`, 100) - 0.5) * 0.14;
      const cy = (hash01(`veta:${item.color}`, 101) - 0.5) * 0.14;
      for (let i = 0; i < 8; i++) {
        const r = 0.14 + (i / 8) * 0.62 + (hash01('veta-r', i) - 0.5) * 0.05;
        const desde = hash01(`veta:${item.color}`, i) * Math.PI * 2;
        const largo = Math.PI * (0.35 + hash01('veta-l', i) * 0.85);
        ctx.strokeStyle = i % 3 === 2 ? aclarar(item.color, 0.05) : sombrear(item.color, 0.88);
        ctx.lineWidth = 0.014 + hash01('veta-w', i) * 0.03;
        ctx.globalAlpha = 0.16 + hash01('veta-a', i) * 0.2;
        ctx.beginPath();
        ctx.arc(cx, cy, r, desde, desde + largo);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    if (esparciendo) {
      ctx.restore();
      if (calidad) dibujarCucharon(ctx, item.color, progreso);
    }
    ctx.globalAlpha = 1;
  } else if (item.p === 'trazo') {
    // aparición: el trazo se pinta punto a punto (se dibuja solo)
    const puntos =
      progreso < 1
        ? item.puntos.slice(0, Math.max(1, Math.ceil(item.puntos.length * progreso)))
        : item.puntos;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (puntos.length === 1) {
      const [x, y] = puntos[0]!;
      ctx.fillStyle = item.color;
      ctx.beginPath();
      ctx.arc(x, y, item.radio * (progreso < 1 ? reboteSalida(progreso) : 1), 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    if (calidad) {
      // pasada de profundidad: borde apenas más ancho y oscuro
      ctx.strokeStyle = sombrear(item.color, 0.78);
      ctx.lineWidth = item.radio * 2.2;
      trazarPolilinea(ctx, puntos);
      ctx.stroke();
    }
    ctx.strokeStyle = item.color;
    ctx.lineWidth = item.radio * 2;
    trazarPolilinea(ctx, puntos);
    ctx.stroke();
    if (calidad) {
      // veta fundida: núcleo más claro, apenas desplazado hacia la luz
      ctx.save();
      ctx.translate(-0.012, -0.016);
      ctx.strokeStyle = aclarar(item.color, 0.09);
      ctx.lineWidth = item.radio * 1.05;
      trazarPolilinea(ctx, puntos);
      ctx.stroke();
      ctx.restore();
      // gratinado: manchas doradas de horno a lo largo del trazo
      for (let i = 0; i < puntos.length; i++) {
        if (hash01(`gratin:${item.color}`, i) > 0.45) continue;
        const [x, y] = puntos[i]!;
        const dx = (hash01('gratin-x', i) - 0.5) * item.radio * 1.1;
        const dy = (hash01('gratin-y', i) - 0.5) * item.radio * 1.1;
        const r = item.radio * (0.16 + hash01('gratin-t', i) * 0.22);
        ctx.fillStyle = `rgba(214, 158, 80, ${0.22 + hash01('gratin-a', i) * 0.2})`;
        ctx.beginPath();
        ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else {
    const px = Math.max(8, Math.round(item.escala * escala * 2));
    const img = spriteRaster(item.sprite, item.color, px, calidad);
    ctx.save();
    ctx.translate(item.xy[0], item.xy[1]);
    ctx.rotate(item.rot);
    if (progreso < 1) {
      // la pieza cae: llega grande y se asienta con rebote
      const s = 1.6 - 0.6 * reboteSalida(progreso);
      ctx.scale(s, s);
      ctx.globalAlpha = acotar01(progreso * 2.5);
    }
    const lado = (img.width * (item.escala * 2)) / (px * MARGEN_SPRITE);
    ctx.drawImage(img, -lado / 2, -lado / 2, lado, lado);
    ctx.restore();
    ctx.globalAlpha = 1;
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
    pintar(0, 0, sombrear(color, 0.72)); // borde inferior
    pintar(-r * 0.06, -r * 0.08, color, 0.96); // cuerpo
    pintar(-r * 0.14, -r * 0.18, aclarar(color, 0.16), 0.62); // luz superior
  } else {
    pintar(0, 0, color);
  }
  cacheSprites.set(clave, cv);
  return cv;
}

function sombrear(hex: string, factor: number): string {
  const [r, g, b] = rgbDe(hex);
  return `rgb(${Math.round(r * factor)},${Math.round(g * factor)},${Math.round(b * factor)})`;
}

function aclarar(hex: string, cuanto: number): string {
  const [r, g, b] = rgbDe(hex);
  const f = (v: number) => Math.min(255, Math.round(v + (255 - v) * cuanto * 2.2));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}

function rgbDe(color: string): [number, number, number] {
  if (color.startsWith('#')) {
    const n = parseInt(color.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const m = color.match(/(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : [128, 128, 128];
}
