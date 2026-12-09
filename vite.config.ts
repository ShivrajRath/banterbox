import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Relative base so the app works from any GitHub Pages repository subpath.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
})
