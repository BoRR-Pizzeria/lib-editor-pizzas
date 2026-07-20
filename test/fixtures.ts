// Catálogo de prueba alineado al dominio real (slugs del catálogo BoRR).

import type { Catalogo, ConfigEditor } from '../src/nucleo/catalogo';
import type { RecetaV3 } from '../src/nucleo/receta';

export const CATALOGO: Catalogo = {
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
        brocha: { radio: 0.16, cobertura_por_porcion: 0.9 },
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
        brocha: { radio: 0.12, cobertura_por_porcion: 0.9 },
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
        distribucion: { separacion_piezas: 0.15, separacion_centro: 0.2 },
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
        distribucion: { separacion_piezas: 0.12, separacion_centro: 0.1 },
      },
    },
  },
  masas: {
    'masa-madre': {
      id: 'masa-madre',
      nombre: 'Masa madre',
      forma: 'circular',
      proporcion: 1,
      precio_cents: 128000,
      color: '#E8C386',
    },
    bandeja: {
      id: 'bandeja',
      nombre: 'Bandeja rectangular',
      forma: 'rectangular',
      proporcion: 0.66,
      precio_cents: 145000,
      color: '#E3BC7F',
    },
  },
};

export const CONFIG: ConfigEditor = {
  umbral_molde: { criterio: 'capas', valor: 6 },
  sobreprecio_avanzado: { tipo: 'porcentaje', valor: 10 },
};

/** Receta v3 válida: salsa + mozza pintada + champis — horno — aceitunas. */
export function recetaDemo(): RecetaV3 {
  return {
    version: 3,
    modo: 'avanzado',
    base: { id: 'masa-madre', forma: 'circular', proporcion: 1, estilo: 'piedra' },
    capas: [
      { tipo: 'capa', ing: 'salsa', porciones: 1 },
      {
        tipo: 'pintada',
        ing: 'mozza',
        porciones: 1,
        trazos: [{ radio: 0.12, puntos: [[-0.4, -0.2], [0.1, 0], [0.4, 0.2]] }],
      },
      { tipo: 'piezas', ing: 'champi', posiciones: [[0.3, -0.4], [0.5, 0.2], [-0.4, 0.4], [-0.2, -0.5]] },
      { tipo: 'horno' },
      { tipo: 'piezas', ing: 'aceituna', posiciones: [[0.1, 0.1], [-0.3, 0.2]] },
    ],
  };
}
