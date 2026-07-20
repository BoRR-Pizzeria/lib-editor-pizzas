import { defineConfig } from 'tsup';

export default defineConfig({
  entry: {
    'nucleo/index': 'src/nucleo/index.ts',
    'react/index': 'src/react/index.ts',
    'render/canvas2d': 'src/render/canvas2d.ts',
  },
  format: ['esm'],
  dts: true,
  sourcemap: true,
  clean: true,
  target: 'es2022',
  external: ['react', 'react/jsx-runtime', 'react-dom'],
});
