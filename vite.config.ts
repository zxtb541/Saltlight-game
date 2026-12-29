import { existsSync } from 'node:fs';
import { defineConfig } from 'vite';

// The words the game is written with are not in this repository. When that file is here, it replaces the plain ones.
const story = new URL('./src/lines.story.ts', import.meta.url).pathname;

// Relative paths and fixed names: the build runs from any folder, and sw.js can list its files.
export default defineConfig({
  base: './',
  resolve: { alias: existsSync(story) ? { '#lines': story } : {} },
  build: {
    modulePreload: false,
    rolldownOptions: { output: { entryFileNames: 'app.js', assetFileNames: 'app[extname]' } }
  }
});
