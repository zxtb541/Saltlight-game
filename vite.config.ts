import { defineConfig } from 'vite';

// Relative paths and fixed names: the build runs from any folder, and sw.js can list its files.
export default defineConfig({
  base: './',
  build: {
    modulePreload: false,
    rolldownOptions: { output: { entryFileNames: 'app.js', assetFileNames: 'app[extname]' } }
  }
});
