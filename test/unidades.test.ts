import { describe, expect, it } from 'vitest';
import { consumo, convertirABase, precio } from '../src/nucleo/unidades';
import { CATALOGO, CONFIG, recetaDemo } from './fixtures';

describe('convertirABase', () => {
  it('convierte kg→g y l→ml', () => {
    expect(convertirABase(2.5, 'kg', 'g')).toBe(2500);
    expect(convertirABase(0.75, 'l', 'ml')).toBe(750);
    expect(convertirABase(120, 'g', 'g')).toBe(120);
    expect(convertirABase(80, 'ml', 'ml')).toBe(80);
  });

  it('rechaza cruces de magnitud', () => {
    expect(() => convertirABase(1, 'kg', 'ml')).toThrow();
    expect(() => convertirABase(1, 'l', 'g')).toThrow();
  });
});

describe('consumo', () => {
  it('baja porciones, trazos y piezas a g/ml (RD-1)', () => {
    const items = consumo(recetaDemo(), CATALOGO);
    const porIng = Object.fromEntries(items.map((i) => [i.ing, i]));
    expect(porIng['salsa']).toEqual({ ing: 'salsa', qty: 80, unidad: 'ml' }); // 1 porción × 80 ml
    expect(porIng['mozza']).toEqual({ ing: 'mozza', qty: 120, unidad: 'g' }); // 1 porción × 120 g
    expect(porIng['champi']).toEqual({ ing: 'champi', qty: 40, unidad: 'g' }); // 4 piezas × 10 g
    expect(porIng['aceituna']).toEqual({ ing: 'aceituna', qty: 10, unidad: 'g' }); // 2 piezas × 5 g
  });

  it('acumula el mismo ingrediente en varias capas (queso pre y post horno)', () => {
    const receta = recetaDemo();
    receta.capas.push({ tipo: 'capa', ing: 'mozza', porciones: 2 });
    const mozza = consumo(receta, CATALOGO).find((i) => i.ing === 'mozza');
    expect(mozza?.qty).toBe(120 + 240);
  });
});

describe('precio', () => {
  it('suma masa + porciones y deriva porciones de piezas con ceil (RF-C2)', () => {
    const receta = recetaDemo();
    receta.modo = 'simple';
    const p = precio(receta, CATALOGO);
    // masa 128000 + salsa 8000 + mozza 32000 + champi (4/4 → 1) 18000 + aceituna (2/6 → 1) 12000
    expect(p.subtotal_cents).toBe(128000 + 8000 + 32000 + 18000 + 12000);
    expect(p.sobreprecio_cents).toBe(0);
    expect(p.total_cents).toBe(p.subtotal_cents);
  });

  it('la pieza n.º (unidades_por_porcion + 1) inicia otra porción', () => {
    const receta = recetaDemo();
    receta.modo = 'simple';
    const champi = receta.capas[2];
    if (champi?.tipo !== 'piezas') throw new Error('fixture roto');
    champi.posiciones.push([0, 0.6]); // 5.ª pieza (porción trae 4)
    const conCinco = precio(receta, CATALOGO).subtotal_cents;
    expect(conCinco).toBe(128000 + 8000 + 32000 + 2 * 18000 + 12000);
  });

  it('aplica el sobreprecio del modo avanzado (RF-A6) por porcentaje y por monto', () => {
    const receta = recetaDemo();
    const pct = precio(receta, CATALOGO, CONFIG);
    expect(pct.sobreprecio_cents).toBe(Math.round(pct.subtotal_cents * 0.1));
    expect(pct.total_cents).toBe(pct.subtotal_cents + pct.sobreprecio_cents);

    const monto = precio(receta, CATALOGO, {
      sobreprecio_avanzado: { tipo: 'monto_cents', valor: 50000 },
    });
    expect(monto.sobreprecio_cents).toBe(50000);
  });

  it('en modo simple no hay sobreprecio aunque esté configurado', () => {
    const receta = recetaDemo();
    receta.modo = 'simple';
    expect(precio(receta, CATALOGO, CONFIG).sobreprecio_cents).toBe(0);
  });
});
