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
    proxy: { '/api': `http://127.0.0.1:${DEV_PORT}` },
  },
});
