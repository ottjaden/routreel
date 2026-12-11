import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // MapLibre loads its worker relative to its own module URL, so it must not be pre-bundled.
  optimizeDeps: { exclude: ['maplibre-gl'] },
})
