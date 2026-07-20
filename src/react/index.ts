// API pública de @borr-pizzeria/editor-pizzas/react — componentes de UI sobre
// el núcleo. Peer dep: react. Catálogo, config y callbacks entran por props;
// acá no hay fetch ni persistencia (ADR-0003 intacto).

export { LienzoPizza } from './LienzoPizza';
export type { PropsLienzoPizza } from './LienzoPizza';

export { EditorPizza } from './EditorPizza';
export type { PropsEditorPizza } from './EditorPizza';

export { VistaPizza } from './VistaPizza';
export type { PropsVistaPizza } from './VistaPizza';

export { VistaCapas } from './VistaCapas';
export type { PropsVistaCapas } from './VistaCapas';

export { DisenadorIngrediente } from './DisenadorIngrediente';
export type { PropsDisenadorIngrediente } from './DisenadorIngrediente';

export {
  usePedal,
  TECLAS_PEDAL_DEFECTO,
  EVENTOS_PEDAL_DEFECTO,
} from './usePedal';
export type { OpcionesPedal, TeclasPedal, EventosPedal } from './usePedal';

export { puntoEscena } from './coords';
