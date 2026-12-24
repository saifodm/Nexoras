import { copyFileSync, existsSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

function copyUnrarWasm() {
  const copy = () => {
    const source = resolve(process.cwd(), 'node_modules/node-unrar-js/esm/js/unrar.wasm')
    const destination = resolve(process.cwd(), 'public/unrar.wasm')
    if (!existsSync(source)) throw new Error('node-unrar-js WASM file was not found. Run npm install.')
    mkdirSync(dirname(destination), { recursive: true })
    copyFileSync(source, destination)
  }
  return {
    name: 'nexora-copy-unrar-wasm',
    configureServer() { copy() },
    buildStart() { copy() }
  }
}

export default defineConfig({
  plugins: [react(), copyUnrarWasm()],
  server: { host: '127.0.0.1', port: 5173, strictPort: true },
  build: { rollupOptions: { input: { main: resolve(process.cwd(), 'index.html'), overlay: resolve(process.cwd(), 'nexora-overlay.html') } } }
})
