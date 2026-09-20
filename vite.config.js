import { defineConfig } from 'vite';
import path from 'path';

export default defineConfig({
  server: {
    port: 5173,
    open: true,
  },
  build: {
    outDir: 'dist',
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, 'index.html'),
        login: path.resolve(__dirname, 'login.html'),
        tutorial: path.resolve(__dirname, 'tutorial.html'),
        specs: path.resolve(__dirname, 'specs.html'),
        save: path.resolve(__dirname, 'save.html'),
        compare: path.resolve(__dirname, 'compare.html'),
        dashboard: path.resolve(__dirname, 'dashboard.html')
      }
    }
  }
});
