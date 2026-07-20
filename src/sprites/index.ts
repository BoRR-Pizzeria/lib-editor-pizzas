// Formas vectoriales embebidas del set cerrado de sprites (sin fetch, RD-2).
// Polígonos en espacio unitario [-1, 1]; el renderer los rasteriza al tamaño
// que necesite. La variación orgánica sale de hash01 (determinística).

import type { SpriteId } from '../nucleo/catalogo';
import { hash01 } from '../nucleo/layout';

function poligonoRadial(lados: number, radioFn: (t: number, i: number) => number): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i < lados; i++) {
    const t = (i / lados) * Math.PI * 2;
    const r = radioFn(t, i);
    pts.push([Math.cos(t) * r, Math.sin(t) * r]);
  }
  return pts;
}

export function spritePoligono(sprite: SpriteId, semilla: string): [number, number][] {
  switch (sprite) {
    case 'circle':
      return poligonoRadial(28, () => 1);
    case 'blob':
      return poligonoRadial(16, (_t, i) => 0.82 + hash01(`${semilla}:blob`, i) * 0.3);
    case 'chunk':
      // cuadrado con esquinas mordidas
      return poligonoRadial(12, (t, i) => {
        const cuadrado = 1 / Math.max(Math.abs(Math.cos(t)), Math.abs(Math.sin(t)));
        return Math.min(cuadrado, 1.25) * (0.72 + hash01(`${semilla}:chunk`, i) * 0.12);
      });
    case 'leaf': {
      // hoja: elipse angosta con puntas, ancho modulado para nervadura
      const pts: [number, number][] = [];
      for (let i = 0; i < 22; i++) {
        const t = (i / 22) * Math.PI * 2;
        pts.push([Math.sin(t) * 0.48 * (1 + 0.15 * Math.sin(t * 3)), Math.cos(t)]);
      }
      return pts;
    }
    case 'shred':
      // hebra: tira fina levemente curvada
      return [
        [-0.14, -1], [0.1, -0.55], [-0.06, 0], [0.14, 0.5], [0.02, 1],
        [-0.18, 0.95], [-0.3, 0.45], [-0.42, -0.05], [-0.3, -0.6], [-0.34, -0.98],
      ];
    case 'mushroom':
      // silueta de champiñón laminado (sombrero + tallo)
      return [
        [-1, 0.05], [-0.95, -0.35], [-0.7, -0.7], [-0.3, -0.92], [0.1, -0.95],
        [0.55, -0.8], [0.85, -0.5], [1, -0.12], [0.95, 0.1],
        [0.4, 0.12], [0.35, 0.7], [0.15, 0.95], [-0.15, 0.95], [-0.3, 0.7],
        [-0.32, 0.12],
      ];
  }
}
