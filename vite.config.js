import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// `npm run build` bygger én JS- og én CSS-fil, og scripts/assemble.mjs
// legger dem inn i én selvstendig dist/index.html sammen med dataene.
export default defineConfig({
  plugins: [react()],
  build: {
    modulePreload: false,
    cssCodeSplit: false,
    assetsInlineLimit: 100_000_000,
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
        entryFileNames: 'assets/app.js',
        assetFileNames: 'assets/app[extname]',
      },
    },
  },
});
