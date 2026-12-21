import path from 'path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/** Lists the scripts and styles of the build, so the service worker can store them all. */
const appFiles = (): Plugin => ({
  name: 'app-files',
  generateBundle(_options, bundle) {
    const files = Object.keys(bundle).filter((file) => /\.(js|css)$/.test(file));
    this.emitFile({ type: 'asset', fileName: 'app-files.json', source: JSON.stringify(files) });
  },
});

export default defineConfig({
  // Relative URLs, so the same build works on a domain root and in a subfolder
  base: './',
  server: {
    port: 3000,
    host: '0.0.0.0',
  },
  plugins: [react(), tailwindcss(), appFiles()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
});
