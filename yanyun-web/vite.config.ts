import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    // Monorepo guard: never bundle a second React copy. If a nested
    // node_modules/react ever reappears (version drift between
    // workspaces), dedupe forces every importer onto the single
    // hoisted instance.
    dedupe: ['react', 'react-dom'],
    extensions: ['.react.tsx', '.tsx', '.ts', '.jsx', '.js', '.json'],
  },
  build: { chunkSizeWarningLimit: 1200 },
  server: {
    proxy: {
      '/graphql': {
        target: 'https://yanyun.app',
        changeOrigin: true,
      },
    },
  },
})
