// Galería de estados del renderer: banco de iteración visual. Cada cuadro es
// dibujarPlan puro con parámetros fijos — sirve para exportar capturas y
// afinar el look sin clickear la app. `npm run demo` → /galeria.html

import '@fontsource-variable/inter';
import '@fontsource-variable/fraunces';
import { StrictMode, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { compilarPlan } from '../src/nucleo/plan';
import type { PlanRender } from '../src/nucleo/plan';
import type { RecetaV3 } from '../src/nucleo/receta';
import { dibujarPlan } from '../src/render/canvas2d';
import type { OpcionesRender } from '../src/render/canvas2d';
import { CATALOGO_DEMO, recetaDeMuestra } from './catalogo';

function recetaRectangular(): RecetaV3 {
  const receta = recetaDeMuestra();
  receta.base = { id: 'bandeja', forma: 'rectangular', proporcion: 0.66, estilo: 'molde' };
  return receta;
}

const PLAN_CIRCULAR = compilarPlan(recetaDeMuestra(), CATALOGO_DEMO);
const PLAN_RECT = compilarPlan(recetaRectangular(), CATALOGO_DEMO);

interface Cuadro {
  titulo: string;
  plan: PlanRender;
  op?: OpcionesRender;
}

const CUADROS: Cuadro[] = [
  { titulo: 'Circular · a la piedra · calidad alta', plan: PLAN_CIRCULAR },
  { titulo: 'Rectangular · al molde · calidad alta', plan: PLAN_RECT },
  { titulo: 'Calidad baja (gama baja / estación)', plan: PLAN_CIRCULAR, op: { calidad: 'baja' } },
  {
    titulo: 'Aparición de piezas — progreso 0.55',
    plan: PLAN_CIRCULAR,
    op: { aparicion: { desde: PLAN_CIRCULAR.pasos[2]!.desde, progreso: 0.55 } },
  },
  {
    titulo: 'Barrido angular de aceitunas — progreso 0.35 (unas puestas, una cayendo, otras faltan)',
    plan: PLAN_CIRCULAR,
    op: { hastaPaso: 3, aparicion: { desde: PLAN_CIRCULAR.pasos[3]!.desde, progreso: 0.35 } },
  },
  {
    titulo: 'Barrido angular de aceitunas — progreso 0.7',
    plan: PLAN_CIRCULAR,
    op: { hastaPaso: 3, aparicion: { desde: PLAN_CIRCULAR.pasos[3]!.desde, progreso: 0.7 } },
  },
  {
    titulo: 'Trazo pintándose — progreso 0.5',
    plan: PLAN_CIRCULAR,
    op: { hastaPaso: 1, aparicion: { desde: PLAN_CIRCULAR.pasos[1]!.desde, progreso: 0.5 } },
  },
  { titulo: 'VistaCapas: solo salsa (hastaPaso 0)', plan: PLAN_CIRCULAR, op: { hastaPaso: 0 } },
  {
    titulo: 'Cucharón esparciendo la salsa — progreso 0.35',
    plan: PLAN_CIRCULAR,
    op: { hastaPaso: 0, aparicion: { desde: 0, progreso: 0.35 } },
  },
  {
    titulo: 'Cucharón esparciendo la salsa — progreso 0.7',
    plan: PLAN_CIRCULAR,
    op: { hastaPaso: 0, aparicion: { desde: 0, progreso: 0.7 } },
  },
];

function Lamina({ cuadro }: { cuadro: Cuadro }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const ancho = 360;
    const alto = cuadro.plan.base.forma === 'circular' ? 360 : Math.round(360 * cuadro.plan.base.proporcion);
    canvas.width = ancho * dpr;
    canvas.height = alto * dpr;
    canvas.style.width = `${ancho}px`;
    canvas.style.height = `${alto}px`;
    dibujarPlan(canvas.getContext('2d')!, cuadro.plan, { ancho, alto, dpr }, cuadro.op);
  }, [cuadro]);
  return (
    <figure>
      <canvas ref={ref} />
      <figcaption>{cuadro.titulo}</figcaption>
    </figure>
  );
}

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <div className="galeria">
      <h1>🍕 Galería del renderer — banco de iteración visual</h1>
      {CUADROS.map((c) => (
        <Lamina key={c.titulo} cuadro={c} />
      ))}
    </div>
  </StrictMode>,
);
