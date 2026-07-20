// Reducer puro de edición: los componentes React lo envuelven con useReducer;
// los fronts que persisten sesión serializan el estado por fuera. Testeable
// sin DOM y portable (arquitectura-libreria.md).
//
// Contrato: las acciones inválidas (ingrediente inexistente, quitar el horno)
// son no-op — devuelven el mismo estado; la UI decide qué avisar leyendo
// validarReceta. El reducer sí fuerza los invariantes duros: divisor de horno
// único y molde obligatorio al superar el umbral (RF-C5).

import {
  Catalogo,
  ConfigEditor,
  EstiloMasa,
  esDiscreto,
} from './catalogo';
import { Trazo, porcionesConsumidas } from './brocha';
import { distribuirPiezas, reubicarEnMascara } from './layout';
import { RecetaV3, indiceHorno, superaUmbralMolde } from './receta';

export interface EstadoEdicion {
  receta: RecetaV3;
  pasado: RecetaV3[];
  futuro: RecetaV3[];
}

const MAX_HISTORIA = 100;

export type AccionEdicion =
  /** modo simple: apila una porción como capa (discretos: distribución automática materializada) */
  | { tipo: 'agregarPorcion'; ing: string }
  /** modo avanzado, discretos: coloca una unidad donde tocó el cliente */
  | { tipo: 'colocarPieza'; ing: string; xy: [number, number] }
  /** modo avanzado, continuos: agrega un trazo de brocha */
  | { tipo: 'pintarTrazo'; ing: string; trazo: Trazo }
  | { tipo: 'quitarCapa'; indice: number }
  | { tipo: 'moverCapa'; de: number; a: number }
  /** pasa una capa al otro lado del divisor de horno (RF-C4) */
  | { tipo: 'alternarHorno'; indice: number }
  | { tipo: 'cambiarEstilo'; estilo: EstiloMasa }
  /** alterna simple/avanzado; las capas ya materializadas se conservan (RF-C1) */
  | { tipo: 'cambiarModo'; modo: RecetaV3['modo'] }
  /** cambia la masa; reubica lo que quede fuera de la máscara (RF-C5) */
  | { tipo: 'cambiarMasa'; masaId: string }
  | { tipo: 'deshacer' }
  | { tipo: 'rehacer' };

export interface ContextoEdicion {
  catalogo: Catalogo;
  config?: ConfigEditor;
}

export function crearEstado(receta: RecetaV3): EstadoEdicion {
  return { receta, pasado: [], futuro: [] };
}

export function reducir(
  estado: EstadoEdicion,
  accion: AccionEdicion,
  ctx: ContextoEdicion,
): EstadoEdicion {
  if (accion.tipo === 'deshacer') {
    const previa = estado.pasado[estado.pasado.length - 1];
    if (!previa) return estado;
    return {
      receta: previa,
      pasado: estado.pasado.slice(0, -1),
      futuro: [estado.receta, ...estado.futuro],
    };
  }
  if (accion.tipo === 'rehacer') {
    const [siguiente, ...resto] = estado.futuro;
    if (!siguiente) return estado;
    return {
      receta: siguiente,
      pasado: [...estado.pasado, estado.receta],
      futuro: resto,
    };
  }

  const receta = structuredClone(estado.receta);
  aplicar(receta, accion, ctx);

  // el molde se vuelve obligatorio al superar el umbral (la UI avisa el cambio)
  if (receta.base.estilo === 'piedra' && superaUmbralMolde(receta, ctx.catalogo, ctx.config)) {
    receta.base.estilo = 'molde';
  }

  if (JSON.stringify(receta) === JSON.stringify(estado.receta)) return estado; // no-op
  return {
    receta,
    pasado: [...estado.pasado.slice(-(MAX_HISTORIA - 1)), estado.receta],
    futuro: [],
  };
}

