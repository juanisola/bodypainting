import { defineConfig } from 'vite';

// la base relativa permite publicar el juego en cualquier subcarpeta.
export default defineConfig(({ mode }) => ({
  base: './',
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 900,
    // el archivo unico necesita los recursos incrustados porque file:// no permite pedirlos.
    ...(mode === 'standalone' && { outDir: 'dist-standalone', assetsInlineLimit: () => true, chunkSizeWarningLimit: 40000 }),
  },
}));
