import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// Web unit tests run in plain Node, same shape as the other workspace
// packages (yanyun-signup / yanyun-og / yanyun-mobile); component
// tests opt into jsdom per file (@vitest-environment jsdom). The
// resolve setup mirrors vite.config.ts so tests may import real
// components.
export default defineConfig({
  plugins: [react()],
  resolve: {
    dedupe: ['react', 'react-dom'],
    extensions: ['.tsx', '.ts', '.jsx', '.js', '.json'],
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
  },
});
