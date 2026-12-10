/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

const fromRoot = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: [
        { find: '@client', replacement: fromRoot('./src/client') },
        { find: '@shared', replacement: fromRoot('./src/shared') },
        // Radix's scroll lock injects a <style> element, which the strict CSP
        // blocks. This replacement applies the same CSS through the CSSOM.
        {
          find: /^react-style-singleton$/,
          replacement: fromRoot('./src/client/lib/styleSingleton.ts'),
        },
      ],
    },
    build: {
      // License notices of the bundled dependencies, served next to the app.
      license: { fileName: 'third-party-licenses.md' },
      rolldownOptions: {
        output: {
          // Libraries change less often than the app: in their own chunks they stay
          // cached across deploys of app code.
          codeSplitting: {
            groups: [
              {
                name: 'react',
                test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
                priority: 20,
              },
              {
                // Recharts and its dependencies load with the lazy chart section.
                name: 'charts',
                test: /node_modules[\\/](recharts|d3-[a-z]+|victory-vendor|internmap|@reduxjs|react-redux|redux|redux-thunk|immer|reselect|es-toolkit|decimal\.js-light|eventemitter3|tiny-invariant)[\\/]/,
                priority: 15,
              },
              { name: 'vendor', test: /node_modules[\\/]/, priority: 10 },
            ],
          },
        },
      },
    },
    server: {
      port: 5175,
      strictPort: true,
      // The API runs as its own process in development (`npm run dev:api`).
      proxy: { '/api': `http://localhost:${env['API_PORT'] ?? '8789'}` },
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      include: ['src/**/*.test.{ts,tsx}'],
      css: false,
      restoreMocks: true,
    },
  };
});
