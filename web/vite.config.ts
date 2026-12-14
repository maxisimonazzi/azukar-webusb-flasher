import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, URL } from 'node:url'

import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import type { OutputAsset, OutputBundle, OutputChunk } from 'rollup'
import type { Plugin } from 'vite'
import { defineConfig } from 'vite'

const root = path.dirname(fileURLToPath(import.meta.url))
const publicRoot = path.resolve(root, 'public')
const yowaspRoot = path.resolve(root, 'node_modules/@yowasp')

// Prefijo público donde se sirve la app, con barra final. '/' = raíz del dominio.
// En prod lo pone el build arg BASE_PATH del Dockerfile (ver docker-compose.yml).
const base = process.env.VITE_BASE_PATH?.trim() || '/'
const YOWASP_PACKAGES = ['yosys', 'nextpnr-ice40'] as const

type OfflineResource = { url: string; bytes: number }
type OfflineGroup = { id: string; resources: OfflineResource[] }

function outputBytes(item: OutputAsset | OutputChunk): number {
  if (item.type === 'chunk') return Buffer.byteLength(item.code)
  return typeof item.source === 'string' ? Buffer.byteLength(item.source) : item.source.byteLength
}

function publicBytes(name: string): number {
  const file = path.join(publicRoot, name)
  return fs.existsSync(file) ? fs.statSync(file).size : 0
}

function yowaspGroup(
  id: string,
  pkg: 'yosys' | 'nextpnr-ice40',
  accept: (name: string) => boolean,
): OfflineGroup {
  const gen = path.join(yowaspRoot, pkg, 'gen')
  const resources = fs.existsSync(gen)
    ? fs
        .readdirSync(gen, { withFileTypes: true })
        .filter((entry) => entry.isFile() && accept(entry.name))
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((entry) => ({
          url: `${base}yowasp/${pkg}/gen/${entry.name}`,
          bytes: fs.statSync(path.join(gen, entry.name)).size,
        }))
    : []
  return { id, resources }
}

/**
 * Inventario de lo que hay que bajar para usar el grabador sin conexión
 * (`offline-manifest.json`, lo lee el panel "Usar sin conexión" y public/sw.js).
 * Es el mismo formato que arma Azukar Toolbox para /programmer/; acá la app
 * entera es el programador, así que entra todo el bundle.
 */
function offlineManifestPlugin(): Plugin {
  return {
    name: 'programmer-offline-manifest',
    generateBundle(_options, bundle: OutputBundle) {
      const files = new Map<string, number>()
      for (const item of Object.values(bundle)) {
        files.set(item.fileName, outputBytes(item))
        // Los workers se compilan aparte: si su archivo todavía no está en el
        // bundle, se lo encuentra por la URL que quedó escrita en el chunk.
        if (item.type === 'chunk') {
          for (const match of item.code.matchAll(/assets\/workers\/[A-Za-z0-9_.-]+/g)) {
            if (!files.has(match[0])) files.set(match[0], 0)
          }
        }
      }

      const shell: OfflineGroup = {
        id: 'assets',
        resources: [
          { url: base, bytes: 0 },
          { url: `${base}manifest.webmanifest`, bytes: publicBytes('manifest.webmanifest') },
          { url: `${base}favicon.svg`, bytes: publicBytes('favicon.svg') },
          ...[...files.entries()]
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([fileName, bytes]) => ({ url: `${base}${fileName}`, bytes })),
        ],
      }
      const groups: OfflineGroup[] = [
        yowaspGroup('core', 'nextpnr-ice40', (name) => name === 'bundle.js' || name.startsWith('icemulti.')),
        yowaspGroup('nextpnr', 'nextpnr-ice40', (name) => name.startsWith('nextpnr-ice40')),
        yowaspGroup('icepack', 'nextpnr-ice40', (name) => name.startsWith('icepack.')),
        yowaspGroup('icepll', 'nextpnr-ice40', (name) => name.startsWith('icepll.')),
        yowaspGroup('icebram', 'nextpnr-ice40', (name) => name.startsWith('icebram.')),
        yowaspGroup('yosys', 'yosys', () => true),
        shell,
      ]
      const totalBytes = groups.reduce(
        (total, group) => total + group.resources.reduce((sum, resource) => sum + resource.bytes, 0),
        0,
      )
      this.emitFile({
        type: 'asset',
        fileName: 'offline-manifest.json',
        source: JSON.stringify({ version: 4, cacheVersion: 'v4', totalBytes, groups }, null, 2),
      })
    },
  }
}

/**
 * YoWASP sale de node_modules: en `vite dev` lo sirve este middleware y
 * `vite build` copia las carpetas gen/ a dist/yowasp/. Así dist/ queda
 * completo y cualquier servidor estático lo sirve tal cual (nginx, `vite preview`).
 */
function yowaspStaticPlugin(): Plugin {
  const prefix = `${base}yowasp/`
  let outDir = ''
  let building = false

  function middleware(
    req: import('http').IncomingMessage,
    res: import('http').ServerResponse,
    next: () => void,
  ) {
    const pathname = decodeURIComponent((req.url ?? '').split('?')[0] ?? '')
    if (!pathname.startsWith(prefix)) {
      next()
      return
    }
    const match = pathname.slice(prefix.length).match(/^(yosys|nextpnr-ice40)\/(.+)$/)
    if (!match) {
      next()
      return
    }
    const pkgRoot = path.resolve(yowaspRoot, match[1]!)
    const file = path.resolve(pkgRoot, match[2]!)
    if (!file.startsWith(`${pkgRoot}${path.sep}`) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      res.statusCode = 404
      res.end('not found')
      return
    }
    const ext = path.extname(file).toLowerCase()
    res.setHeader(
      'Content-Type',
      ext === '.wasm'
        ? 'application/wasm'
        : ext === '.js'
          ? 'application/javascript; charset=utf-8'
          : 'application/octet-stream',
    )
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
    fs.createReadStream(file).pipe(res)
  }

  return {
    name: 'yowasp-static',
    configResolved(config) {
      building = config.command === 'build'
      outDir = path.resolve(config.root, config.build.outDir)
    },
    configureServer(server) {
      server.middlewares.use(middleware)
    },
    closeBundle() {
      if (!building) return
      for (const pkg of YOWASP_PACKAGES) {
        fs.cpSync(path.join(yowaspRoot, pkg, 'gen'), path.join(outDir, 'yowasp', pkg, 'gen'), {
          recursive: true,
        })
      }
    },
  }
}

export default defineConfig({
  base,
  plugins: [vue(), tailwindcss(), yowaspStaticPlugin(), offlineManifestPlugin()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // La carpeta programmer/ es copia de frontend/src/programmer de Azukar
      // Toolbox y usa este alias, igual que allá.
      '@programmer': fileURLToPath(new URL('./src/programmer', import.meta.url)),
    },
  },
  worker: {
    format: 'es',
    rollupOptions: {
      output: {
        entryFileNames: 'assets/workers/[name]-[hash].js',
        chunkFileNames: 'assets/workers/[name]-[hash].js',
        assetFileNames: 'assets/workers/[name]-[hash][extname]',
      },
    },
  },
  optimizeDeps: {
    exclude: ['@yowasp/yosys', '@yowasp/nextpnr-ice40'],
  },
  build: {
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/@codemirror') || id.includes('node_modules/codemirror')) {
            return 'codemirror'
          }
        },
      },
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
  },
})
