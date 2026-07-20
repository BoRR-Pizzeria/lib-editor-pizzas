import { describe, expect, it } from 'vitest';
import { RecetaSchema, crearReceta, superaUmbralMolde, validarReceta } from '../src/nucleo/receta';
import { CATALOGO, CONFIG, recetaDemo } from './fixtures';

describe('RecetaSchema', () => {
  it('acepta la receta demo', () => {
    expect(RecetaSchema.safeParse(recetaDemo()).success).toBe(true);
  });

  it('exige exactamente un divisor de horno', () => {
    const receta = recetaDemo();
    receta.capas.push({ tipo: 'horno' });
    expect(RecetaSchema.safeParse(receta).success).toBe(false);

    const sinHorno = recetaDemo();
    sinHorno.capas = sinHorno.capas.filter((c) => c.tipo !== 'horno');
    expect(RecetaSchema.safeParse(sinHorno).success).toBe(false);
  });

  it('rechaza versiones que no sean 3 y más de 50 capas', () => {
    const receta = recetaDemo() as { version: number };
    receta.version = 2;
    expect(RecetaSchema.safeParse(receta).success).toBe(false);

    const larga = recetaDemo();
    while (larga.capas.length <= 50) larga.capas.unshift({ tipo: 'capa', ing: 'salsa', porciones: 1 });
    expect(RecetaSchema.safeParse(larga).success).toBe(false);
  });
});

describe('crearReceta', () => {
  it('congela forma y proporción de la masa elegida', () => {
    const receta = crearReceta(CATALOGO.masas['bandeja']!);
    expect(receta.base).toEqual({ id: 'bandeja', forma: 'rectangular', proporcion: 0.66, estilo: 'piedra' });
    expect(receta.capas).toEqual([{ tipo: 'horno' }]);
    expect(RecetaSchema.safeParse(receta).success).toBe(true);
  });
});

describe('validarReceta', () => {
  it('acepta la receta demo contra el catálogo', () => {
    const v = validarReceta(recetaDemo(), CATALOGO, CONFIG);
    expect(v.errores).toEqual([]);
    expect(v.ok).toBe(true);
  });

  it('rechaza ingredientes desconocidos', () => {
    const receta = recetaDemo();
    receta.capas[0] = { tipo: 'capa', ing: 'ananá', porciones: 1 };
    expect(validarReceta(receta, CATALOGO).ok).toBe(false);
  });

  it('rechaza un discreto en capa continua y un continuo en piezas', () => {
    const receta = recetaDemo();
    receta.capas[0] = { tipo: 'capa', ing: 'champi', porciones: 1 };
    const v = validarReceta(receta, CATALOGO);
    expect(v.errores.some((e) => e.includes('discreto'))).toBe(true);

    const receta2 = recetaDemo();
    receta2.capas[0] = { tipo: 'piezas', ing: 'salsa', posiciones: [[0, 0]] };
    expect(validarReceta(receta2, CATALOGO).errores.some((e) => e.includes('continuo'))).toBe(true);
  });

  it('rechaza posiciones fuera de la máscara (con tolerancia de borde)', () => {
    const receta = recetaDemo();
    receta.capas[2] = { tipo: 'piezas', ing: 'champi', posiciones: [[1.2, 0.8]] };
    expect(validarReceta(receta, CATALOGO).errores.some((e) => e.includes('fuera'))).toBe(true);

    // apenas fuera del borde entra por tolerancia
    const conTolerancia = recetaDemo();
    conTolerancia.capas[2] = { tipo: 'piezas', ing: 'champi', posiciones: [[1.02, 0]] };
    expect(validarReceta(conTolerancia, CATALOGO).ok).toBe(true);
  });

  it('rechaza porciones declaradas por debajo del presupuesto de brocha', () => {
    const receta = recetaDemo();
    receta.capas[1] = {
      tipo: 'pintada',
      ing: 'mozza',
      porciones: 1,
      trazos: [
        { radio: 0.35, puntos: [[-0.8, -0.6], [0.8, -0.6]] },
        { radio: 0.35, puntos: [[-0.8, -0.2], [0.8, -0.2]] },
        { radio: 0.35, puntos: [[-0.8, 0.2], [0.8, 0.2]] },
        { radio: 0.35, puntos: [[-0.8, 0.6], [0.8, 0.6]] },
      ],
    };
    const v = validarReceta(receta, CATALOGO);
    expect(v.errores.some((e) => e.includes('porciones'))).toBe(true);
  });

  it('regla del umbral: a la piedra con demasiadas capas es inválida; al molde no (RF-C5)', () => {
    const receta = recetaDemo();
    while (receta.capas.filter((c) => c.tipo !== 'horno').length <= CONFIG.umbral_molde!.valor) {
      receta.capas.unshift({ tipo: 'capa', ing: 'salsa', porciones: 1 });
    }
    expect(superaUmbralMolde(receta, CATALOGO, CONFIG)).toBe(true);
    expect(validarReceta(receta, CATALOGO, CONFIG).errores.some((e) => e.includes('molde'))).toBe(true);

    receta.base.estilo = 'molde';
    expect(validarReceta(receta, CATALOGO, CONFIG).ok).toBe(true);
  });

  it('umbral por peso total', () => {
    const receta = recetaDemo();
    const porPeso = { umbral_molde: { criterio: 'peso_g' as const, valor: 200 } };
    expect(superaUmbralMolde(receta, CATALOGO, porPeso)).toBe(true); // 80+120+40+10 = 250
    expect(superaUmbralMolde(receta, CATALOGO, { umbral_molde: { criterio: 'peso_g', valor: 300 } })).toBe(false);
  });
});
