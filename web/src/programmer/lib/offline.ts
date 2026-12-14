import { ref } from 'vue'

export type OfflineStatus = 'unsupported' | 'off' | 'registering' | 'ready' | 'failed'
export type OfflineGroupId =
  | 'core'
  | 'nextpnr'
  | 'icepack'
  | 'icepll'
  | 'icebram'
  | 'yosys'
  | 'assets'

type OfflineResource = { url: string; bytes: number }
type OfflineManifestGroup = { id: OfflineGroupId; resources: OfflineResource[] }
type OfflineManifest = {
  version: number
  cacheVersion: string
  totalBytes: number
  groups: OfflineManifestGroup[]
}

export type OfflineGroupState = {
  id: OfflineGroupId
  bytes: number
  cachedBytes: number
  count: number
  cachedCount: number
  complete: boolean
}

export type OfflineProgress = {
  done: number
  total: number
  doneBytes: number
  totalBytes: number
  group: OfflineGroupId | null
}

export const offlineStatusRef = ref<OfflineStatus>('off')
export const offlineBytesRef = ref<number | null>(null)
export const offlineTotalBytesRef = ref<number | null>(null)
export const offlineGroupsRef = ref<OfflineGroupState[]>([])
export const offlineReadyRef = ref(false)
export const offlineDownloadingRef = ref(false)
export const offlineErrorRef = ref('')
export const offlineProgressRef = ref<OfflineProgress>({
  done: 0,
  total: 0,
  doneBytes: 0,
  totalBytes: 0,
  group: null,
})

let registration: ServiceWorkerRegistration | null = null
let currentManifest: OfflineManifest | null = null

// Standalone: la app entera es el programador y vive bajo BASE_URL ('/' o el
// BASE_PATH del build, con barra final). En Azukar Toolbox todo esto cuelga de
// '/programmer/'. Los nombres de caché tienen que coincidir con public/sw.js.
const SCOPE = import.meta.env.BASE_URL
const CACHE_VERSION = 'v4'
const OFFLINE_CACHE = `lattice-programmer-offline-${CACHE_VERSION}`
// 'lattice-' también barre las cachés del service worker anterior
// (lattice-shell-v1 y lattice-wasm-v1).
const MANAGED_CACHE_PREFIXES = ['lattice-'] as const

function isManagedCache(name: string): boolean {
  return MANAGED_CACHE_PREFIXES.some((prefix) => name.startsWith(prefix))
}

function isProgrammerPath(): boolean {
  const path = window.location.pathname
  return path === SCOPE.replace(/\/$/, '') || path.startsWith(SCOPE)
}

async function readManifest(): Promise<OfflineManifest> {
  const response = await fetch(`${SCOPE}offline-manifest.json`, { cache: 'no-store' })
  if (!response.ok) throw new Error(`offline manifest: HTTP ${response.status}`)
  const manifest = (await response.json()) as OfflineManifest
  if (manifest.cacheVersion !== CACHE_VERSION) {
    throw new Error(`offline manifest version mismatch: ${manifest.cacheVersion}`)
  }
  currentManifest = manifest
  return manifest
}

async function waitForActive(reg: ServiceWorkerRegistration): Promise<ServiceWorker> {
  const worker = reg.installing ?? reg.waiting
  if (!worker) {
    if (reg.active) return reg.active
    throw new Error('service worker unavailable')
  }
  if (worker.state === 'activated') return worker
  await new Promise<void>((resolve, reject) => {
    const onState = () => {
      if (worker.state === 'activated') {
        worker.removeEventListener('statechange', onState)
        resolve()
      } else if (worker.state === 'redundant') {
        worker.removeEventListener('statechange', onState)
        reject(new Error('service worker became redundant'))
      }
    }
    worker.addEventListener('statechange', onState)
  })
  return worker
}

export async function initOffline(): Promise<void> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    offlineStatusRef.value = 'unsupported'
    return
  }
  if (!import.meta.env.PROD || !isProgrammerPath()) {
    offlineStatusRef.value = 'off'
    return
  }
  offlineStatusRef.value = 'registering'
  offlineErrorRef.value = ''
  try {
    // An already-active worker is enough to start offline. Calling register()
    // first makes browsers attempt a network update and can mark a perfectly
    // usable offline installation as failed.
    registration = (await navigator.serviceWorker.getRegistration(SCOPE)) ?? null
    if (!registration) {
      registration = await navigator.serviceWorker.register(`${SCOPE}sw.js`, {
        scope: SCOPE,
        updateViaCache: 'none',
      })
    } else if (navigator.onLine) {
      // Upgrade an older worker before inspecting/downloading its caches. This
      // prevents an older generation from filling a cache the current UI ignores.
      await registration.update().catch(() => undefined)
    }
    await waitForActive(registration)
    offlineStatusRef.value = 'ready'
    await refreshOfflineStatus()
  } catch (error) {
    offlineStatusRef.value = 'failed'
    offlineErrorRef.value = error instanceof Error ? error.message : String(error)
  }
}

