import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  build: {
    outDir: '../playground/public/models/gpt-6.3-astra',
    emptyOutDir: true,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [{ name: 'three', test: /node_modules\/three/ }],
        },
      },
    },
  },
})