function aplicar(receta: RecetaV3, accion: AccionEdicion, ctx: ContextoEdicion): void {
  const horno = indiceHorno(receta);

  switch (accion.tipo) {
    case 'agregarPorcion': {
      const ing = ctx.catalogo.ingredientes[accion.ing];
      if (!ing || receta.capas.length >= 50) return;
      // por defecto lo nuevo se hornea: se inserta justo antes del divisor
      const anterior = receta.capas[horno - 1];
      if (esDiscreto(ing)) {
        const capasDelIng = receta.capas.filter(
          (c) => c.tipo === 'piezas' && c.ing === accion.ing,
        ).length;
        const posiciones = distribuirPiezas(
          ing.unidades_por_porcion!,
          receta.base,
          ing.render.distribucion,
          `${accion.ing}:${capasDelIng}`,
        );
        receta.capas.splice(horno, 0, { tipo: 'piezas', ing: accion.ing, posiciones });
      } else if (anterior && anterior.tipo === 'capa' && anterior.ing === accion.ing) {
        anterior.porciones += 1;
      } else {
        receta.capas.splice(horno, 0, { tipo: 'capa', ing: accion.ing, porciones: 1 });
      }
      return;
    }

    case 'colocarPieza': {
      const ing = ctx.catalogo.ingredientes[accion.ing];
      if (!ing || !esDiscreto(ing)) return;
      const anterior = receta.capas[horno - 1];
      if (anterior && anterior.tipo === 'piezas' && anterior.ing === accion.ing) {
        if (anterior.posiciones.length >= 400) return;
        anterior.posiciones.push(accion.xy);
      } else if (receta.capas.length < 50) {
        receta.capas.splice(horno, 0, { tipo: 'piezas', ing: accion.ing, posiciones: [accion.xy] });
      }
      return;
    }

    case 'pintarTrazo': {
      const ing = ctx.catalogo.ingredientes[accion.ing];
      const brocha = ing?.render.brocha;
      if (!ing || esDiscreto(ing) || !brocha) return;
      const anterior = receta.capas[horno - 1];
      if (anterior && anterior.tipo === 'pintada' && anterior.ing === accion.ing) {
        if (anterior.trazos.length >= 100) return;
        anterior.trazos.push(accion.trazo);
        anterior.porciones = Math.max(
          anterior.porciones,
          porcionesConsumidas(anterior.trazos, brocha, receta.base),
        );
      } else if (receta.capas.length < 50) {
        receta.capas.splice(horno, 0, {
          tipo: 'pintada',
          ing: accion.ing,
          porciones: porcionesConsumidas([accion.trazo], brocha, receta.base),
          trazos: [accion.trazo],
        });
      }
      return;
    }

    case 'quitarCapa': {
      const capa = receta.capas[accion.indice];
      if (!capa || capa.tipo === 'horno') return; // el divisor no se quita
      receta.capas.splice(accion.indice, 1);
      return;
    }

    case 'moverCapa': {
      const { de, a } = accion;
      if (de === a || !receta.capas[de] || a < 0 || a >= receta.capas.length) return;
      const [capa] = receta.capas.splice(de, 1);
      receta.capas.splice(a, 0, capa!);
      return;
    }

    case 'alternarHorno': {
      const capa = receta.capas[accion.indice];
      if (!capa || capa.tipo === 'horno') return;
      receta.capas.splice(accion.indice, 1);
      // al otro lado del divisor, pegada a él (el horno quedó desplazado tras el splice)
      const nuevoHorno = indiceHorno(receta);
      receta.capas.splice(accion.indice <= nuevoHorno ? nuevoHorno + 1 : nuevoHorno, 0, capa);
      return;
    }

    case 'cambiarEstilo': {
      // volver a piedra queda bloqueado si el umbral obliga al molde (RF-C5)
      if (
        accion.estilo === 'piedra' &&
        superaUmbralMolde(receta, ctx.catalogo, ctx.config)
      ) {
        return;
      }
      receta.base.estilo = accion.estilo;
      return;
    }

    case 'cambiarModo': {
      receta.modo = accion.modo;
      return;
    }

    case 'cambiarMasa': {
      const masa = ctx.catalogo.masas[accion.masaId];
      if (!masa) return;
      receta.base = {
        id: masa.id,
        forma: masa.forma,
        proporcion: masa.forma === 'circular' ? 1 : masa.proporcion,
        estilo: receta.base.estilo,
      };
      // reubicar lo que quedó fuera de la máscara nueva (la UI confirma antes)
      for (const capa of receta.capas) {
        if (capa.tipo === 'piezas') {
          capa.posiciones = capa.posiciones.map((xy) => reubicarEnMascara(receta.base, xy));
        } else if (capa.tipo === 'pintada') {
          for (const trazo of capa.trazos) {
            trazo.puntos = trazo.puntos.map((xy) => reubicarEnMascara(receta.base, xy));
          }
        }
      }
      return;
    }
  }
}
