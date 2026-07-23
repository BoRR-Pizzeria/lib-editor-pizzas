// VistaCapas: reproducción capa por capa para el pizzero (RF-P1/P3), leyendo
// la recipe_snapshot. Controlada: `pasoActual` entra por prop y el transporte
// (pedal, botones, wrapper de la estación ESP32) es problema de quien la monta
// (RF-P2). Alto contraste y tipografía grande para mesada 16:9 (RF-P4).

import { useMemo } from 'react';
import type { CSSProperties } from 'react';
import type { Catalogo } from '../nucleo/catalogo';
import { compilarPlan, pasosReceta } from '../nucleo/plan';
import type { RecetaV3 } from '../nucleo/receta';
import type { OpcionesRender } from '../render/canvas2d';
import { LienzoPizza } from './LienzoPizza';
import { FUENTES, MARCA, MARCA_FORNO, RADIOS } from './tema';

export interface PropsVistaCapas {
  receta: RecetaV3;
  catalogo: Catalogo;
  /** 0 = solo la masa; n = n capas visibles. Se recorta a los límites. */
  pasoActual: number;
  /** si está, se muestran botones Anterior/Siguiente (además del pedal) */
  alCambiarPaso?: (paso: number) => void;
  calidad?: OpcionesRender['calidad'];
  className?: string;
  style?: CSSProperties;
}

function instruccionCapa(receta: RecetaV3, catalogo: Catalogo, indicePaso: number): string {
  const paso = pasosReceta(receta)[indicePaso];
  if (!paso) return '';
  const nombre = catalogo.ingredientes[paso.capa.ing]?.nombre ?? paso.capa.ing;
  switch (paso.capa.tipo) {
    case 'capa':
      return `${nombre}: ${paso.capa.porciones} porción${paso.capa.porciones === 1 ? '' : 'es'}, cobertura completa`;
    case 'pintada':
      return `${nombre}: ${paso.capa.porciones} porción${paso.capa.porciones === 1 ? '' : 'es'}, donde marca el dibujo`;
    case 'piezas':
      return `${nombre}: ${paso.capa.posiciones.length} unidad${paso.capa.posiciones.length === 1 ? '' : 'es'}, en las posiciones marcadas`;
  }
}

export function VistaCapas({
  receta,
  catalogo,
  pasoActual,
  alCambiarPaso,
  calidad,
  className,
  style,
}: PropsVistaCapas) {
  const plan = useMemo(() => compilarPlan(receta, catalogo), [receta, catalogo]);
  const pasos = useMemo(() => pasosReceta(receta), [receta]);

  const total = pasos.length;
  const paso = Math.max(0, Math.min(pasoActual, total));
  const actual = paso > 0 ? pasos[paso - 1] : undefined;
  const sacarDelHorno = actual != null && !actual.preHorno && (paso === 1 || pasos[paso - 2]!.preHorno);
  const masa = catalogo.masas[receta.base.id];

  return (
    <section
      className={className ? `ep-capas-vista ${className}` : 'ep-capas-vista'}
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: '1.5rem',
        alignItems: 'center',
        background: MARCA_FORNO.cream,
        color: MARCA_FORNO.ink,
        fontFamily: FUENTES.cuerpo,
        padding: '1.5rem',
        borderRadius: RADIOS.lg,
        ...style,
      }}
    >
      <div style={{ flex: '1 1 300px', minWidth: '260px' }}>
        <LienzoPizza
          plan={plan}
          calidad={calidad}
          hastaPaso={paso - 1}
          etiqueta={`Pizza en armado: paso ${paso} de ${total}`}
        />
      </div>

      <div style={{ flex: '1 1 320px', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        <p className="ep-progreso" style={{ margin: 0, fontSize: 'clamp(1rem, 2.5vw, 1.4rem)', opacity: 0.8 }}>
          Paso {paso} de {total}
        </p>

        {actual && (
          <p
            className="ep-etapa"
            style={{
              margin: 0,
              fontSize: 'clamp(0.9rem, 2vw, 1.2rem)',
              fontWeight: 700,
              letterSpacing: '0.15em',
              color: actual.preHorno ? MARCA_FORNO.albahaca : MARCA.cheese,
            }}
          >
            {actual.preHorno ? 'AL HORNO' : 'DESPUÉS DEL HORNO'}
          </p>
        )}
        {sacarDelHorno && (
          <p
            role="status"
            className="ep-sacar-horno"
            style={{
              margin: 0,
              padding: '0.4em 0.7em',
              borderRadius: RADIOS.sm,
              background: MARCA.mostaza,
              color: MARCA.ink,
              fontSize: 'clamp(1rem, 2.5vw, 1.4rem)',
              fontWeight: 700,
            }}
          >
            ⚠ Sacar la pizza del horno antes de esta capa
          </p>
        )}

        <p className="ep-instruccion" style={{ margin: 0, fontSize: 'clamp(1.5rem, 4.5vw, 2.6rem)', fontWeight: 700 }}>
          {paso === 0
            ? `Preparar la masa: ${masa?.nombre ?? receta.base.id} ${
                receta.base.estilo === 'molde' ? 'al molde' : 'a la piedra'
              }`
            : instruccionCapa(receta, catalogo, paso - 1)}
        </p>

        {paso === total && (
          <p className="ep-completa" style={{ margin: 0, fontSize: 'clamp(1.1rem, 3vw, 1.6rem)', color: MARCA_FORNO.albahaca }}>
            ✔ Pizza completa
          </p>
        )}

        {alCambiarPaso && (
          <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
            <button
              type="button"
              disabled={paso <= 0}
              onClick={() => alCambiarPaso(paso - 1)}
              style={{ flex: 1, fontSize: 'clamp(1rem, 2.5vw, 1.5rem)', padding: '0.6em' }}
            >
              ← Anterior
            </button>
            <button
              type="button"
              disabled={paso >= total}
              onClick={() => alCambiarPaso(paso + 1)}
              style={{ flex: 2, fontSize: 'clamp(1rem, 2.5vw, 1.5rem)', padding: '0.6em' }}
            >
              Siguiente →
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
