/**
 * Invariantes del grabador standalone. La carpeta programmer/ es copia de
 * frontend/src/programmer de Azukar Toolbox; este archivo vive afuera para que
 * una nueva sincronización no lo pise. Cubre lo que el Toolbox prueba en su
 * integration.test.ts, adaptado a una app que vive entera bajo BASE_URL
 * ('/' o el BASE_PATH del build) en lugar de '/programmer/'.
 */
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'

import { liveStorageKey } from './programmer/lib/storage.ts'
import { APP_PALETTES, LOCALE_KEY, PALETTE_KEY, THEME_KEY } from './programmer/prefs/types.ts'

function read(file: string): string {
  return readFileSync(file, 'utf8')
}

/** Sin comentarios: las notas de adaptación nombran '/programmer/' a propósito. */
function readCode(file: string): string {
  return read(file)
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

test('offline runtime and service worker follow the BASE_URL scope', () => {
  const runtime = readCode('src/programmer/lib/offline.ts')
  const worker = readCode('public/sw.js')

  assert.match(runtime, /const SCOPE = import\.meta\.env\.BASE_URL/)
  assert.match(runtime, /register\(`\$\{SCOPE\}sw\.js`/)
  assert.match(runtime, /scope: SCOPE/)
  assert.match(runtime, /fetch\(`\$\{SCOPE\}offline-manifest\.json`/)
  assert.match(runtime, /const OFFLINE_CACHE = `lattice-programmer-offline-\$\{CACHE_VERSION\}`/)
  assert.match(runtime, /MANAGED_CACHE_PREFIXES = \['lattice-'\]/)
  assert.match(runtime, /cache\.match\(resource\.url\)/)
  assert.doesNotMatch(runtime, /['`]\/programmer\//)

  assert.match(worker, /const SCOPE = new URL\(self\.registration\.scope\)\.pathname/)
  assert.match(worker, /const OFFLINE_CACHE = `lattice-programmer-offline-\$\{VERSION\}`/)
  assert.match(worker, /MANAGED_CACHE_PREFIXES = \['lattice-'\]/)
  assert.match(worker, /fetch\(request, \{ cache: 'no-store' \}\)/)
  assert.match(worker, /if \(!url\.pathname\.startsWith\(SCOPE\)\) return/)
  assert.doesNotMatch(worker, /SHELL_CACHE|TOOLS_CACHE|HEAVY_CACHE|['`]\/programmer\//)
})

test('the page, the service worker and the build agree on the cache version', () => {
  const runtime = read('src/programmer/lib/offline.ts').match(/const CACHE_VERSION = '(v\d+)'/)?.[1]
  const worker = read('public/sw.js').match(/const VERSION = '(v\d+)'/)?.[1]
  const manifest = read('vite.config.ts').match(/cacheVersion: '(v\d+)'/)?.[1]

  assert.ok(runtime)
  assert.equal(worker, runtime)
  assert.equal(manifest, runtime)
})

test('the build ships YoWASP inside dist/ and the stock nginx serves it as is', () => {
  const vite = read('vite.config.ts')
  const nginx = read('nginx.conf')
  const dockerfile = read('Dockerfile')
  const compose = read('../docker-compose.yml')

  // dist/ sale completo: el build copia las carpetas gen/ de YoWASP.
  assert.match(vite, /YOWASP_PACKAGES = \['yosys', 'nextpnr-ice40'\] as const/)
  assert.match(vite, /fs\.cpSync\(path\.join\(yowaspRoot, pkg, 'gen'\), path\.join\(outDir, 'yowasp', pkg, 'gen'\)/)

  // Caché larga para assets/ y YoWASP; index.html, sw.js y los manifests se revalidan.
  assert.match(nginx, /default\s+"no-cache";/)
  assert.match(nginx, /~\^\/assets\/\s+"public, max-age=31536000, immutable";/)
  assert.match(nginx, /~\^\/yowasp\/\s+"public, max-age=31536000, immutable";/)
  assert.match(nginx, /add_header Cache-Control \$cache_control always;/)
  assert.match(nginx, /location ~ \\\.webmanifest\$ \{\s*default_type application\/manifest\+json;/)

  // El prefijo público solo entra al build; nginx sirve dist/ desde la raíz.
  assert.match(dockerfile, /RUN VITE_BASE_PATH="\$\{BASE_PATH\}\/" npm run build/)
  assert.match(dockerfile, /^FROM nginx:[\w.-]+$/m)
  assert.match(dockerfile, /^COPY --from=build \/web\/dist \/usr\/share\/nginx\/html$/m)
  assert.doesNotMatch(dockerfile, /node_modules\/@yowasp/)

  // Solo en 127.0.0.1: el HTTPS lo pone el Caddy del VPS.
  assert.match(compose, /"127\.0\.0\.1:\$\{WEB_PORT:-8083\}:80"/)
  assert.match(compose, /BASE_PATH: \$\{BASE_PATH:-\}/)
})

test('the library keeps the rewritten BCD counter and PLL examples', () => {
  const examples = read('src/programmer/fpga/examples.ts')
  const modules = read('src/programmer/fpga/exampleModules.ts')

  assert.match(examples, /name: 'mod_counter\.v', content: MOD_COUNTER_VERILOG/)
  assert.match(examples, /name: 'clock_x4\.v', content: CLOCK_X4_VERILOG/)
  assert.match(modules, /module mod_counter #\(/)
  assert.match(modules, /module clock_x4 \(/)
  // Módulos de la versión anterior: si una sincronización con el Toolbox la devuelve, esto falla.
  assert.doesNotMatch(examples + modules, /\b(bcd_digit|tick_enable|pll_48mhz)\b/)
})

test('compiler worker, YoWASP URLs and the PWA follow the build base', () => {
  const vite = read('vite.config.ts')
  const compilerWorker = readCode('src/programmer/fpga/yowaspWorker.ts')
  const manifest = JSON.parse(read('public/manifest.webmanifest')) as Record<string, unknown>
  const index = read('index.html')

  assert.match(vite, /const base = process\.env\.VITE_BASE_PATH/)
  assert.match(vite, /url: `\$\{base\}yowasp\/\$\{pkg\}\/gen\//)
  assert.match(vite, /entryFileNames: 'assets\/workers\/\[name\]-\[hash\]\.js'/)
  assert.match(compilerWorker, /`\$\{import\.meta\.env\.BASE_URL\}yowasp\/yosys\/gen\/bundle\.js`/)
  assert.match(compilerWorker, /`\$\{import\.meta\.env\.BASE_URL\}yowasp\/nextpnr-ice40\/gen\/bundle\.js`/)
  assert.doesNotMatch(compilerWorker, /['`]\/programmer\//)
  assert.equal(manifest.start_url, './')
  assert.equal(manifest.scope, './')
  assert.equal(manifest.display, 'standalone')
  assert.match(index, /<link rel="manifest" href="\/manifest\.webmanifest" \/>/)
})

test('index.html reads the same preference keys the app writes', () => {
  const index = read('index.html')

  for (const key of [THEME_KEY, PALETTE_KEY, LOCALE_KEY]) {
    const live = escapeRegExp(liveStorageKey(key))
    assert.match(index, new RegExp(`localStorage\\.getItem\\('${live}'\\)`), key)
  }
})

test('palettes: bootstrap, shell and CSS agree with the programmer list', () => {
  const index = read('index.html')
  const app = read('src/App.vue')
  const programmerApp = read('src/programmer/ProgrammerApp.vue')
  const palette = read('src/programmer/prefs/palette.ts')
  const styles = read('src/style.css')
  const listed = index.match(/var palettes = \[([^\]]*)\]/)?.[1] ?? ''

  assert.deepEqual([...listed.matchAll(/'([a-z]+)'/g)].map((m) => m[1]), [...APP_PALETTES])
  assert.match(palette, /PALETTE_DEFAULT: AppPalette = 'sandbox'/)
  assert.match(index, /if \(palettes\.indexOf\(p\) === -1\) p = 'sandbox'/)
  assert.match(index, /setAttribute\('data-programmer-palette', p\)/)
  assert.match(app, /const PALETTE_ATTRIBUTE = 'data-programmer-palette'/)
  assert.match(app, /document\.documentElement\.setAttribute\(PALETTE_ATTRIBUTE, palette\)/)
  for (const name of APP_PALETTES.filter((p) => p !== 'sandbox')) {
    assert.match(styles, new RegExp(`:root:is\\([^)]*data-programmer-palette='${name}'`), name)
    assert.match(styles, new RegExp(`:root\\.dark:is\\([^)]*data-programmer-palette='${name}'`), name)
    assert.match(styles, new RegExp(`:root\\[data-programmer-palette='${name}'\\] \\{ --programmer-hue:`), name)
  }
  assert.doesNotMatch(programmerApp, /:data-programmer-palette/)
})

/** Todo import de programmer/ que sale de la carpeta tiene que caer en un shim del shell. */
test('imports that leave programmer/ land on the standalone shims', () => {
  const programmerRoot = path.resolve('src/programmer')
  const srcRoot = path.resolve('src')
  const shims = new Set(
    [
      'src/components/ui/buttonStyles.ts',
      'src/i18n/index.ts',
      'src/playground/starter.ts',
      'src/prefs/theme.ts',
    ].map((file) => path.resolve(file)),
  )
  const importRe =
    /(?:\b(?:import|export)\s[^'"]*?\bfrom\s+|\bimport\s*\(\s*|\bimport\s+)['"]([^'"]+)['"]/g

  function walk(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
      const full = path.join(dir, name)
      if (statSync(full).isDirectory()) return walk(full)
      return /\.(?:ts|vue)$/.test(name) ? [full] : []
    })
  }

  function resolveFile(base: string): string | null {
    for (const candidate of [base, `${base}.ts`, `${base}.vue`, path.join(base, 'index.ts')]) {
      if (existsSync(candidate) && statSync(candidate).isFile()) return candidate
    }
    return null
  }

  const outside: string[] = []
  for (const file of walk(programmerRoot)) {
    for (const match of read(file).matchAll(importRe)) {
      const spec = match[1]!.split('?')[0]!
      let target: string
      if (spec.startsWith('@/')) target = path.join(srcRoot, spec.slice(2))
      else if (spec.startsWith('@programmer/')) target = path.join(programmerRoot, spec.slice(12))
      else if (spec.startsWith('.')) target = path.resolve(path.dirname(file), spec)
      else continue

      const resolved = resolveFile(target)
      const where = `${path.relative(srcRoot, file)} -> ${spec}`
      assert.ok(resolved, `no existe: ${where}`)
      if (!resolved.startsWith(`${programmerRoot}${path.sep}`)) {
        assert.ok(shims.has(resolved), `import fuera de programmer/ sin shim: ${where}`)
        outside.push(resolved)
      }
    }
  }
  assert.ok(outside.length > 0)
})

test('shell locale overrides only touch keys the programmer defines', () => {
  type Messages = { [key: string]: string | Messages }
  const flatten = (obj: Messages, prefix = ''): string[] =>
    Object.entries(obj).flatMap(([key, value]) =>
      typeof value === 'object' ? flatten(value, `${prefix}${key}.`) : [`${prefix}${key}`],
    )

  const shellKeys: Record<string, string[]> = {}
  for (const lang of ['es', 'en']) {
    const shell = flatten(JSON.parse(read(`src/i18n/locales/${lang}.json`)) as Messages)
    const programmer = new Set(
      flatten(JSON.parse(read(`src/programmer/i18n/locales/${lang}.json`)) as Messages),
    )
    for (const key of shell) {
      if (!key.startsWith('shell.')) assert.ok(programmer.has(key), `${lang}: ${key}`)
    }
    shellKeys[lang] = shell.sort()
  }
  assert.deepEqual(shellKeys.es, shellKeys.en)
})

test('the author footer lives in the shell, not in the synced programmer', () => {
  const app = read('src/App.vue')
  const programmerApp = read('src/programmer/ProgrammerApp.vue')

  assert.match(app, /www\.maxisimonazzi\.com\.ar/)
  assert.doesNotMatch(programmerApp, /www\.maxisimonazzi\.com\.ar|linkedin\.com\/in\/maxisimonazzi/)
})

// --- Invariantes del programador, iguales a los del Toolbox ---

test('offline controls can recover, clear compiler memory and refresh after compile', () => {
  const panel = read('src/programmer/components/OfflinePanel.vue')
  const compiler = read('src/programmer/fpga/compile.ts')
  const app = read('src/programmer/ProgrammerApp.vue')

  assert.doesNotMatch(panel, /offlineStatusRef !== 'ready'/)
  assert.match(panel, /resetCompilerWorker\(\)[\s\S]*?clearOfflineCache\(\)/)
  assert.match(compiler, /export function resetCompilerWorker\(\)/)
  assert.match(app, /finally \{[\s\S]*?busyCompile\.value = false[\s\S]*?refreshOfflineStatus\(\)/)
})

test('custom board deletion is exposed with confirmation', () => {
  const selector = read('src/programmer/components/BoardSelector.vue')
  const app = read('src/programmer/ProgrammerApp.vue')
  const boards = read('src/programmer/fpga/boardTypes.ts')

  assert.match(selector, /emit\('remove', id\)/)
  assert.match(boards, /export function removeCustomBoard\(id: string\)/)
  assert.match(app, /pendingDeleteBoard[\s\S]*?@confirm="confirmRemoveCustomBoard"/)
})

test('board selector menu escapes the clipped sidebar and keeps its actions visible', () => {
  const selector = read('src/programmer/components/BoardSelector.vue')

  assert.match(selector, /<Teleport to="body">/)
  assert.match(selector, /class="fixed z-\[60\] overflow-y-auto/)
  assert.match(selector, /menu\.value\?\.contains\(node\)/)
  assert.match(selector, /window\.addEventListener\('scroll', updateMenuPosition, true\)/)
})

test('all programmer modal backdrops resist accidental outside clicks', () => {
  const components = readdirSync('src/programmer/components').filter((name) =>
    /(?:Modal|Panel)\.vue$/.test(name),
  )

  assert.ok(components.length >= 14)
  for (const component of components) {
    const source = read(`src/programmer/components/${component}`)
    assert.doesNotMatch(source, /@click\.self="[^"]*(?:close|open = false)/, component)
  }
})

test('sub-modals stack above AdvancedToolsModal and restore it on close', () => {
  const app = read('src/programmer/ProgrammerApp.vue')
  const advanced = read('src/programmer/components/AdvancedToolsModal.vue')
  const confirm = read('src/programmer/components/ConfirmModal.vue')

  assert.match(advanced, /fixed inset-0 z-50/)
  assert.match(advanced, /v-show="!hidden"/)
  assert.match(confirm, /fixed inset-0 z-\[70\]/)
  for (const modal of ['PllModal.vue', 'IcebramModal.vue', 'HexViewModal.vue', 'ShareModal.vue', 'AboutModal.vue']) {
    const source = read(`src/programmer/components/${modal}`)
    assert.match(source, /fixed inset-0 z-\[60\]/, modal)
  }
  assert.ok(app.indexOf('<AdvancedToolsModal') < app.indexOf('<PllModal'))
  assert.match(app, /:hidden="advancedSubmodalOpen"/)
  assert.match(app, /function onPllAdd\(\)[\s\S]*?closeMenu\(\)/)
})

test('folder toolbar opens the unified library and the old starter reset is gone', () => {
  const app = read('src/programmer/ProgrammerApp.vue')
  const modal = read('src/programmer/components/OpenProjectModal.vue')

  assert.match(app, /@open="showOpenProject = true"/)
  assert.match(app, /<OpenProjectModal/)
  assert.doesNotMatch(app, /showResetConfirm|askResetProject|resetProjectTitle/)
  assert.match(modal, /\['examples', 'files', 'folder', 'blank'\]/)
  assert.match(modal, /type="file"[\s\S]*?multiple/)
  assert.match(modal, /v-for="example in filteredExamples"/)
})

test('project replacement uses the shared confirmation modal instead of a browser dialog', () => {
  const app = read('src/programmer/ProgrammerApp.vue')

  assert.match(app, /pendingProjectReplacement/)
  assert.match(app, /projectActions\.replaceTitle/)
  assert.doesNotMatch(app, /window\.confirm\(t\('projectActions\.replace'\)\)/)
})

test('file deletion confirms and tab closing does not', () => {
  const app = read('src/programmer/ProgrammerApp.vue')
  const closeTab =
    app.match(/function onCloseTab\(name: string\)[\s\S]*?\r?\n}\r?\n\r?\nfunction onAddFile/)?.[0] ?? ''

  assert.match(app, /function onDeleteFile\(name: string\)[\s\S]*?pendingDeleteName\.value = name/)
  assert.match(app, /@confirm="confirmDeleteFile"/)
  assert.match(closeTab, /closeFpgaTab/)
  assert.doesNotMatch(closeTab, /pendingDeleteName/)
})

test('flash auto-verify performs one readback only when selected', () => {
  const app = read('src/programmer/ProgrammerApp.vue')
  const programmer = read('src/programmer/fpga/programmer.ts')
  const programFlow =
    app.match(/async function doProgram\(\)[\s\S]*?\r?\n}\r?\n\r?\nasync function doSram/)?.[0] ?? ''

  assert.match(programFlow, /programIce40Flash\([\s\S]*?verify: autoVerifyRef\.value/)
  assert.doesNotMatch(programFlow, /verifyIce40Flash/)
  assert.match(programmer, /if \(options\?\.verify\) \{[\s\S]*?Verificación OK/)
  const erasedAt = programmer.indexOf('Borrado completado:')
  const writtenAt = programmer.indexOf('Grabación completada:')
  const verifyingAt = programmer.indexOf('Verificando ahora la flash recién grabada')
  assert.ok(erasedAt >= 0 && erasedAt < writtenAt)
  assert.ok(writtenAt < verifyingAt)
})