export async function refreshOfflineStatus(): Promise<void> {
  try {
    const manifest = await readManifest()
    // Shell, worker and YoWASP live in one authoritative cache. The compiler,
    // the status panel and manual download all inspect this exact container.
    const cache = await caches.open(OFFLINE_CACHE)
    const groups: OfflineGroupState[] = []
    let cachedTotal = 0
    for (const group of manifest.groups) {
      let cachedCount = 0
      let cachedBytes = 0
      for (const resource of group.resources) {
        // Never use caches.match(): it searches every cache on the origin and
        // previously reported legacy resources that the compiler could not use.
        const hit = await cache.match(resource.url)
        if (!hit) continue
        cachedCount += 1
        cachedBytes += resource.bytes
      }
      const bytes = group.resources.reduce((sum, resource) => sum + resource.bytes, 0)
      cachedTotal += cachedBytes
      groups.push({
        id: group.id,
        bytes,
        cachedBytes,
        count: group.resources.length,
        cachedCount,
        complete: group.resources.length > 0 && cachedCount === group.resources.length,
      })
    }
    offlineGroupsRef.value = groups
    offlineBytesRef.value = cachedTotal
    offlineTotalBytesRef.value = manifest.totalBytes
    offlineReadyRef.value = groups.length > 0 && groups.every((group) => group.complete)
    offlineErrorRef.value = ''
  } catch (error) {
    offlineReadyRef.value = false
    offlineErrorRef.value = error instanceof Error ? error.message : String(error)
  }
}

export async function downloadOffline(force = false): Promise<void> {
  // Ask for durable storage while this function still runs from the user's
  // click. Browsers may decline it, but accepting it makes the ~304 MiB tool
  // cache much less likely to be evicted automatically on mobile devices.
  const persistenceRequest = navigator.storage?.persist?.().catch(() => false)
  offlineErrorRef.value = ''
  offlineDownloadingRef.value = true
  offlineProgressRef.value = {
    done: 0,
    total: 0,
    doneBytes: 0,
    totalBytes: offlineTotalBytesRef.value ?? 0,
    group: null,
  }
  try {
    await persistenceRequest
    if (!registration) await initOffline()
    const reg = registration
    if (!reg) throw new Error('service worker unavailable')
    const worker = await waitForActive(reg)
    const channel = new MessageChannel()
    await new Promise<void>((resolve, reject) => {
      channel.port1.onmessage = (event: MessageEvent) => {
        const message = event.data as {
          type?: string
          group?: OfflineGroupId
          done?: number
          total?: number
          doneBytes?: number
          totalBytes?: number
          failures?: { url: string; message: string }[]
        }
        if (message.type === 'PROGRESS') {
          offlineProgressRef.value = {
            done: message.done ?? 0,
            total: message.total ?? 0,
            doneBytes: message.doneBytes ?? 0,
            totalBytes: message.totalBytes ?? 0,
            group: message.group ?? null,
          }
          return
        }
        if (message.type === 'DONE') {
          resolve()
          return
        }
        if (message.type === 'ERROR') {
          const detail = message.failures?.[0]
          reject(new Error(detail ? `${detail.url}: ${detail.message}` : 'offline download failed'))
        }
      }
      worker.postMessage({ type: 'DOWNLOAD_OFFLINE', force }, [channel.port2])
    })
    await refreshOfflineStatus()
  } catch (error) {
    offlineErrorRef.value = error instanceof Error ? error.message : String(error)
    throw error
  } finally {
    offlineDownloadingRef.value = false
  }
}

export async function clearOfflineCache(): Promise<void> {
  registration?.active?.postMessage({ type: 'CLEAR_CACHE' })
  try {
    const names = await caches.keys()
    await Promise.all(
      names
        .filter(isManagedCache)
        .map((name) => caches.delete(name)),
    )
  } finally {
    offlineReadyRef.value = false
    offlineBytesRef.value = 0
    if (currentManifest) {
      offlineTotalBytesRef.value = currentManifest.totalBytes
      offlineGroupsRef.value = currentManifest.groups.map((group) => ({
        id: group.id,
        bytes: group.resources.reduce((sum, resource) => sum + resource.bytes, 0),
        cachedBytes: 0,
        count: group.resources.length,
        cachedCount: 0,
        complete: false,
      }))
    } else {
      offlineGroupsRef.value = []
    }
  }
}

export function formatBytes(bytes: number | null): string {
  if (bytes == null || bytes <= 0) return '—'
  const mb = bytes / 1024 / 1024
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`
  if (mb >= 1) return `${mb.toFixed(mb >= 100 ? 0 : 1)} MB`
  return `${(bytes / 1024).toFixed(0)} KB`
}
