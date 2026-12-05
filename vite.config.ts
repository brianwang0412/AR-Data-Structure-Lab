import { defineConfig } from 'vitest/config';
export default defineConfig({
  base: './',
  build: { rollupOptions: { input: { ar: 'index.html', monitor: 'monitor.html' } } },
  worker: { format: 'es' },
  test: { include: ['tests/unit/**/*.test.ts'] },
});
