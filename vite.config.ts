// Config de la demo interactiva (`npm run demo`) — no interviene en el build
// del paquete (eso es tsup.config.ts).
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  root: 'demo',
  plugins: [react()],
});
