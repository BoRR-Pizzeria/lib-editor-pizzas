// Catálogo de la demo: el subconjunto del dominio BoRR real (slugs y colores
// de front-clientes-web) con porciones, brochas y distribuciones plausibles.
// En las apps reales esto llega desde el BFF; acá es un fixture.

import type { Catalogo, ConfigEditor } from '../src/nucleo/catalogo';
import type { RecetaV3 } from '../src/nucleo/receta';

export const CATALOGO_DEMO: Catalogo = {
  ingredientes: {
    salsa: {
      id: 'salsa',
      nombre: 'Salsa de tomate',
      categoria: 'Salsas',
      unidad_base: 'ml',
      porcion_qty: 80,
      precio_cents: 8000,
      render: {
        color: '#C9342A',
        sprite: 'blob',
        brocha: { radio: 0.18, cobertura_por_porcion: 0.9 },
      },
    },
    mozza: {
      id: 'mozza',
      nombre: 'Mozzarella',
      categoria: 'Quesos',
      unidad_base: 'g',
      porcion_qty: 120,
      precio_cents: 32000,
      render: {
        color: '#FBF1C7',
        sprite: 'blob',
        brocha: { radio: 0.13, cobertura_por_porcion: 0.9 },
      },
    },
    parm: {
      id: 'parm',
      nombre: 'Parmesano rallado',
      categoria: 'Quesos',
      unidad_base: 'g',
      porcion_qty: 40,
      precio_cents: 28000,
      render: {
        color: '#F2C661', // --b-cheese del manual de marca
        sprite: 'shred',
        brocha: { radio: 0.1, cobertura_por_porcion: 0.7 },
      },
    },
    champi: {
      id: 'champi',
      nombre: 'Champignón',
      categoria: 'Hongos',
      unidad_base: 'g',
      porcion_qty: 40,
      precio_cents: 18000,
      peso_unidad_g: 10,
      unidades_por_porcion: 4,
      render: {
        color: '#C9B299',
        sprite: 'mushroom',
        escala: 0.11,
        distribucion: { separacion_piezas: 0.18, separacion_centro: 0.2 },
      },
    },
    aceituna: {
      id: 'aceituna',
      nombre: 'Aceituna',
      categoria: 'Verdes',
      unidad_base: 'g',
      porcion_qty: 30,
      precio_cents: 12000,
      peso_unidad_g: 5,
      unidades_por_porcion: 6,
      render: {
        color: '#2E2A1F',
        sprite: 'circle',
        escala: 0.05,
        distribucion: { separacion_piezas: 0.14, separacion_centro: 0.1 },
      },
    },
    albahaca: {
      id: 'albahaca',
      nombre: 'Albahaca',
      categoria: 'Verdes',
      unidad_base: 'g',
      porcion_qty: 10,
      precio_cents: 9000,
      peso_unidad_g: 2,
      unidades_por_porcion: 5,
      render: {
        color: '#4A7A3B', // --b-albahaca del manual de marca
        sprite: 'leaf',
        escala: 0.09,
        distribucion: { separacion_piezas: 0.22, separacion_centro: 0.15 },
      },
    },
    morron: {
      id: 'morron',
      nombre: 'Morrón',
      categoria: 'Verdes',
      unidad_base: 'g',
      porcion_qty: 45,
      precio_cents: 9000,
      peso_unidad_g: 9,
      unidades_por_porcion: 5,
      render: {
        color: '#D9472E',
        sprite: 'chunk',
        escala: 0.08,
        distribucion: { separacion_piezas: 0.16, separacion_centro: 0.12 },
      },
    },
  },
  masas: {
    'masa-madre': {
      id: 'masa-madre',
      nombre: 'Masa madre (redonda)',
      forma: 'circular',
      proporcion: 1,
      precio_cents: 128000,
      color: '#E8C386',
    },
    bandeja: {
      id: 'bandeja',
      nombre: 'Bandeja (rectangular)',
      forma: 'rectangular',
      proporcion: 0.66,
      precio_cents: 145000,
      color: '#E3BC7F',
    },
  },
};

export const CONFIG_DEMO: ConfigEditor = {
  umbral_molde: { criterio: 'capas', valor: 6 },
  sobreprecio_avanzado: { tipo: 'porcentaje', valor: 10 },
};

/** Pizza de muestra para las vistas antes de que el cliente guarde una propia. */
export function recetaDeMuestra(): RecetaV3 {
  return {
    version: 3,
    modo: 'avanzado',
    base: { id: 'masa-madre', forma: 'circular', proporcion: 1, estilo: 'piedra' },
    capas: [
      { tipo: 'capa', ing: 'salsa', porciones: 1 },
      {
        tipo: 'pintada',
        ing: 'mozza',
        porciones: 2,
        trazos: [
          { radio: 0.13, puntos: [[-0.62, -0.35], [-0.3, -0.5], [0.1, -0.42], [0.45, -0.2], [0.6, 0.05]] },
          { radio: 0.13, puntos: [[-0.6, 0.12], [-0.25, 0.02], [0.12, 0.14], [0.42, 0.35]] },
          { radio: 0.13, puntos: [[-0.42, 0.5], [-0.05, 0.58], [0.3, 0.55]] },
        ],
      },
      { tipo: 'piezas', ing: 'champi', posiciones: [[0.31, -0.42], [0.55, 0.18], [-0.38, 0.4], [-0.2, -0.5]] },
      { tipo: 'piezas', ing: 'aceituna', posiciones: [[0.05, -0.2], [-0.5, 0.05], [0.45, 0.45], [-0.15, 0.62], [0.2, 0.1], [-0.6, -0.3]] },
      { tipo: 'horno' },
      { tipo: 'piezas', ing: 'albahaca', posiciones: [[0.15, -0.55], [-0.35, -0.15], [0.5, -0.05], [-0.05, 0.35], [0.3, 0.6]] },
    ],
  };
}
