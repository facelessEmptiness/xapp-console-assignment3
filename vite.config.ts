import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, type Alias } from 'vite';

const routerDist = (file: string) =>
  fileURLToPath(new URL(`./node_modules/react-router/dist/production/${file}`, import.meta.url));

// https://vite.dev/config/
export default defineConfig(({ command }) => {
  const alias: Alias[] = [];
  // react-router's package.json `exports` only point at dist/development (dev warnings, bigger code),
  // so production builds are pointed at the dist/production files that ship in the same package
  if (command === 'build')
    alias.push(
      { find: /^react-router$/, replacement: routerDist('index.mjs') },
      { find: /^react-router\/dom$/, replacement: routerDist('dom-export.mjs') },
    );

  return {
    plugins: [react()],
    resolve: { alias },
    build: {
      rolldownOptions: {
        output: {
          // Vendor chunks (rolldown replacement for Rollup's manualChunks): libraries change less often
          // than app code, so they stay cached between deploys. recharts and its d3 helpers get their
          // own chunk, which is requested only by the lazy dashboard charts.
          codeSplitting: {
            groups: [
              {
                name: 'vendor-react',
                test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
                priority: 30,
              },
              {
                name: 'vendor-router',
                test: /node_modules[\\/](react-router|react-router-dom|cookie|set-cookie-parser)[\\/]/,
                priority: 30,
              },
              {
                name: 'vendor-redux',
                test: /node_modules[\\/](@reduxjs|redux|react-redux|redux-thunk|reselect|immer|use-sync-external-store)[\\/]/,
                priority: 30,
              },
              {
                name: 'vendor-charts',
                test: /node_modules[\\/](recharts|d3-[^\\/]+|victory-vendor|internmap|decimal\.js-light|es-toolkit|eventemitter3|tiny-invariant|clsx)[\\/]/,
                priority: 20,
              },
            ],
          },
        },
      },
    },
  };
});
