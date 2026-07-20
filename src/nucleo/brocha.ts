// Presupuesto de brocha (RF-C2): el área cubierta acumulada por los trazos
// (unión, no suma) se compara contra cobertura_por_porcion × área de la masa.
// Se calcula rasterizando a una grilla fija — determinístico, O(constante) y
// sin DOM (corre igual en Workers).

import type { BrochaConfig } from './catalogo';
import { BaseGeom, areaMascara, dentroDeMascara } from './layout';

export interface Trazo {
  /** radio del trazo en espacio normalizado */
  radio: number;
  puntos: [number, number][];
}

/** resolución de la grilla de cobertura (celdas por eje sobre [-1, 1]) */
const GRILLA = 96;

/**
 * Fracción [0, 1] del área de la máscara cubierta por la unión de los trazos.
 */
export function fraccionCubierta(trazos: Trazo[], base: BaseGeom): number {
  const paso = 2 / GRILLA;
  const celdas = new Uint8Array(GRILLA * GRILLA);

  const marcarDisco = (cx: number, cy: number, radio: number) => {
    const i0 = Math.max(0, Math.floor((cx - radio + 1) / paso));
    const i1 = Math.min(GRILLA - 1, Math.ceil((cx + radio + 1) / paso));
    const j0 = Math.max(0, Math.floor((cy - radio + 1) / paso));
    const j1 = Math.min(GRILLA - 1, Math.ceil((cy + radio + 1) / paso));
    for (let j = j0; j <= j1; j++) {
      const y = -1 + (j + 0.5) * paso;
      for (let i = i0; i <= i1; i++) {
        const x = -1 + (i + 0.5) * paso;
        if (Math.hypot(x - cx, y - cy) <= radio) celdas[j * GRILLA + i] = 1;
      }
    }
  };

  for (const trazo of trazos) {
    const { radio, puntos } = trazo;
    for (let p = 0; p < puntos.length; p++) {
      const [x, y] = puntos[p]!;
      marcarDisco(x, y, radio);
      if (p > 0) {
        // muestrea el segmento para que el trazo sea continuo
        const [xa, ya] = puntos[p - 1]!;
        const largo = Math.hypot(x - xa, y - ya);
        const pasos = Math.ceil(largo / (radio / 2));
        for (let s = 1; s < pasos; s++) {
          const t = s / pasos;
          marcarDisco(xa + (x - xa) * t, ya + (y - ya) * t, radio);
        }
      }
    }
  }

  let dentro = 0;
  let cubiertas = 0;
  for (let j = 0; j < GRILLA; j++) {
    const y = -1 + (j + 0.5) * paso;
    for (let i = 0; i < GRILLA; i++) {
      const x = -1 + (i + 0.5) * paso;
      if (!dentroDeMascara(base, x, y)) continue;
      dentro++;
      if (celdas[j * GRILLA + i]) cubiertas++;
    }
  }
  return dentro === 0 ? 0 : cubiertas / dentro;
}

/**
 * Porciones que consumen los trazos según el presupuesto de la brocha.
 * Cualquier trazo consume al menos 1 porción.
 */
export function porcionesConsumidas(trazos: Trazo[], brocha: BrochaConfig, base: BaseGeom): number {
  if (trazos.length === 0) return 0;
  const fraccion = fraccionCubierta(trazos, base);
  return Math.max(1, Math.ceil(fraccion / brocha.cobertura_por_porcion - 1e-9));
}

/**
 * Barrido uniforme del modo simple (RF-C1): trazos que cubren la masa con la
 * misma brocha del ingrediente, siguiendo el patrón de la forma — espiral en
 * circular, serpentina en rectangular. Gasta exactamente una porción por diseño.
 */
export function barridoUniforme(base: BaseGeom, brocha: BrochaConfig): Trazo[] {
  const radio = brocha.radio;
  const margen = radio * 0.8;

  if (base.forma === 'circular') {
    const puntos: [number, number][] = [[0, 0]];
    const separacion = radio * 1.4; // distancia entre vueltas
    const rMax = 1 - margen;
    let theta = 0;
    let r = 0;
    while (r < rMax) {
      r = (separacion * theta) / (2 * Math.PI);
      const avance = radio / Math.max(r, radio); // paso angular ≈ radio/2 de arco
      theta += avance / 2;
      puntos.push([Math.cos(theta) * Math.min(r, rMax), Math.sin(theta) * Math.min(r, rMax)]);
    }
    return [{ radio, puntos }];
  }

  const puntos: [number, number][] = [];
  const lx = 1 - margen;
  const ly = base.proporcion - margen;
  const filas = Math.max(2, Math.ceil((2 * ly) / (radio * 1.4)) + 1);
  for (let f = 0; f < filas; f++) {
    const y = -ly + (2 * ly * f) / (filas - 1);
    if (f % 2 === 0) puntos.push([-lx, y], [lx, y]);
    else puntos.push([lx, y], [-lx, y]);
  }
  return [{ radio, puntos }];
}
