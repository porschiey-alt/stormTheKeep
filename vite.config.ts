import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

const enableHMR = process.env.VITE_HMR === 'true';
const skipBrowserLaunch = process.env.SKIP_BROWSER_LAUNCH === 'true';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 7053,
    // HMR is disabled by default to prevent race conditions during server restarts
    // (Vite auto-reload fires before Express is ready, causing progress hydration failures).
    // Use `npm run dev:hmr` to enable HMR for active frontend development.
    hmr: enableHMR,
    // Auto-launch browser unless SKIP_BROWSER_LAUNCH=true is set
    open: !skipBrowserLaunch,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/__tests__/setup.ts'],
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx', 'server/**/*.test.ts'],
    coverage: {
      reporter: ['text', 'json', 'html'],
      exclude: ['node_modules/', 'src/__tests__/setup.ts'],
    },
  },
});
