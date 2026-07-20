import { describe, expect, it } from 'vitest';
import { crearEstado, reducir } from '../src/nucleo/edicion';
import type { ContextoEdicion, EstadoEdicion, AccionEdicion } from '../src/nucleo/edicion';
import { crearReceta, indiceHorno, validarReceta } from '../src/nucleo/receta';
import { precio } from '../src/nucleo/unidades';
import { CATALOGO, CONFIG } from './fixtures';

const CTX: ContextoEdicion = { catalogo: CATALOGO, config: CONFIG };

function estadoInicial(): EstadoEdicion {
  return crearEstado(crearReceta(CATALOGO.masas['masa-madre']!));
}

function despachar(estado: EstadoEdicion, ...acciones: AccionEdicion[]): EstadoEdicion {
  return acciones.reduce((e, a) => reducir(e, a, CTX), estado);
}

describe('agregarPorcion', () => {
  it('continuo: crea la capa y una segunda porción se apila en la misma capa', () => {
    const e = despachar(
      estadoInicial(),
      { tipo: 'agregarPorcion', ing: 'salsa' },
      { tipo: 'agregarPorcion', ing: 'salsa' },
    );
    expect(e.receta.capas[0]).toEqual({ tipo: 'capa', ing: 'salsa', porciones: 2 });
    expect(indiceHorno(e.receta)).toBe(1); // lo nuevo se inserta antes del divisor
  });

  it('discreto: materializa la distribución automática (RF-C1/C3)', () => {
    const e = despachar(estadoInicial(), { tipo: 'agregarPorcion', ing: 'champi' });
    const capa = e.receta.capas[0];
    if (capa?.tipo !== 'piezas') throw new Error('se esperaba capa de piezas');
    expect(capa.posiciones).toHaveLength(4); // unidades_por_porcion
    // determinístico: repetir la edición da las mismas posiciones
    const e2 = despachar(estadoInicial(), { tipo: 'agregarPorcion', ing: 'champi' });
    expect(e2.receta).toEqual(e.receta);
    expect(validarReceta(e.receta, CATALOGO, CONFIG).ok).toBe(true);
  });

  it('ingrediente desconocido es no-op', () => {
    const antes = estadoInicial();
    expect(reducir(antes, { tipo: 'agregarPorcion', ing: 'ananá' }, CTX)).toBe(antes);
  });
});

describe('colocarPieza y pintarTrazo', () => {
  it('colocarPieza apila sobre la capa del mismo ingrediente', () => {
    const e = despachar(
      estadoInicial(),
      { tipo: 'colocarPieza', ing: 'champi', xy: [0.2, 0.1] },
      { tipo: 'colocarPieza', ing: 'champi', xy: [-0.3, 0.4] },
    );
    const capa = e.receta.capas[0];
    if (capa?.tipo !== 'piezas') throw new Error('se esperaba capa de piezas');
    expect(capa.posiciones).toEqual([[0.2, 0.1], [-0.3, 0.4]]);
  });

  it('pintarTrazo crea la capa pintada y actualiza porciones según presupuesto', () => {
    const e = despachar(estadoInicial(), {
      tipo: 'pintarTrazo',
      ing: 'mozza',
      trazo: { radio: 0.12, puntos: [[-0.3, 0], [0.3, 0]] },
    });
    const capa = e.receta.capas[0];
    if (capa?.tipo !== 'pintada') throw new Error('se esperaba capa pintada');
    expect(capa.porciones).toBe(1);
    expect(validarReceta(e.receta, CATALOGO, CONFIG).ok).toBe(true);
  });

  it('pintarTrazo sobre un discreto es no-op', () => {
    const antes = estadoInicial();
    const despues = reducir(
      antes,
      { tipo: 'pintarTrazo', ing: 'champi', trazo: { radio: 0.1, puntos: [[0, 0]] } },
      CTX,
    );
    expect(despues).toBe(antes);
  });
});

