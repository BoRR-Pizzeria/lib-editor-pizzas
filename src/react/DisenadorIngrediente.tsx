// DisenadorIngrediente: el admin diseña el objeto `render` del ingrediente
// (RF-A3) con previsualización en vivo por el mismo motor que ven los clientes
// (compilarPlan + LienzoPizza). Controlado: el valor vive en `ingrediente.render`
// y cada ajuste sale por `alCambiar`; el ABM (nombre, porciones, precio) es de
// la app admin, acá solo se diseña la representación.

import { useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import { SPRITES, esDiscreto } from '../nucleo/catalogo';
import type {
  BrochaConfig,
  Catalogo,
  DistribucionConfig,
  Forma,
  IngredienteCatalogo,
  RenderConfig,
} from '../nucleo/catalogo';
import { barridoUniforme, fraccionCubierta } from '../nucleo/brocha';
import { distribuirPiezas } from '../nucleo/layout';
import type { BaseGeom } from '../nucleo/layout';
import { compilarPlan } from '../nucleo/plan';
import type { RecetaV3 } from '../nucleo/receta';
import type { OpcionesRender } from '../render/canvas2d';
import { BrochaInfo } from './BrochaInfo';
import { LienzoPizza } from './LienzoPizza';

export interface PropsDisenadorIngrediente {
  ingrediente: IngredienteCatalogo;
  /** cada ajuste emite el objeto `render` completo (en vivo) */
  alCambiar: (render: RenderConfig) => void;
  calidad?: OpcionesRender['calidad'];
  className?: string;
  style?: CSSProperties;
}

const BROCHA_DEFECTO: BrochaConfig = { radio: 0.12, cobertura_por_porcion: 0.9 };
const DISTRIBUCION_DEFECTO: DistribucionConfig = { separacion_piezas: 0.15, separacion_centro: 0 };
const PROPORCION_PREVIEW = 0.66;

export function DisenadorIngrediente({
  ingrediente,
  alCambiar,
  calidad,
  className,
  style,
}: PropsDisenadorIngrediente) {
  const discreto = esDiscreto(ingrediente);
  const render = ingrediente.render;
  const brocha = render.brocha ?? BROCHA_DEFECTO;
  const distribucion = render.distribucion ?? DISTRIBUCION_DEFECTO;

  const [forma, setForma] = useState<Forma>('circular');
  const geom: BaseGeom = useMemo(
    () => ({ forma, proporcion: forma === 'circular' ? 1 : PROPORCION_PREVIEW }),
    [forma],
  );

  const cambiar = (parche: Partial<RenderConfig>) => alCambiar({ ...render, ...parche });

  // receta sintética de una porción: cómo se ve la capa del modo simple (RF-C1)
  const { plan, cobertura } = useMemo(() => {
    const catalogo: Catalogo = {
      ingredientes: { [ingrediente.id]: { ...ingrediente, render } },
      masas: {
        preview: {
          id: 'preview',
          nombre: 'Preview',
          forma,
          proporcion: geom.proporcion,
          precio_cents: 0,
        },
      },
    };
    let capa: RecetaV3['capas'][number];
    let fraccion: number | null = null;
    if (discreto) {
      capa = {
        tipo: 'piezas',
        ing: ingrediente.id,
        posiciones: distribuirPiezas(
          ingrediente.unidades_por_porcion ?? 6,
          geom,
          render.distribucion,
          ingrediente.id,
        ),
      };
    } else if (render.brocha) {
      const trazos = barridoUniforme(geom, render.brocha);
      fraccion = fraccionCubierta(trazos, geom);
      capa = { tipo: 'pintada', ing: ingrediente.id, porciones: 1, trazos };
    } else {
      capa = { tipo: 'capa', ing: ingrediente.id, porciones: 1 };
    }
    const receta: RecetaV3 = {
      version: 3,
      modo: 'simple',
      base: { id: 'preview', forma, proporcion: geom.proporcion, estilo: 'piedra' },
      capas: [capa, { tipo: 'horno' }],
    };
    return { plan: compilarPlan(receta, catalogo), cobertura: fraccion };
  }, [ingrediente, render, discreto, forma, geom]);

  const control: CSSProperties = { display: 'flex', flexDirection: 'column', gap: '0.2rem' };

  return (
    <section
      className={className ? `ep-disenador ${className}` : 'ep-disenador'}
      style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'flex-start', ...style }}
    >
      <div style={{ flex: '1 1 280px', minWidth: '240px' }}>
        <LienzoPizza
          plan={plan}
          calidad={calidad}
          etiqueta={`Previsualización de ${ingrediente.nombre}: una porción en modo simple`}
        />
        <div role="group" aria-label="Forma de la masa de prueba" style={{ display: 'flex', gap: '0.25rem', marginTop: '0.5rem' }}>
          <button type="button" aria-pressed={forma === 'circular'} onClick={() => setForma('circular')}>
            Circular
          </button>
          <button type="button" aria-pressed={forma === 'rectangular'} onClick={() => setForma('rectangular')}>
            Rectangular
          </button>
        </div>
        {cobertura != null && (
          <>
            <BrochaInfo brocha={brocha} fraccion={cobertura} style={{ marginTop: '0.5rem' }} />
            <p style={{ margin: '0.4rem 0 0', fontSize: '0.85em', opacity: 0.75 }}>
              El barrido de una porción (modo simple) cubre el {Math.round(cobertura * 100)}% de la
              masa
              {cobertura > brocha.cobertura_por_porcion + 1e-9 &&
                ' — supera el presupuesto configurado por porción'}
              .
            </p>
          </>
        )}
      </div>

      <div
        className="ep-disenador-controles"
        style={{ flex: '1 1 260px', minWidth: '240px', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}
      >
        <label style={control}>
          Color
          <input
            type="color"
            value={render.color}
            onChange={(e) => cambiar({ color: e.target.value })}
          />
        </label>

        <label style={control}>
          Forma de la pieza (sprite)
          <select value={render.sprite} onChange={(e) => cambiar({ sprite: e.target.value as RenderConfig['sprite'] })}>
            {SPRITES.map((sprite) => (
              <option key={sprite} value={sprite}>
                {sprite}
              </option>
            ))}
          </select>
        </label>

        {discreto ? (
          <>
            <label style={control}>
              Tamaño de la pieza ({(render.escala ?? 0.1).toFixed(3)})
              <input
                type="range"
                min={0.02}
                max={0.3}
                step={0.005}
                value={render.escala ?? 0.1}
                onChange={(e) => cambiar({ escala: Number(e.target.value) })}
              />
            </label>
            <label style={control}>
              Separación entre piezas ({distribucion.separacion_piezas.toFixed(2)})
              <input
                type="range"
                min={0}
                max={0.5}
                step={0.01}
                value={distribucion.separacion_piezas}
                onChange={(e) =>
                  cambiar({ distribucion: { ...distribucion, separacion_piezas: Number(e.target.value) } })
                }
              />
            </label>
            <label style={control}>
              Separación del centro ({distribucion.separacion_centro.toFixed(2)})
              <input
                type="range"
                min={0}
                max={0.8}
                step={0.01}
                value={distribucion.separacion_centro}
                onChange={(e) =>
                  cambiar({ distribucion: { ...distribucion, separacion_centro: Number(e.target.value) } })
                }
              />
            </label>
            <p style={{ margin: 0, fontSize: '0.85em', opacity: 0.75 }}>
              La previsualización distribuye {ingrediente.unidades_por_porcion ?? 6} unidades (una
              porción) con la separación configurada — igual que el modo simple del cliente.
            </p>
          </>
        ) : (
          <>
            <label style={control}>
              Radio de la brocha ({brocha.radio.toFixed(3)})
              <input
                type="range"
                min={0.02}
                max={0.4}
                step={0.005}
                value={brocha.radio}
                onChange={(e) => cambiar({ brocha: { ...brocha, radio: Number(e.target.value) } })}
              />
            </label>
            <label style={control}>
              Cobertura por porción ({Math.round(brocha.cobertura_por_porcion * 100)}%)
              <input
                type="range"
                min={0.05}
                max={1}
                step={0.05}
                value={brocha.cobertura_por_porcion}
                onChange={(e) =>
                  cambiar({ brocha: { ...brocha, cobertura_por_porcion: Number(e.target.value) } })
                }
              />
            </label>
            <p style={{ margin: 0, fontSize: '0.85em', opacity: 0.75 }}>
              La misma brocha pinta en modo avanzado y barre uniforme la capa del modo simple
              (RF-A3): no se diseñan por separado.
            </p>
          </>
        )}
      </div>
    </section>
  );
}
