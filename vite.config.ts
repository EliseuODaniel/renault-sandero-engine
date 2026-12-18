import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  base: './',
  plugins: [react()],
  test: { include: ['src/tests/**/*.test.ts'] },
  build: {
    rollupOptions: {
      output: {
        manualChunks: (id) => {
          if (id.includes('/three/examples/jsm/postprocessing/')) return 'three-postfx'
          if (id.includes('/three/')) return 'three'
          if (id.includes('/src/data/reference/')) return 'data-reference'
          if (id.includes('/src/data/diagnostics/') || id.includes('/src/data/guides/')) return 'data-diagnostics'
          if (id.includes('/src/data/learning/')) return 'data-learning'
          return undefined
        },
      },
    },
  },
})
