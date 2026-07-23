// Demo interactiva de la librería: las cuatro variantes reales, cableadas
// entre sí como en producción — lo que el admin diseña cambia el catálogo que
// ve el editor; lo que el cliente guarda lo reproducen pizzeros y repartidores.
// Correr con `npm run demo`. No es parte del paquete publicado.

import '@fontsource-variable/inter';
import '@fontsource-variable/fraunces';
import '@fontsource-variable/fraunces/full-italic.css';
import '@fontsource-variable/jetbrains-mono';
import { StrictMode, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { Catalogo, RenderConfig } from '../src/nucleo/catalogo';
import type { RecetaV3 } from '../src/nucleo/receta';
import type { PrecioReceta } from '../src/nucleo/unidades';
import { pasosReceta } from '../src/nucleo/plan';
import {
  DisenadorIngrediente,
  EditorPizza,
  VistaCapas,
  VistaPizza,
  usePedal,
} from '../src/react';
import { CATALOGO_DEMO, CONFIG_DEMO, recetaDeMuestra } from './catalogo';

type Pestania = 'clientes' | 'pizzeros' | 'repartidores' | 'admin';

const PESTANIAS: { id: Pestania; titulo: string; detalle: string }[] = [
  { id: 'clientes', titulo: '🧑‍🍳 Clientes', detalle: 'EditorPizza — modo simple y avanzado' },
  { id: 'pizzeros', titulo: '🔥 Pizzeros', detalle: 'VistaCapas + usePedal — estación de armado' },
  { id: 'repartidores', titulo: '🛵 Repartidores', detalle: 'VistaPizza — verificación solo lectura' },
  { id: 'admin', titulo: '⚙️ Admin', detalle: 'DisenadorIngrediente — diseño con preview en vivo' },
];

function App() {
  const [pestania, setPestania] = useState<Pestania>('clientes');
  const [catalogo, setCatalogo] = useState<Catalogo>(CATALOGO_DEMO);
  const [guardada, setGuardada] = useState<RecetaV3>(recetaDeMuestra);
  const [esDeMuestra, setEsDeMuestra] = useState(true);
  const [precio, setPrecio] = useState<PrecioReceta | null>(null);
  // el editor arranca con la pizza de muestra: primer pantallazo rico
  const [recetaInicial] = useState(recetaDeMuestra);

  return (
    <div className="app">
      <header>
        <h1>
          <span className="wordmark">
            BoRR<span className="dot" aria-hidden="true" />
          </span>
          <span className="subtitulo">editor de pizzas — demo de componentes</span>
        </h1>
        <p>
          Un solo paquete, cuatro usos sobre el mismo dato (la receta v3). La pizza{' '}
          {esDeMuestra ? 'de muestra' : 'que guardaste en Clientes'} es la que ven
          Pizzeros y Repartidores.
        </p>
      </header>

      <nav className="pestanias" role="tablist">
        {PESTANIAS.map((p) => (
          <button
            key={p.id}
            role="tab"
            aria-selected={pestania === p.id}
            className={pestania === p.id ? 'activa' : ''}
            onClick={() => setPestania(p.id)}
          >
            <strong>{p.titulo}</strong>
            <span>{p.detalle}</span>
          </button>
        ))}
      </nav>

      {pestania === 'clientes' && (
        <section>
          <EditorPizza
            catalogo={catalogo}
            config={CONFIG_DEMO}
            recetaInicial={recetaInicial}
            alCambiar={(_, p) => setPrecio(p)}
            alGuardar={(receta) => {
              setGuardada(receta);
              setEsDeMuestra(false);
            }}
            confirmarCambioMasa={(mensaje) => window.confirm(mensaje)}
          />
          {precio && (
            <p className="nota">
              Recalculado por el núcleo en cada edición (los BFF repiten este cálculo
              server-side): subtotal {formatear(precio.subtotal_cents)}
              {precio.sobreprecio_cents > 0 && (
                <> + sobreprecio avanzado {formatear(precio.sobreprecio_cents)}</>
              )}{' '}
              = <strong>{formatear(precio.total_cents)}</strong>
            </p>
          )}
        </section>
      )}

      {pestania === 'pizzeros' && (
        <PanelPizzeros receta={guardada} catalogo={catalogo} />
      )}

      {pestania === 'repartidores' && (
        <section className="angosta">
          <VistaPizza
            receta={guardada}
            catalogo={catalogo}
            mostrarIngredientes
            etiqueta={esDeMuestra ? 'Pizza de muestra' : 'Pizza del pedido'}
          />
        </section>
      )}

      {pestania === 'admin' && (
        <PanelAdmin catalogo={catalogo} alCambiarCatalogo={setCatalogo} />
      )}
    </div>
  );
}

/** Estación de armado: vista controlada + pedal (Espacio/→ avanza, ← retrocede). */
function PanelPizzeros({ receta, catalogo }: { receta: RecetaV3; catalogo: Catalogo }) {
  const total = pasosReceta(receta).length;
  const [paso, setPaso] = useState(0);
  usePedal({
    alAvanzar: () => setPaso((p) => Math.min(p + 1, total)),
    alRetroceder: () => setPaso((p) => Math.max(p - 1, 0)),
  });
  return (
    <section>
      <VistaCapas receta={receta} catalogo={catalogo} pasoActual={paso} alCambiarPaso={setPaso} />
      <p className="nota">
        El pedal no asume dispositivo (RF-P2): acá lo emula el teclado — <kbd>Espacio</kbd> o{' '}
        <kbd>→</kbd> avanza, <kbd>←</kbd> retrocede. La estación ESP32 despacha los mismos
        eventos (<code>pedal:avanzar</code> / <code>pedal:retroceder</code>).
      </p>
    </section>
  );
}

/** Admin: el objeto `render` editado impacta el catálogo compartido en vivo. */
function PanelAdmin({
  catalogo,
  alCambiarCatalogo,
}: {
  catalogo: Catalogo;
  alCambiarCatalogo: (c: Catalogo) => void;
}) {
  const ids = useMemo(() => Object.keys(catalogo.ingredientes), [catalogo]);
  const [id, setId] = useState(ids[0] ?? '');
  const ingrediente = catalogo.ingredientes[id];

  const aplicar = (render: RenderConfig) =>
    alCambiarCatalogo({
      ...catalogo,
      ingredientes: {
        ...catalogo.ingredientes,
        [id]: { ...catalogo.ingredientes[id]!, render },
      },
    });

  return (
    <section>
      <label className="selector">
        Ingrediente{' '}
        <select value={id} onChange={(e) => setId(e.target.value)}>
          {ids.map((i) => (
            <option key={i} value={i}>
              {catalogo.ingredientes[i]!.nombre}
            </option>
          ))}
        </select>
      </label>
      {ingrediente && (
        <DisenadorIngrediente key={id} ingrediente={ingrediente} alCambiar={aplicar} />
      )}
      <p className="nota">
        Mismo motor que ven los clientes (RF-A3): guardá acá y volvé a la pestaña Clientes —
        el catálogo cambió en vivo.
      </p>
    </section>
  );
}

const formatear = (cents: number) => `$ ${(cents / 100).toLocaleString('es-AR')}`;

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
