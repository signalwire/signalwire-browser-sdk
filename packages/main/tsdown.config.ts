import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm', 'cjs'],
  dts: true,
  clean: true,
  splitting: false,
  sourcemap: true,
  minify: process.env.NODE_ENV === 'production',
  treeshake: true,
  external: ['rxjs', 'rxjs/operators'],
  esbuildOptions(options) {
    options.target = 'es2020';
  },
});
