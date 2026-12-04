import { defineConfig } from 'vite';

export default defineConfig({
  root: '.',
  build: {
    outDir: 'dist',
    target: 'es2020',
    rollupOptions: {
      input: {
        main: 'index.html',
        missingReel: 'missing-reel.html',
        lastShowing: 'last-showing.html',
        threeDoor: 'src/legacy/three-door.html',
      },
      output: {
        manualChunks(id: string) {
          if (id.includes('node_modules/three/')) return 'three';
        },
      },
    },
  },
  server: {
    open: true,
  },
});
