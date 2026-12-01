import path from 'node:path'
import { defineConfig } from 'vitest/config'

// Unit tests cover the plain TypeScript in src/lib (no React Native in them), so they run in Node.
export default defineConfig({
  resolve: {
    alias: [{ find: /^@\/(.*)$/, replacement: path.resolve(__dirname, 'src/$1') }],
  },
  test: { include: ['src/**/*.test.ts'], environment: 'node' },
})
