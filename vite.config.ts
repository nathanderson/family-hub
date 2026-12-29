import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { DEV_PORT } from './src/shared/dev-port.ts';

export default defineConfig({
  root: 'src/web',
  plugins: [react()],
  build: {
    // The frame's Android System WebView.
    target: 'chrome124',
    outDir: '../../dist',
    emptyOutDir: true,
    // Notices of the libraries in the bundle. The hub serves only what is in `assets`.
    license: { fileName: 'assets/licenses.md' },
  },
  server: {
    // Not the whole folder: with --host, the network could read config.json and the family's data.
    fs: { allow: ['../../src', '../../node_modules'] },
    // The hub compares the address a page was opened at with the one it sends changes to.
    proxy: { '/api': { target: `http://127.0.0.1:${DEV_PORT}`, changeOrigin: false } },
  },
});
