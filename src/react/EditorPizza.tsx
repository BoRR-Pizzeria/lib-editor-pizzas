// EditorPizza: modo simple y avanzado sobre el reducer del núcleo (RF-C1/C2).
// El estado de la receta vive en `reducir` (useReducer); acá solo hay UI:
// paleta, lista de capas, precio en vivo y el gesto de brocha/pieza sobre un
// overlay propio — el gesto nunca repinta la escena (arquitectura-libreria.md).

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as PunteroReact } from 'react';
import {
  ESCALA_PIEZA_DEFECTO,
  esDiscreto,
} from '../nucleo/catalogo';
import type { Catalogo, ConfigEditor, IngredienteCatalogo } from '../nucleo/catalogo';
import { TOLERANCIA_BORDE, dentroDeMascara, reubicarEnMascara } from '../nucleo/layout';
import type { BaseGeom } from '../nucleo/layout';
import { crearEstado, reducir } from '../nucleo/edicion';
import type { AccionEdicion, EstadoEdicion } from '../nucleo/edicion';
import { compilarPlan } from '../nucleo/plan';
import { crearReceta, indiceHorno, superaUmbralMolde, validarReceta } from '../nucleo/receta';
import type { Capa, RecetaV3 } from '../nucleo/receta';
import { fraccionCubierta } from '../nucleo/brocha';
import { precio } from '../nucleo/unidades';
import type { PrecioReceta } from '../nucleo/unidades';
import { escalaEscena } from '../render/canvas2d';
import type { OpcionesRender, ViewportRender } from '../render/canvas2d';
import { spritePoligono } from '../sprites';
import type { SpriteId } from '../nucleo/catalogo';
import { BrochaInfo } from './BrochaInfo';
import { LienzoPizza } from './LienzoPizza';
import { puntoEscena } from './coords';
import { FUENTES, MARCA, RADIOS } from './tema';
import { usarLienzo } from './usarLienzo';

export interface PropsEditorPizza {
  catalogo: Catalogo;
  config?: ConfigEditor;
  /** defecto: receta vacía sobre la primera masa del catálogo */
  recetaInicial?: RecetaV3;
  /** se dispara con cada edición, con el precio ya recalculado (RF-C6) */
  alCambiar?: (receta: RecetaV3, precio: PrecioReceta) => void;
  /** si está, se muestra el botón Guardar; recibe la receta validada (RF-C3) */
  alGuardar?: (receta: RecetaV3) => void;
  /** confirmación al cambiar de masa cuando algo queda fuera de la máscara (RF-C5) */
  confirmarCambioMasa?: (mensaje: string) => boolean;
  formatearPrecio?: (cents: number) => string;
  calidad?: OpcionesRender['calidad'];
  className?: string;
  style?: CSSProperties;
}

const MAX_PUNTOS_TRAZO = 500;
const DURACION_POP_MS = 200;

interface Pop {
  xy: [number, number];
  radio: number;
  inicio: number;
}

const formatearDefecto = (cents: number) => `$ ${(cents / 100).toLocaleString('es-AR')}`;

const ahora = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

function detalleCapa(capa: Capa): string {
  switch (capa.tipo) {
    case 'capa':
      return `${capa.porciones} porc.`;
    case 'pintada':
      return `${capa.porciones} porc. pintadas`;
    case 'piezas':
      return `${capa.posiciones.length} u.`;
    case 'horno':
      return '';
  }
}

function trazarSprite(ctx: CanvasRenderingContext2D, sprite: SpriteId, escala: number): void {
  const poligono = spritePoligono(sprite, sprite);
  ctx.beginPath();
  poligono.forEach(([x, y], i) =>
    i === 0 ? ctx.moveTo(x * escala, y * escala) : ctx.lineTo(x * escala, y * escala),
  );
  ctx.closePath();
}