describe('capas y horno', () => {
  it('quitarCapa no puede quitar el divisor', () => {
    const e = despachar(estadoInicial(), { tipo: 'agregarPorcion', ing: 'salsa' });
    expect(reducir(e, { tipo: 'quitarCapa', indice: 1 }, CTX)).toBe(e); // 1 = horno
    const sinSalsa = reducir(e, { tipo: 'quitarCapa', indice: 0 }, CTX);
    expect(sinSalsa.receta.capas).toEqual([{ tipo: 'horno' }]);
  });

  it('alternarHorno pasa la capa al otro lado del divisor (RF-C4)', () => {
    const e = despachar(estadoInicial(), { tipo: 'agregarPorcion', ing: 'salsa' });
    const post = reducir(e, { tipo: 'alternarHorno', indice: 0 }, CTX);
    expect(post.receta.capas.map((c) => c.tipo)).toEqual(['horno', 'capa']);
    const deVuelta = reducir(post, { tipo: 'alternarHorno', indice: 1 }, CTX);
    expect(deVuelta.receta.capas.map((c) => c.tipo)).toEqual(['capa', 'horno']);
  });
});

describe('estilo y umbral de molde (RF-C5)', () => {
  function conCapas(n: number): EstadoEdicion {
    let e = estadoInicial();
    const ings = ['salsa', 'mozza'];
    for (let i = 0; i < n; i++) {
      e = despachar(
        e,
        { tipo: 'agregarPorcion', ing: ings[i % 2]! },
        { tipo: 'alternarHorno', indice: 0 }, // alterna para que no se apilen porciones
      );
    }
    return e;
  }

  it('al superar el umbral el molde se fuerza solo', () => {
    const e = conCapas(CONFIG.umbral_molde!.valor + 1);
    expect(e.receta.base.estilo).toBe('molde');
  });

  it('volver a piedra queda bloqueado mientras se supere el umbral', () => {
    const e = conCapas(CONFIG.umbral_molde!.valor + 1);
    expect(reducir(e, { tipo: 'cambiarEstilo', estilo: 'piedra' }, CTX)).toBe(e);
  });

  it('por debajo del umbral el estilo es libre', () => {
    const e = despachar(estadoInicial(), { tipo: 'cambiarEstilo', estilo: 'molde' });
    expect(e.receta.base.estilo).toBe('molde');
    expect(reducir(e, { tipo: 'cambiarEstilo', estilo: 'piedra' }, CTX).receta.base.estilo).toBe('piedra');
  });
});

describe('cambiarMasa', () => {
  it('congela la forma nueva y reubica piezas fuera de la máscara', () => {
    const e = despachar(
      estadoInicial(),
      { tipo: 'colocarPieza', ing: 'champi', xy: [0.1, 0.9] }, // válida en circular, fuera en bandeja 0.66
      { tipo: 'cambiarMasa', masaId: 'bandeja' },
    );
    expect(e.receta.base.forma).toBe('rectangular');
    expect(validarReceta(e.receta, CATALOGO, CONFIG).ok).toBe(true);
  });
});

describe('deshacer / rehacer', () => {
  it('recorre la historia y una edición nueva vacía el futuro (RF-C6)', () => {
    const e1 = despachar(estadoInicial(), { tipo: 'agregarPorcion', ing: 'salsa' });
    const e2 = despachar(e1, { tipo: 'agregarPorcion', ing: 'mozza' });

    const atras = reducir(e2, { tipo: 'deshacer' }, CTX);
    expect(atras.receta).toEqual(e1.receta);
    const adelante = reducir(atras, { tipo: 'rehacer' }, CTX);
    expect(adelante.receta).toEqual(e2.receta);

    const rama = despachar(atras, { tipo: 'agregarPorcion', ing: 'champi' });
    expect(rama.futuro).toEqual([]);
  });

  it('deshacer sin historia es no-op', () => {
    const e = estadoInicial();
    expect(reducir(e, { tipo: 'deshacer' }, CTX)).toBe(e);
  });
});

describe('cambiarModo', () => {
  it('alterna simple/avanzado conservando las capas (RF-C1) y habilita el sobreprecio', () => {
    const e = despachar(
      estadoInicial(),
      { tipo: 'agregarPorcion', ing: 'salsa' },
      { tipo: 'cambiarModo', modo: 'avanzado' },
    );
    expect(e.receta.modo).toBe('avanzado');
    expect(e.receta.capas).toHaveLength(2); // salsa + horno intactos
    expect(precio(e.receta, CATALOGO, CONFIG).sobreprecio_cents).toBeGreaterThan(0);
  });

  it('cambiar al modo vigente es no-op (no ensucia la historia)', () => {
    const e = estadoInicial();
    expect(reducir(e, { tipo: 'cambiarModo', modo: 'simple' }, CTX)).toBe(e);
  });
});
