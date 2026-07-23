// BrochaInfo: estado de la brocha de un ingrediente continuo — tamaño real del
// pincel, cuánto cubre una porción y (con `fraccion`) el medidor de la porción
// en curso. Lo comparten EditorPizza (en vivo mientras se pinta, RF-C2) y
// DisenadorIngrediente (sobre el barrido de una porción, RF-A3).

import type { CSSProperties } from 'react';
import type { BrochaConfig } from '../nucleo/catalogo';
import { FUENTES, MARCA, RADIOS } from './tema';

export interface PropsBrochaInfo {
  brocha: BrochaConfig;
  /** fracción [0,1] de la masa cubierta (unión de trazos); null = ocultar el medidor */
  fraccion?: number | null;
  className?: string;
  style?: CSSProperties;
}

export function BrochaInfo({ brocha, fraccion = null, className, style }: PropsBrochaInfo) {
  const diametroPct = Math.round(brocha.radio * 100); // radio masa = 1 en normalizado
  const coberturaPct = Math.round(brocha.cobertura_por_porcion * 100);

  const f = Math.max(0, fraccion ?? 0);
  const porcion = Math.max(1, Math.ceil(f / brocha.cobertura_por_porcion - 1e-9));
  const usado =
    f <= 0
      ? 0
      : Math.min(1, (f - (porcion - 1) * brocha.cobertura_por_porcion) / brocha.cobertura_por_porcion);
  const restantePct = Math.max(0, Math.round((1 - usado) * 100));
  const porAgotarse = usado > 0.85;

  return (
    <div
      className={className ? `ep-brocha-info ${className}` : 'ep-brocha-info'}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '0.4rem',
        padding: '0.5rem 0.7rem',
        background: MARCA.cream2,
        border: `1px solid ${MARCA.linea}`,
        borderRadius: RADIOS.sm,
        fontSize: '0.85em',
        ...style,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
        <span
          aria-hidden="true"
          style={{
            width: `${Math.max(0.35, brocha.radio * 5)}em`,
            height: `${Math.max(0.35, brocha.radio * 5)}em`,
            borderRadius: '50%',
            background: MARCA.ink2,
            opacity: 0.75,
            flex: 'none',
          }}
        />
        <span>
          Brocha Ø {diametroPct}% del radio de la masa · una porción cubre hasta {coberturaPct}%
        </span>
      </div>

      {fraccion != null && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <div
            role="progressbar"
            aria-label={`Porción ${porcion} en uso`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(usado * 100)}
            style={{
              flex: 1,
              height: '0.55em',
              borderRadius: '999px',
              background: MARCA.paper,
              border: `1px solid ${MARCA.linea}`,
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${Math.round(usado * 100)}%`,
                height: '100%',
                background: porAgotarse ? MARCA.tomate : MARCA.mostaza,
                transition: 'width 80ms linear',
              }}
            />
          </div>
          <span style={{ fontFamily: FUENTES.datos, fontSize: '0.85em', whiteSpace: 'nowrap' }}>
            porción {porcion} · {restantePct}% libre
          </span>
        </div>
      )}
    </div>
  );
}
