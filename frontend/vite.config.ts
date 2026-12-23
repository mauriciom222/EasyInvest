import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

const proxy = {
  '/auth': 'http://127.0.0.1:3000',
  '/v1': { target: 'http://127.0.0.1:3000', changeOrigin: false },
}

export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  esbuild: { jsx: 'automatic' },
  server: { proxy },
  preview: { proxy },
  build: { target: 'es2022' },
})
