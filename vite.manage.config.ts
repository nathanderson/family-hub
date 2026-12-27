import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

/** The phone page. Built apart from the display, so that neither changes when only the other does. */
export default defineConfig({
  root: 'src/web',
  base: '/manage/',
  plugins: [react()],
  build: {
    outDir: '../../dist/manage',
    emptyOutDir: true,
    license: { fileName: 'assets/licenses.md' },
    rolldownOptions: { input: 'src/web/manage.html' },
  },
});
