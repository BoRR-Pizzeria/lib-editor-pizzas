// Tokens de la marca BoRR usados como DEFAULTS de los componentes
// (.github/docs/marca/README.md — la fuente canónica es el manual de marca).
// Las apps pueden pisar todo vía className/style; esto solo garantiza que la
// librería se vea "BoRR" sin configurar nada.

/** Tema por defecto «Tomate» (claro cálido) */
export const MARCA = {
  cream: '#F6EFE2',
  cream2: '#EFE6D2',
  paper: '#FBF7EE',
  ink: '#1F1A14',
  ink2: '#4A3F30',
  muted: '#8A7F6B',
  linea: 'rgba(31, 26, 20, 0.10)',
  lineaFuerte: 'rgba(31, 26, 20, 0.18)',
  tomate: '#C9342A',
  tomateDeep: '#9E2017',
  albahaca: '#4A7A3B',
  albahacaLight: '#6B9E59',
  mostaza: '#D4A02A',
  burnt: '#B85428',
  cheese: '#F2C661',
} as const;

/** Tema «forno» (oscuro): pantallas de cocina (VistaCapas, RF-P4) */
export const MARCA_FORNO = {
  cream: '#181410',
  cream2: '#221C16',
  ink: '#F6EFE2',
  ink2: '#D5C8AE',
  muted: '#8A7F6B',
  tomate: '#E0463A',
  albahaca: '#7BB163',
} as const;

export const RADIOS = { sm: '8px', md: '14px', lg: '22px', xl: '32px' } as const;

export const FUENTES = {
  titulo: "'Fraunces', 'Times New Roman', serif",
  cuerpo: "'Inter', system-ui, sans-serif",
  datos: "'JetBrains Mono', ui-monospace, monospace",
} as const;
