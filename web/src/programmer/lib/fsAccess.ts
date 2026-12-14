/**
 * Abrir una carpeta del disco como proyecto y guardar ahí mismo, con la File
 * System Access API (Chrome/Edge, que ya es el piso por WebUSB). Sin servidor:
 * el navegador pide permiso una vez y escribe donde diga el usuario.
 *
 * Los tipos van a mano, como en `webusb.d.ts`: no todas las versiones de
 * TypeScript traen `showDirectoryPicker`.
 */

export type FsFileHandle = {
  kind: 'file'
  name: string
  getFile(): Promise<File>
  createWritable(): Promise<{
    write(data: string | BufferSource | Blob): Promise<void>
    close(): Promise<void>
  }>
}

export type FsDirectoryHandle = {
  kind: 'directory'
  name: string
  values(): AsyncIterableIterator<FsFileHandle | FsDirectoryHandle>
  getFileHandle(name: string, options?: { create?: boolean }): Promise<FsFileHandle>
  queryPermission?(descriptor: { mode: 'read' | 'readwrite' }): Promise<PermissionState>
  requestPermission?(descriptor: { mode: 'read' | 'readwrite' }): Promise<PermissionState>
}

type PickerWindow = {
  showDirectoryPicker?: (options?: {
    mode?: 'read' | 'readwrite'
    id?: string
  }) => Promise<FsDirectoryHandle>
}

export type FolderFile = { name: string; content: string }

// Keep normalized editor names associated with their original disk names until the folder is closed.
const sourceNames = new WeakMap<FsDirectoryHandle, Map<string, string>>()

export const MAX_FOLDER_FILES = 100
export const MAX_FOLDER_FILE_BYTES = 400_000

export function hasFsAccess(): boolean {
  if (typeof window === 'undefined') return false
  return typeof (window as unknown as PickerWindow).showDirectoryPicker === 'function'
}

/** `null` cuando el usuario cancela el diálogo: no es un error. */
export async function pickProjectFolder(): Promise<FsDirectoryHandle | null> {
  const picker = (window as unknown as PickerWindow).showDirectoryPicker
  if (!picker) throw new Error('FS_UNSUPPORTED')
  try {
    return await picker.call(window, { mode: 'readwrite', id: 'lattice-project' })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    if (/abort/i.test(msg) || (err as { name?: string })?.name === 'AbortError') return null
    throw err
  }
}

function isFileHandle(handle: FsFileHandle | FsDirectoryHandle): handle is FsFileHandle {
  return handle.kind === 'file'
}

/**
 * Lee la carpeta (plana, sin subdirectorios: el proyecto de la app también es
 * plano). `normalize` decide el nombre con el que entra cada archivo, o `null`
 * para dejarlo afuera.
 */
export async function readFolderFiles(
  dir: FsDirectoryHandle,
  normalize: (name: string) => string | null,
  limits = { files: MAX_FOLDER_FILES, bytes: MAX_FOLDER_FILE_BYTES },
): Promise<FolderFile[]> {
  const out: FolderFile[] = []
  const names = new Map<string, string>()
  for await (const entry of dir.values()) {
    if (!isFileHandle(entry)) continue
    const name = normalize(entry.name)
    if (!name) continue
    if (out.length >= limits.files) throw new Error('FS_TOO_MANY_FILES')
    const file = await entry.getFile()
    if (file.size > limits.bytes) throw new Error('FS_FILE_TOO_LARGE')
    names.set(name, entry.name)
    out.push({ name, content: await file.text() })
  }
  out.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
  sourceNames.set(dir, names)
  return out
}

export async function ensureWritePermission(dir: FsDirectoryHandle): Promise<boolean> {
  const query = dir.queryPermission?.bind(dir)
  const request = dir.requestPermission?.bind(dir)
  if (!query || !request) return true
  if ((await query({ mode: 'readwrite' })) === 'granted') return true
  return (await request({ mode: 'readwrite' })) === 'granted'
}

export async function writeFolderFiles(
  dir: FsDirectoryHandle,
  files: FolderFile[],
): Promise<number> {
  const names = sourceNames.get(dir) ?? new Map<string, string>()
  const targets = files.map((file) => names.get(file.name) ?? file.name)
  if (targets.some((name) => !name || /[/\\\\\u0000]/.test(name) || name === '.' || name === '..') ||
      new Set(targets.map((name) => name.toLowerCase())).size !== targets.length) throw new Error('FS_INVALID_NAMES')
  let written = 0
  for (const file of files) {
    const target = names.get(file.name) ?? file.name
    const handle = await dir.getFileHandle(target, { create: true })
    const writable = await handle.createWritable()
    await writable.write(file.content)
    await writable.close()
    names.set(file.name, target)
    written += 1
  }
  sourceNames.set(dir, names)
  return written
}

/** First save chooses a destination, with explicit consent before overwriting existing files.
 * Subsequent saves update that folder. Never removes files or traverses subdirectories.
 */
export async function saveProjectToFolder(
  files: FolderFile[],
  current: FsDirectoryHandle | null,
  confirmOverwrite: (names: string[]) => boolean,
): Promise<{ handle: FsDirectoryHandle; written: number } | null> {
  // Snapshot before the asynchronous native dialog; editor mutations cannot change this save.
  const snapshot = files.map((file) => ({ ...file }))
  if (!snapshot.length) return null
  const handle = current ?? await pickProjectFolder()
  if (!handle) return null
  if (!await ensureWritePermission(handle)) throw new Error('FS_NO_PERMISSION')
  if (!current) {
    const existing = new Set<string>()
    for await (const entry of handle.values()) existing.add(entry.name.toLowerCase())
    const overlaps = snapshot.filter((file) => existing.has(file.name.toLowerCase())).map((file) => file.name)
    if (overlaps.length && !confirmOverwrite(overlaps)) return null
    // A newly selected destination must not inherit a former project\'s normalization map.
    sourceNames.delete(handle)
  }
  return { handle, written: await writeFolderFiles(handle, snapshot) }
}
