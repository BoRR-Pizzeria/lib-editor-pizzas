// usePedal: traduce entrada configurable a avanzar/retroceder (RF-P2). El
// dispositivo no se asume: por defecto escucha teclas (los pedales USB de
// presentación emiten PageDown/PageUp o Espacio) y CustomEvents que puede
// despachar el wrapper de la estación ESP32 (pedal físico → evento al front).

import { useEffect, useRef } from 'react';

export interface TeclasPedal {
  /** valores de KeyboardEvent.key o .code */
  avanzar: string[];
  retroceder: string[];
}

export interface EventosPedal {
  /** nombres de CustomEvent despachados sobre `objetivo` */
  avanzar: string;
  retroceder: string;
}

export const TECLAS_PEDAL_DEFECTO: TeclasPedal = {
  avanzar: [' ', 'Space', 'Enter', 'PageDown', 'ArrowRight'],
  retroceder: ['Backspace', 'PageUp', 'ArrowLeft'],
};

export const EVENTOS_PEDAL_DEFECTO: EventosPedal = {
  avanzar: 'pedal:avanzar',
  retroceder: 'pedal:retroceder',
};

export interface OpcionesPedal {
  alAvanzar: () => void;
  /** el retroceso es opcional (RF-P2) */
  alRetroceder?: () => void;
  teclas?: TeclasPedal;
  eventos?: EventosPedal;
  /** dónde escuchar; defecto window */
  objetivo?: EventTarget;
  habilitado?: boolean;
}

export function usePedal({
  alAvanzar,
  alRetroceder,
  teclas = TECLAS_PEDAL_DEFECTO,
  eventos = EVENTOS_PEDAL_DEFECTO,
  objetivo,
  habilitado = true,
}: OpcionesPedal): void {
  // callbacks en refs: cambiar el handler no re-suscribe los listeners
  const avanzarRef = useRef(alAvanzar);
  const retrocederRef = useRef(alRetroceder);
  avanzarRef.current = alAvanzar;
  retrocederRef.current = alRetroceder;

  useEffect(() => {
    if (!habilitado) return;
    const blanco = objetivo ?? (typeof window !== 'undefined' ? window : undefined);
    if (!blanco) return;

    const alTeclear = (e: Event) => {
      const tecla = e as KeyboardEvent;
      if (tecla.repeat) return; // mantener apretado no saltea capas
      if (teclas.avanzar.includes(tecla.key) || teclas.avanzar.includes(tecla.code)) {
        tecla.preventDefault();
        avanzarRef.current();
      } else if (teclas.retroceder.includes(tecla.key) || teclas.retroceder.includes(tecla.code)) {
        tecla.preventDefault();
        retrocederRef.current?.();
      }
    };
    const alAvanzarEvento = () => avanzarRef.current();
    const alRetrocederEvento = () => retrocederRef.current?.();

    blanco.addEventListener('keydown', alTeclear);
    blanco.addEventListener(eventos.avanzar, alAvanzarEvento);
    blanco.addEventListener(eventos.retroceder, alRetrocederEvento);
    return () => {
      blanco.removeEventListener('keydown', alTeclear);
      blanco.removeEventListener(eventos.avanzar, alAvanzarEvento);
      blanco.removeEventListener(eventos.retroceder, alRetrocederEvento);
    };
  }, [habilitado, objetivo, teclas, eventos]);
}