export function EditorPizza({
  catalogo,
  config,
  recetaInicial,
  alCambiar,
  alGuardar,
  confirmarCambioMasa,
  formatearPrecio = formatearDefecto,
  calidad,
  className,
  style,
}: PropsEditorPizza) {
  const [estado, dispatch] = useReducer(
    (e: EstadoEdicion, a: AccionEdicion) => reducir(e, a, { catalogo, config }),
    undefined,
    () => {
      if (recetaInicial) return crearEstado(recetaInicial);
      const primeraMasa = Object.values(catalogo.masas)[0];
      if (!primeraMasa) throw new Error('el catálogo no tiene masas');
      return crearEstado(crearReceta(primeraMasa));
    },
  );
  const { receta } = estado;
  const modo = receta.modo;

  const [ingActivo, setIngActivo] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const geom: BaseGeom = useMemo(
    () => ({ forma: receta.base.forma, proporcion: receta.base.proporcion }),
    [receta.base.forma, receta.base.proporcion],
  );
  const plan = useMemo(() => compilarPlan(receta, catalogo), [receta, catalogo]);
  const precioActual = useMemo(() => precio(receta, catalogo, config), [receta, catalogo, config]);
  const piedraBloqueada = useMemo(
    () => superaUmbralMolde(receta, catalogo, config),
    [receta, catalogo, config],
  );

  const ultimaAccionRef = useRef<AccionEdicion['tipo'] | null>(null);
  const despachar = useCallback((accion: AccionEdicion) => {
    ultimaAccionRef.current = accion.tipo;
    dispatch(accion);
  }, []);

  // presupuesto de brocha en vivo (RF-C2): fracción cubierta por la capa
  // pintada activa; durante el gesto se recalcula con el trazo en curso
  const [fraccionViva, setFraccionViva] = useState<number | null>(null);
  const capaPintadaActiva = useMemo(() => {
    if (!ingActivo) return null;
    const anterior = receta.capas[indiceHorno(receta) - 1];
    return anterior && anterior.tipo === 'pintada' && anterior.ing === ingActivo ? anterior : null;
  }, [receta, ingActivo]);

  // aviso cuando el umbral fuerza el molde (RF-C5) + notificación de cambios
  const recetaPreviaRef = useRef(receta);
  useEffect(() => {
    const previa = recetaPreviaRef.current;
    if (previa === receta) return;
    if (
      previa.base.estilo === 'piedra' &&
      receta.base.estilo === 'molde' &&
      ultimaAccionRef.current !== 'cambiarEstilo'
    ) {
      setAviso('La pizza superó el umbral de ingredientes: pasó a molde (a la piedra se rompería).');
    }
    recetaPreviaRef.current = receta;
    alCambiar?.(receta, precioActual);
  }, [receta, precioActual, alCambiar]);

  // ------------------------------------------------------------------ gesto
  const trazoRef = useRef<[number, number][] | null>(null);
  const cursorRef = useRef<[number, number] | null>(null);
  const popsRef = useRef<Pop[]>([]);
  const popEnCursoRef = useRef(false);

  const ingrediente = ingActivo ? catalogo.ingredientes[ingActivo] : undefined;

  const fraccionBase = useMemo(() => {
    if (modo !== 'avanzado' || !ingrediente || esDiscreto(ingrediente) || !ingrediente.render.brocha) {
      return null;
    }
    return fraccionCubierta(capaPintadaActiva?.trazos ?? [], geom);
  }, [modo, ingrediente, capaPintadaActiva, geom]);

  const medirGesto = useCallback(
    (trazo: [number, number][]) => {
      const brocha = ingrediente?.render.brocha;
      if (!brocha) return;
      const trazos = [...(capaPintadaActiva?.trazos ?? []), { radio: brocha.radio, puntos: trazo }];
      setFraccionViva(fraccionCubierta(trazos, geom));
    },
    [ingrediente, capaPintadaActiva, geom],
  );

  const dibujarOverlay = useCallback(
    (ctx: CanvasRenderingContext2D, viewport: ViewportRender) => {
      const dpr = viewport.dpr ?? 1;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, viewport.ancho, viewport.alto);
      const escala = escalaEscena(geom, viewport);
      if (!(escala > 0)) return;
      ctx.translate(viewport.ancho / 2, viewport.alto / 2);
      ctx.scale(escala, escala);

      const trazo = trazoRef.current;
      const brocha = ingrediente?.render.brocha;
      if (trazo && trazo.length > 0 && ingrediente && brocha) {
        ctx.globalAlpha = 0.85;
        if (trazo.length === 1) {
          ctx.fillStyle = ingrediente.render.color;
          ctx.beginPath();
          ctx.arc(trazo[0]![0], trazo[0]![1], brocha.radio, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeStyle = ingrediente.render.color;
          ctx.lineWidth = brocha.radio * 2;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          trazo.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      const cursor = cursorRef.current;
      if (cursor && ingrediente && modo === 'avanzado') {
        if (esDiscreto(ingrediente)) {
          // pieza fantasma bajo el cursor
          ctx.save();
          ctx.translate(cursor[0], cursor[1]);
          ctx.globalAlpha = 0.55;
          ctx.fillStyle = ingrediente.render.color;
          trazarSprite(ctx, ingrediente.render.sprite, ingrediente.render.escala ?? ESCALA_PIEZA_DEFECTO);
          ctx.fill();
          ctx.restore();
        } else if (brocha) {
          // cursor de brocha
          ctx.strokeStyle = 'rgba(255,255,255,0.9)';
          ctx.lineWidth = 0.008;
          ctx.beginPath();
          ctx.arc(cursor[0], cursor[1], brocha.radio, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // animación breve de colocación (RNF-2): anillo que se expande y apaga
      const t = ahora();
      popsRef.current = popsRef.current.filter((p) => t - p.inicio < DURACION_POP_MS);
      for (const pop of popsRef.current) {
        const avance = (t - pop.inicio) / DURACION_POP_MS;
        ctx.globalAlpha = 1 - avance;
        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.lineWidth = 0.01;
        ctx.beginPath();
        ctx.arc(pop.xy[0], pop.xy[1], pop.radio * (1 + avance), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    },
    [geom, ingrediente, modo],
  );
  const [overlayRef, repintarOverlay] = usarLienzo(dibujarOverlay);

  const lanzarPop = useCallback(
    (xy: [number, number], radio: number) => {
      popsRef.current.push({ xy, radio, inicio: ahora() });
      if (popEnCursoRef.current || typeof requestAnimationFrame === 'undefined') return;
      popEnCursoRef.current = true;
      const paso = () => {
        repintarOverlay();
        if (popsRef.current.length > 0) requestAnimationFrame(paso);
        else popEnCursoRef.current = false;
      };
      requestAnimationFrame(paso);
    },
    [repintarOverlay],
  );

  const puntoDe = useCallback(
    (e: PunteroReact<HTMLDivElement>): [number, number] | null =>
      puntoEscena(geom, (e.currentTarget as HTMLElement).getBoundingClientRect(), e.clientX, e.clientY),
    [geom],
  );

  const alBajarPuntero = (e: PunteroReact<HTMLDivElement>) => {
    if (modo !== 'avanzado' || !ingrediente || !ingActivo) return;
    const p = puntoDe(e);
    if (!p) return;
    if (esDiscreto(ingrediente)) {
      if (!dentroDeMascara(geom, p[0], p[1], TOLERANCIA_BORDE)) return;
      despachar({ tipo: 'colocarPieza', ing: ingActivo, xy: p });
      lanzarPop(p, ingrediente.render.escala ?? ESCALA_PIEZA_DEFECTO);
      return;
    }
    if (!ingrediente.render.brocha) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    trazoRef.current = [reubicarEnMascara(geom, p)];
    medirGesto(trazoRef.current);
    repintarOverlay();
  };

  const alMoverPuntero = (e: PunteroReact<HTMLDivElement>) => {
    const p = puntoDe(e);
    if (!p) return;
    cursorRef.current = p;
    const trazo = trazoRef.current;
    const radio = ingrediente?.render.brocha?.radio;
    if (trazo && radio) {
      const q = reubicarEnMascara(geom, p);
      const ultimo = trazo[trazo.length - 1]!;
      if (trazo.length < MAX_PUNTOS_TRAZO && Math.hypot(q[0] - ultimo[0], q[1] - ultimo[1]) >= radio / 4) {
        trazo.push(q);
        if (trazo.length % 2 === 0) medirGesto(trazo); // medidor vivo, cada 2 puntos
      }
    }
    repintarOverlay();
  };

  const terminarTrazo = () => {
    const trazo = trazoRef.current;
    trazoRef.current = null;
    setFraccionViva(null); // vuelve a la fracción de la receta ya comiteada
    const radio = ingrediente?.render.brocha?.radio;
    if (trazo && trazo.length > 0 && ingActivo && radio) {
      despachar({ tipo: 'pintarTrazo', ing: ingActivo, trazo: { radio, puntos: trazo } });
    }
    repintarOverlay();
  };

  const alSalirPuntero = () => {
    cursorRef.current = null;
    repintarOverlay();
  };

  // ------------------------------------------------------------- operaciones
  const elegirIngrediente = (ing: IngredienteCatalogo) => {
    setAviso(null);
    setFraccionViva(null);
    if (modo === 'simple' || (!esDiscreto(ing) && !ing.render.brocha)) {
      despachar({ tipo: 'agregarPorcion', ing: ing.id });
      return;
    }
    setIngActivo((activo) => (activo === ing.id ? null : ing.id));
  };

  const cambiarMasa = (masaId: string) => {
    const masa = catalogo.masas[masaId];
    if (!masa || masaId === receta.base.id) return;
    const nueva: BaseGeom = {
      forma: masa.forma,
      proporcion: masa.forma === 'circular' ? 1 : masa.proporcion,
    };
    const fuera = (xy: [number, number]) => !dentroDeMascara(nueva, xy[0], xy[1], TOLERANCIA_BORDE);
    const quedaAfuera = receta.capas.some((capa) =>
      capa.tipo === 'piezas'
        ? capa.posiciones.some(fuera)
        : capa.tipo === 'pintada'
          ? capa.trazos.some((t) => t.puntos.some(fuera))
          : false,
    );
    if (quedaAfuera) {
      const confirmar =
        confirmarCambioMasa ??
        ((mensaje: string) => (typeof window !== 'undefined' ? window.confirm(mensaje) : true));
      if (!confirmar('Al cambiar la masa, los ingredientes que queden afuera se reubicarán. ¿Continuar?')) {
        return;
      }
    }
    despachar({ tipo: 'cambiarMasa', masaId });
  };

  const guardar = () => {
    const validacion = validarReceta(receta, catalogo, config);
    if (!validacion.ok) {
      setAviso(validacion.errores[0]!);
      return;
    }
    alGuardar?.(receta);
  };

  // --------------------------------------------------------------------- UI
  const porCategoria = useMemo(() => {
    const grupos = new Map<string, IngredienteCatalogo[]>();
    for (const ing of Object.values(catalogo.ingredientes)) {
      const grupo = grupos.get(ing.categoria);
      if (grupo) grupo.push(ing);
      else grupos.set(ing.categoria, [ing]);
    }
    return [...grupos.entries()];
  }, [catalogo]);

  const filas = useMemo(
    () => receta.capas.map((capa, indice) => ({ capa, indice })).reverse(),
    [receta.capas],
  );

  const capasReales = receta.capas.filter((c) => c.tipo !== 'horno').length;
  const masas = Object.values(catalogo.masas);

  const botonCorto: CSSProperties = { minWidth: '2.2em', padding: '0.25em 0.4em' };

  return (
    <section
      className={className ? `ep-editor ${className}` : 'ep-editor'}
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: '1rem',
        alignItems: 'flex-start',
        fontFamily: FUENTES.cuerpo,
        ...style,
      }}
    >
      <div
        className="ep-zona"
        style={{
          flex: '1 1 300px',
          minWidth: '260px',
          touchAction: 'none',
          cursor: modo === 'avanzado' && ingActivo ? 'crosshair' : 'default',
        }}
        onPointerDown={alBajarPuntero}
        onPointerMove={alMoverPuntero}
        onPointerUp={terminarTrazo}
        onPointerCancel={terminarTrazo}
        onPointerLeave={alSalirPuntero}
      >
        <LienzoPizza
          plan={plan}
          calidad={calidad}
          etiqueta={`Pizza en edición: ${capasReales} capa${capasReales === 1 ? '' : 's'}`}
        >
          <canvas
            ref={overlayRef}
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              pointerEvents: 'none',
            }}
          />
        </LienzoPizza>
      </div>

      <div
        className="ep-controles"
        style={{ flex: '1 1 280px', minWidth: '240px', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}
      >
        <div className="ep-base" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          <select
            aria-label="Masa"
            value={receta.base.id}
            onChange={(e) => cambiarMasa(e.target.value)}
          >
            {masas.map((masa) => (
              <option key={masa.id} value={masa.id}>
                {masa.nombre}
              </option>
            ))}
          </select>
          <div role="group" aria-label="Estilo de masa" style={{ display: 'flex', gap: '0.25rem' }}>
            <button
              type="button"
              aria-pressed={receta.base.estilo === 'piedra'}
              disabled={piedraBloqueada}
              title={piedraBloqueada ? 'Superado el umbral de ingredientes, el molde es obligatorio' : undefined}
              onClick={() => despachar({ tipo: 'cambiarEstilo', estilo: 'piedra' })}
            >
              A la piedra
            </button>
            <button
              type="button"
              aria-pressed={receta.base.estilo === 'molde'}
              onClick={() => despachar({ tipo: 'cambiarEstilo', estilo: 'molde' })}
            >
              Al molde
            </button>
          </div>
          <div role="group" aria-label="Modo de edición" style={{ display: 'flex', gap: '0.25rem' }}>
            <button
              type="button"
              aria-pressed={modo === 'simple'}
              onClick={() => {
                setIngActivo(null);
                despachar({ tipo: 'cambiarModo', modo: 'simple' });
              }}
            >
              Simple
            </button>
            <button
              type="button"
              aria-pressed={modo === 'avanzado'}
              onClick={() => despachar({ tipo: 'cambiarModo', modo: 'avanzado' })}
            >
              Avanzado
            </button>
          </div>
        </div>

        {aviso && (
          <p
            role="status"
            className="ep-aviso"
            style={{
              margin: 0,
              padding: '0.5em 0.75em',
              borderRadius: RADIOS.sm,
              background: MARCA.cheese,
              color: MARCA.ink,
            }}
          >
            {aviso}{' '}
            <button type="button" aria-label="Cerrar aviso" onClick={() => setAviso(null)} style={botonCorto}>
              ✕
            </button>
          </p>
        )}

        <div className="ep-paleta">
          {porCategoria.map(([categoria, ingredientes]) => (
            <div key={categoria} className="ep-categoria" style={{ marginBottom: '0.5rem' }}>
              <p style={{ margin: '0 0 0.25rem', fontWeight: 600 }}>{categoria}</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                {ingredientes.map((ing) => (
                  <button
                    key={ing.id}
                    type="button"
                    className="ep-ingrediente"
                    aria-pressed={modo === 'avanzado' && ingActivo === ing.id}
                    onClick={() => elegirIngrediente(ing)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4em',
                      padding: '0.35em 0.6em',
                      borderRadius: '1em',
                      border:
                        modo === 'avanzado' && ingActivo === ing.id
                          ? `2px solid ${MARCA.tomate}`
                          : `1px solid ${MARCA.lineaFuerte}`,
                    }}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        width: '0.9em',
                        height: '0.9em',
                        borderRadius: '50%',
                        background: ing.render.color,
                        border: '1px solid #0003',
                      }}
                    />
                    {ing.nombre}
                    <small>{formatearPrecio(ing.precio_cents)}</small>
                  </button>
                ))}
              </div>
            </div>
          ))}
          {modo === 'avanzado' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              <p style={{ margin: 0, fontSize: '0.85em', opacity: 0.75 }}>
                {ingrediente
                  ? esDiscreto(ingrediente)
                    ? `Tocá la masa para colocar ${ingrediente.nombre}.`
                    : `Pintá sobre la masa con ${ingrediente.nombre}.`
                  : 'Elegí un ingrediente para pintarlo o colocarlo sobre la masa.'}
              </p>
              {ingrediente && !esDiscreto(ingrediente) && ingrediente.render.brocha && (
                <BrochaInfo
                  brocha={ingrediente.render.brocha}
                  fraccion={fraccionViva ?? fraccionBase}
                />
              )}
            </div>
          )}
        </div>

        <ol
          className="ep-capas"
          aria-label="Capas (de arriba hacia abajo)"
          style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '0.25rem' }}
        >
          {filas.map(({ capa, indice }) =>
            capa.tipo === 'horno' ? (
              <li
                key="horno"
                className="ep-horno"
                style={{ textAlign: 'center', fontSize: '0.8em', letterSpacing: '0.2em', color: MARCA.burnt }}
              >
                — HORNO —
              </li>
            ) : (
              <li
                key={`${indice}-${capa.ing}`}
                className="ep-capa"
                style={{ display: 'flex', alignItems: 'center', gap: '0.4em' }}
              >
                <span style={{ flex: 1 }}>
                  {catalogo.ingredientes[capa.ing]?.nombre ?? capa.ing}{' '}
                  <small>({detalleCapa(capa)})</small>
                </span>
                <button
                  type="button"
                  aria-label={`Subir ${catalogo.ingredientes[capa.ing]?.nombre ?? capa.ing}`}
                  disabled={indice >= receta.capas.length - 1}
                  onClick={() => despachar({ tipo: 'moverCapa', de: indice, a: indice + 1 })}
                  style={botonCorto}
                >
                  ▲
                </button>
                <button
                  type="button"
                  aria-label={`Bajar ${catalogo.ingredientes[capa.ing]?.nombre ?? capa.ing}`}
                  disabled={indice <= 0}
                  onClick={() => despachar({ tipo: 'moverCapa', de: indice, a: indice - 1 })}
                  style={botonCorto}
                >
                  ▼
                </button>
                <button
                  type="button"
                  aria-label={`Pasar ${catalogo.ingredientes[capa.ing]?.nombre ?? capa.ing} al otro lado del horno`}
                  onClick={() => despachar({ tipo: 'alternarHorno', indice })}
                  style={botonCorto}
                >
                  🔥
                </button>
                <button
                  type="button"
                  aria-label={`Quitar ${catalogo.ingredientes[capa.ing]?.nombre ?? capa.ing}`}
                  onClick={() => despachar({ tipo: 'quitarCapa', indice })}
                  style={botonCorto}
                >
                  ✕
                </button>
              </li>
            ),
          )}
        </ol>

        <div
          className="ep-barra"
          style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}
        >
          <p className="ep-precio" style={{ margin: 0, flex: 1, fontFamily: FUENTES.datos }}>
            <strong>{formatearPrecio(precioActual.total_cents)}</strong>
            {precioActual.sobreprecio_cents > 0 && (
              <small style={{ display: 'block', opacity: 0.75 }}>
                incluye {formatearPrecio(precioActual.sobreprecio_cents)} por modo avanzado
              </small>
            )}
          </p>
          <button
            type="button"
            aria-label="Deshacer"
            disabled={estado.pasado.length === 0}
            onClick={() => despachar({ tipo: 'deshacer' })}
          >
            ↩ Deshacer
          </button>
          <button
            type="button"
            aria-label="Rehacer"
            disabled={estado.futuro.length === 0}
            onClick={() => despachar({ tipo: 'rehacer' })}
          >
            ↪ Rehacer
          </button>
          {alGuardar && (
            <button type="button" onClick={guardar}>
              Guardar
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
