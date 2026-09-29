import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    outDir: '../playground/public/models/sonnet-5.5',
    emptyOutDir: true,
  },
});
