// Config de la demo interactiva (`npm run demo`) — no interviene en el build
// del paquete (tsup.config.ts) ni en los tests. El nombre NO es vite.config.ts
// a propósito: vitest auto-carga ese archivo y `root: 'demo'` le rompería el
// descubrimiento de test/.
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  root: 'demo',
  plugins: [react()],
});
