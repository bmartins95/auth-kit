import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// The stylesheet is consumed as a standalone `@bmartins95/auth-kit/styles.css` import,
// not injected by the JS bundle, so it is emitted verbatim rather than processed.
function emitStylesheet(): Plugin {
  return {
    name: 'emit-stylesheet',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'styles.css', source: readFileSync(resolve(import.meta.dirname, 'src/styles.css'), 'utf8') });
    },
  };
}

export default defineConfig({
  plugins: [react(), emitStylesheet()],
  build: {
    lib: {
      entry: { index: resolve(import.meta.dirname, 'src/index.ts'), cognito: resolve(import.meta.dirname, 'src/cognito.ts') },
      formats: ['es'],
    },
    rollupOptions: {
      external: [/^react($|\/)/, /^react-dom($|\/)/, /^aws-amplify($|\/)/],
    },
  },
});
