/*
 * Runtime offline del grabador. Es el service worker del programador de Azukar
 * Toolbox (frontend/public/programmer/sw.js) adaptado a la app standalone:
 * allá el scope es '/programmer/' y acá es la carpeta donde se sirve la app
 * ('/' o el BASE_PATH del build). Todas las rutas salen de ese scope, así que
 * este archivo no cambia con el prefijo. JS plano, sin build: nginx lo sirve
 * al lado del index.html.
 *
 * Estrategia (una sola caché, la misma que inspecciona el panel "Usar sin
 * conexión" y que usa el compilador):
 *   - navegación al index: el shell cacheado al instante, y se revalida de fondo.
 *   - yowasp/ y .wasm/.tar: caché primero (inmutables, versión en el paquete).
 *   - assets/, fuentes, favicon y manifest: caché primero (hash de Vite).
 *   - offline-manifest.json: red primero (coordina las actualizaciones).
 *   - el resto: red.
 * "Descargar para usar offline" baja todo lo que lista offline-manifest.json.
 */

const VERSION = 'v4'
const OFFLINE_CACHE = `lattice-programmer-offline-${VERSION}`
const KEEP = [OFFLINE_CACHE]
// 'lattice-' también barre las cachés del service worker anterior
// (lattice-shell-v1 y lattice-wasm-v1). Tiene que coincidir con lib/offline.ts.
const MANAGED_CACHE_PREFIXES = ['lattice-']

const SCOPE = new URL(self.registration.scope).pathname
const SHELL_URL = SCOPE
const MANIFEST_URL = `${SCOPE}offline-manifest.json`

function isManagedCache(name) {
  return MANAGED_CACHE_PREFIXES.some((prefix) => name.startsWith(prefix))
}

self.addEventListener('install', () => self.skipWaiting())

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys()
      await Promise.all(
        names
          .filter((name) => isManagedCache(name) && !KEEP.includes(name))
          .map((name) => caches.delete(name)),
      )
      await self.clients.claim()
    })(),
  )
})

function cacheable(response) {
  return response && response.status === 200 && response.type !== 'opaque'
}

function isTool(url) {
  return url.pathname.startsWith(`${SCOPE}yowasp/`) || /\.(?:wasm|tar)$/i.test(url.pathname)
}

function isShellAsset(url) {
  return (
    url.pathname.startsWith(`${SCOPE}assets/`) ||
    url.pathname.startsWith(`${SCOPE}fonts/`) ||
    url.pathname === `${SCOPE}manifest.webmanifest` ||
    url.pathname === `${SCOPE}favicon.svg`
  )
}

/** El index de la app: la raíz del scope o index.html. Cualquier otra navegación va a la red. */
function isShellNavigation(url) {
  return url.pathname === SCOPE || url.pathname === `${SCOPE}index.html`
}

async function cacheFirst(request) {
  const cache = await caches.open(OFFLINE_CACHE)
  const hit = await cache.match(request)
  if (hit) return hit
  // Cache Storage es la única fuente offline. Se saltea la caché HTTP del
  // navegador para que "Borrar todo lo descargado" borre de verdad.
  const response = await fetch(request, { cache: 'no-store' })
  if (cacheable(response)) await cache.put(request, response.clone())
  return response
}

async function networkFirst(request) {
  const cache = await caches.open(OFFLINE_CACHE)
  try {
    const response = await fetch(request)
    if (cacheable(response)) await cache.put(SHELL_URL, response.clone())
    return response
  } catch (error) {
    const hit = await cache.match(SHELL_URL)
    if (hit) return hit
    throw error
  }
}

async function shellNavigation(event) {
  const cache = await caches.open(OFFLINE_CACHE)
  const hit = await cache.match(SHELL_URL)
  if (!hit) return networkFirst(event.request)

  // El shell cacheado sale al instante. Se revalida de fondo para que un
  // servidor caído no muestre ERR_CONNECTION_REFUSED antes que la app.
  if (self.navigator.onLine !== false) {
    event.waitUntil(
      fetch(event.request)
        .then(async (response) => {
          if (cacheable(response)) await cache.put(SHELL_URL, response.clone())
        })
        .catch(() => undefined),
    )
  }
  return hit
}

async function networkFirstResource(request) {
  const cache = await caches.open(OFFLINE_CACHE)
  try {
    const response = await fetch(request)
    if (cacheable(response)) await cache.put(request, response.clone())
    return response
  } catch (error) {
    const hit = await cache.match(request)
    if (hit) return hit
    throw error
  }
}

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  // Fuera del scope (otra app del mismo dominio): ni se toca.
  if (!url.pathname.startsWith(SCOPE)) return

  if (request.mode === 'navigate') {
    if (isShellNavigation(url)) event.respondWith(shellNavigation(event))
    return
  }
  if (url.pathname === MANIFEST_URL) {
    event.respondWith(networkFirstResource(request))
    return
  }
  if (isTool(url) || isShellAsset(url)) {
    event.respondWith(cacheFirst(request))
  }
})

async function readManifest() {
  const response = await fetch(MANIFEST_URL, { cache: 'no-store' })
  if (!response.ok) throw new Error(`offline manifest: HTTP ${response.status}`)
  const manifest = await response.json()
  if (manifest.cacheVersion !== VERSION) {
    throw new Error(`offline manifest version mismatch: ${manifest.cacheVersion}`)
  }
  return manifest
}

async function downloadOffline(port, force = false) {
  const manifest = await readManifest()
  const resources = manifest.groups.flatMap((group) =>
    group.resources.map((resource) => ({ ...resource, group: group.id })),
  )
  let cursor = 0
  let done = 0
  let doneBytes = 0
  const failures = []

  async function downloadOne(resource) {
    const request = new Request(resource.url, {
      credentials: 'same-origin',
      cache: 'no-store',
    })
    const cache = await caches.open(OFFLINE_CACHE)
    let response = force ? null : await cache.match(request)
    if (!response) {
      response = await fetch(request)
      if (!cacheable(response)) throw new Error(`HTTP ${response.status}`)
      await cache.put(request, response.clone())
    }
    done += 1
    doneBytes += Number(resource.bytes) || 0
    port?.postMessage({
      type: 'PROGRESS',
      group: resource.group,
      url: resource.url,
      done,
      total: resources.length,
      doneBytes,
      totalBytes: manifest.totalBytes,
    })
  }

  async function runner() {
    while (cursor < resources.length) {
      const index = cursor
      cursor += 1
      const resource = resources[index]
      try {
        await downloadOne(resource)
      } catch (error) {
        failures.push({
          url: resource.url,
          message: error instanceof Error ? error.message : String(error),
        })
      }
    }
  }

  await Promise.all([runner(), runner()])
  if (failures.length) {
    port?.postMessage({ type: 'ERROR', failures })
    return
  }
  port?.postMessage({ type: 'DONE', totalBytes: manifest.totalBytes })
}

async function clearOffline() {
  const names = await caches.keys()
  await Promise.all(names.filter(isManagedCache).map((name) => caches.delete(name)))
}

self.addEventListener('message', (event) => {
  const type = event.data?.type
  if (type === 'DOWNLOAD_OFFLINE') {
    const port = event.ports?.[0]
    event.waitUntil(
      downloadOffline(port, event.data?.force === true).catch((error) => {
        port?.postMessage({
          type: 'ERROR',
          failures: [{ url: '', message: error instanceof Error ? error.message : String(error) }],
        })
      }),
    )
    return
  }
  if (type === 'CLEAR_CACHE') {
    event.waitUntil(clearOffline())
  }
})
