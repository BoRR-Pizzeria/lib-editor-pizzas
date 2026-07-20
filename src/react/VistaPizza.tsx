// VistaPizza: solo lectura (clientes RF-C7, repartidores RF-R1). Si hay imagen
// de preview se muestra por defecto con toggle al render en vivo — la imagen
// es cache visual, la receta manda (RD-2).

import { useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import type { Catalogo } from '../nucleo/catalogo';
import { compilarPlan } from '../nucleo/plan';
import type { RecetaV3 } from '../nucleo/receta';
import { consumo } from '../nucleo/unidades';
import type { OpcionesRender } from '../render/canvas2d';
import { LienzoPizza } from './LienzoPizza';

export interface PropsVistaPizza {
  receta: RecetaV3;
  catalogo: Catalogo;
  /** cache visual opcional (RD-2): si está, se muestra por defecto */
  imagenUrl?: string;
  /** lista de ingredientes con cantidades (repartidores, RF-R1) */
  mostrarIngredientes?: boolean;
  etiqueta?: string;
  calidad?: OpcionesRender['calidad'];
  className?: string;
  style?: CSSProperties;
}

export function VistaPizza({
  receta,
  catalogo,
  imagenUrl,
  mostrarIngredientes,
  etiqueta = 'Pizza',
  calidad,
  className,
  style,
}: PropsVistaPizza) {
  const [verRender, setVerRender] = useState(!imagenUrl);
  const plan = useMemo(() => compilarPlan(receta, catalogo), [receta, catalogo]);
  const ingredientes = useMemo(
    () => (mostrarIngredientes ? consumo(receta, catalogo) : []),
    [mostrarIngredientes, receta, catalogo],
  );

  return (
    <figure
      className={className ? `ep-vista ${className}` : 'ep-vista'}
      style={{ margin: 0, ...style }}
    >
      {imagenUrl && !verRender ? (
        <img
          src={imagenUrl}
          alt={etiqueta}
          style={{ display: 'block', width: '100%', height: 'auto' }}
        />
      ) : (
        <LienzoPizza plan={plan} calidad={calidad} etiqueta={etiqueta} />
      )}
      {imagenUrl && (
        <button
          type="button"
          className="ep-alternar-render"
          aria-pressed={verRender}
          onClick={() => setVerRender((v) => !v)}
        >
          {verRender ? 'Ver foto' : 'Ver desde la receta'}
        </button>
      )}
      {mostrarIngredientes && (
        <figcaption>
          <ul className="ep-ingredientes" style={{ listStyle: 'none', margin: '0.5rem 0 0', padding: 0 }}>
            {ingredientes.map((item) => (
              <li key={item.ing} style={{ display: 'flex', justifyContent: 'space-between', gap: '1em' }}>
                <span>{catalogo.ingredientes[item.ing]?.nombre ?? item.ing}</span>
                <span>
                  {item.qty} {item.unidad}
                </span>
              </li>
            ))}
          </ul>
        </figcaption>
      )}
    </figure>
  );
}
