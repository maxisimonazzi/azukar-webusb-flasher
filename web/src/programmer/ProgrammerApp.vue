<script setup lang="ts">
import { computed, markRaw, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import AboutModal from '@programmer/components/AboutModal.vue'
import AdvancedToolsModal from '@programmer/components/AdvancedToolsModal.vue'
import PaletteSelector from '@programmer/components/PaletteSelector.vue'
import ProgrammerToolbar from '@programmer/components/ProgrammerToolbar.vue'
import QuickStatusBanner from '@programmer/components/QuickStatusBanner.vue'
import SplitEditor from '@programmer/components/SplitEditor.vue'
import AppButton from '@programmer/components/ui/AppButton.vue'
import BoardHelpModal from '@programmer/components/BoardHelpModal.vue'
import BoardSelector from '@programmer/components/BoardSelector.vue'
import ConfirmModal from '@programmer/components/ConfirmModal.vue'
import CustomBoardModal from '@programmer/components/CustomBoardModal.vue'
import ExportProjectModal from '@programmer/components/ExportProjectModal.vue'
import HelpModal from '@programmer/components/HelpModal.vue'
import HexViewModal from '@programmer/components/HexViewModal.vue'
import IcebramModal from '@programmer/components/IcebramModal.vue'
import OpenProjectModal from '@programmer/components/OpenProjectModal.vue'
import PcfIssueModal from '@programmer/components/PcfIssueModal.vue'
import PllModal from '@programmer/components/PllModal.vue'
import ProblemsPanel from '@programmer/components/ProblemsPanel.vue'
import OfflinePanel from '@programmer/components/OfflinePanel.vue'
import ResourcePanel from '@programmer/components/ResourcePanel.vue'
import ShareModal from '@programmer/components/ShareModal.vue'
import SwapLabel from '@programmer/components/ui/SwapLabel.vue'
import UartPlot from '@programmer/components/UartPlot.vue'
import { setActiveBoard } from '@programmer/fpga/activeBoard'
import {
  customBoardProfiles,
  LISTED_BOARDS,
  loadBoardId,
  resolveBoard,
} from '@programmer/fpga/boardCatalog'
import {
  addCustomBoard,
  DEFAULT_BOARD_ID,
  emptyCustomDraft,
  removeCustomBoard,
  saveBoardId,
  type BoardProfile,
  type CustomBoardDraft,
} from '@programmer/fpga/boardTypes'
import {
  cancelCompile,
  checkFpga,
  compileFpga,
  fetchCompileArtifact,
  generateBramHex,
  runBramSwap,
  runPll,
  type CompileBoard,
} from '@programmer/fpga/compile'
import { ARTIFACT_NAMES, type ArtifactName } from '@programmer/fpga/compileProtocol'
import { parseToolLog } from '@programmer/fpga/diagnostics'
import {
  hexPairMismatch,
  inspectHexFile,
  parseIcepllOutput,
  validatePllRequest,
  type PllRequest,
  type PllSummary,
} from '@programmer/fpga/icetools'
import {
  parsePnrReport,
  parseYosysStat,
  type BuildRecord,
  type PnrReport,
  type YosysStat,
} from '@programmer/fpga/pnrReport'
import { checkPcf, findTopPorts, parsePcf, parsePcfFrequencies } from '@programmer/fpga/pcfCheck'
import {
  countProblems,
  fromPcfProblems,
  fromToolDiagnostics,
  marksForFile,
  mergeProblems,
  type Problem,
} from '@programmer/fpga/problems'
import {
  buildShareUrl,
  decodeShareProject,
  encodeShareProject,
  readShareCode,
  type ShareProject,
} from '@programmer/fpga/shareLink'
import { describeDiff } from '@programmer/fpga/binCompare'
import {
  AZUKAR_EXAMPLES,
  azukarExampleProject,
  blankProject,
  type FpgaExample,
} from '@programmer/fpga/examples'
import {
  addFpgaFile,
  binDownloadName,
  closeFpgaTab,
  deleteFpgaFile,
  getAllowedImportExtensions,
  normalizeFpgaFilename,
  openFpgaTab,
  pickPcfFile,
  projectZipDownloadName,
  PROJECT_PCF,
  renameFpgaFile,
  reorderFpgaFile,
  sanitizeImportName,
  uniquifyFpgaName,
  visibleFpgaTabs,
  type PcfIssue,
} from '@programmer/fpga/files'
import { FLASH_CONSOLE_BYTES, formatHexDump, toIntelHex } from '@programmer/fpga/flashDump'
import { trimIce40Image } from '@programmer/fpga/flashPlan'
import {
  closeMpsseSession,
  connectMpsse,
  disconnectMpsse,
  eraseIce40Flash,
  onMpsseConnectionChange,
  programIce40Flash,
  bitbangIce40Sram,
  readFtdiConfigEeprom,
  readIce40Flash,
  resetIce40FromFlash,
  verifyIce40Flash,
} from '@programmer/fpga/programmer'
import {
  BLINKY_TOP,
  cloneStarterFiles,
  filesMatchStarter,
  projectStarter,
} from '@programmer/fpga/starter'
import {
  UART_BAUD_DEFAULT,
  UART_BAUDS,
  hasWebSerial,
  openUartSession,
  type UartSession,
} from '@programmer/fpga/uart'
import {
  clearUartState,
  createPlotSeries,
  createUartState,
  parsePlotValues,
  pushPlotSample,
  pushUartChunk,
  renderUartHex,
  renderUartText,
  UART_LINE_ENDINGS,
  withLineEnding,
  type UartLineEnding,
} from '@programmer/fpga/uartView'
import { classifyUsbError, usbBannerKey } from '@programmer/fpga/usbErrors'
import { verilogFilesFromZip, verilogFilesToZip } from '@programmer/fpga/zipVerilog'
import { setEditorProjectContext } from '@programmer/lib/editorComplete'
import {
  saveProjectToFolder,
  hasFsAccess,
  pickProjectFolder,
  readFolderFiles,
  type FsDirectoryHandle,
} from '@programmer/lib/fsAccess'
import { isFirefox, WEBSERIAL_FIREFOX_ADDON_URL } from '@programmer/lib/isFirefox'
import { refreshOfflineStatus } from '@programmer/lib/offline'
import { readSession, writeSession } from '@programmer/lib/storage'
import {
  autoCheckRef,
  autoVerifyRef,
  uartHexRef,
  uartTimestampsRef,
} from '@programmer/prefs/ide'
import {
  editorFontSizeRef,
  setEditorFontSizePreference,
} from '@programmer/prefs/editorFont'
import { FIREFOX_NOTICE_KEY } from '@programmer/prefs/types'

type DumpDest = 'console' | 'bin' | 'hex'
/** Pestañas del panel derecho: problemas, recursos, UART y consola. */
type RightTab = 'problems' | 'resources' | 'uart' | 'log'
type UsbAction =
  | 'connect'
  | 'disconnect'
  | 'reconnect'
  | 'program'
  | 'sram'
  | 'erase'
  | 'reset'
  | 'read'
  | 'eeprom'
type UploadThen = 'flash' | 'sram'

const { t } = useI18n()
const initialBoard = resolveBoard(loadBoardId())
setActiveBoard(initialBoard)
const initialStarter = projectStarter(initialBoard)
const boardId = ref(initialBoard.id)
const customBoards = ref(customBoardProfiles())
const customDraft = ref<CustomBoardDraft>(emptyCustomDraft())
const pendingDeleteBoard = ref<BoardProfile | null>(null)
const helpBoard = ref<BoardProfile | null>(null)
const showHelp = ref(false)
const showAbout = ref(false)
const showCustomModal = ref(false)
const pendingDeleteName = ref<string | null>(null)
const files = ref(cloneStarterFiles(initialStarter))
const activeName = ref(initialStarter.files[0]?.name ?? '')
const top = ref(initialStarter.top)
const pcfIssue = ref<PcfIssue | null>(null)
const showOpenProject = ref(false)
const projectOpenError = ref('')
watch(showOpenProject, (open) => { if (open) projectOpenError.value = '' })
const pendingProjectReplacement = shallowRef<(() => void) | null>(null)
const bin = shallowRef<Uint8Array | null>(null)
const logText = ref('')
const busyCompile = ref(false)
const usbAction = ref<UsbAction | null>(null)
const boardConnected = ref(false)
const lastUsbFail = ref<import('@programmer/fpga/usbErrors').UsbFailKind | null>(null)
const uploadThen = ref<UploadThen | null>(null)
const progressDone = ref(0)
const progressTotal = ref(0)
const progressLabel = ref('')
const showNoBin = ref(false)
const showFirefoxNotice = ref(false)
const showAdvancedTools = ref(false)
const lastSuccessMsg = ref<string | null>(null)
const lastErrorMsg = ref<string | null>(null)
const compileBinLink = ref<{ n: number; name: string } | null>(null)
const renaming = ref<string | null>(null)
const renameDraft = ref('')
const renameWhere = ref<'tree' | 'tabs' | null>(null)
const treeRenameInput = ref<HTMLInputElement | null>(null)
const showExportModal = ref(false)
let renameReady = false
const fileInput = ref<HTMLInputElement | null>(null)
const logEl = ref<HTMLElement | null>(null)
const uartEl = ref<HTMLElement | null>(null)
const uartConnected = ref(false)
const uartBusy = ref(false)
const uartBaud = ref<(typeof UART_BAUDS)[number]>(UART_BAUD_DEFAULT)
let uartSession: UartSession | null = null
let uartRaf: number | null = null
const editorFontPx = editorFontSizeRef
const binObjectUrl = ref<string | null>(null)
let stopConnectionWatch: (() => void) | null = null
let logRaf: number | null = null
const logPending: string[] = []

// ---- Modo IDE ------------------------------------------------------------
const editorRef = ref<InstanceType<typeof SplitEditor> | null>(null)
const rightTab = ref<RightTab>('log')
/** Lo que dijeron Yosys y nextpnr en el último compile o revisión. */
const toolProblems = ref<Problem[]>([])
const report = ref<PnrReport | null>(null)
const stat = ref<YosysStat | null>(null)
const buildHistory = ref<BuildRecord[]>([])
const checking = ref(false)
/** El WASM ya se bajó al menos una vez: recién ahí conviene revisar solo. */
const yosysWarm = ref(false)
/** Cambió algo desde la última revisión: el indicador lo dice. */
const checkDirty = ref(true)
let checkTimer: ReturnType<typeof setTimeout> | null = null

// Compartir por link
const showShare = ref(false)
const shareUrl = ref('')
const pendingShare = ref<ShareProject | null>(null)

// Asistente de PLL
const showPll = ref(false)
const pllBusy = ref(false)
const pllSummary = ref<PllSummary | null>(null)
const pllVerilog = ref<string | null>(null)
const pllError = ref<string | null>(null)
const pllFileName = ref('pll.v')

// Cambiar ROM (icebram)
const showBram = ref(false)
const bramBusy = ref(false)
const bramError = ref<string | null>(null)
const bramNote = ref<string | null>(null)
const hasBitstream = ref(false)

// Visor hexadecimal
const showHexView = ref(false)
const hexTitle = ref('')
const hexData = shallowRef<Uint8Array | null>(null)

// Carpeta del disco (File System Access)
const folderSaving = ref(false)
const folderHandle = shallowRef<FsDirectoryHandle | null>(null)
const folderName = ref('')
const fsSupported = hasFsAccess()

// Consola UART
const uartState = createUartState()
const uartVersion = ref(0)
const plotSeries = createPlotSeries()
const plotVersion = ref(0)
const showPlot = ref(false)
const uartInput = ref('')
const uartEnding = ref<UartLineEnding>('lf')
const uartSendHistory: string[] = []
let uartHistoryAt = -1
const uartPendingChunks: { bytes: Uint8Array; text: string; ts: number }[] = []

const usbBusy = computed(() => usbAction.value != null)
const advancedSubmodalOpen = computed(
  () =>
    showPll.value ||
    showBram.value ||
    showHexView.value ||
    showShare.value ||
    showAbout.value ||
    showNoBin.value,
)
const showReconnect = computed(() => {
  const k = lastUsbFail.value
  return !usbBusy.value && (k === 'short_read' || k === 'winusb' || k === 'timeout')
})
const progressPct = computed(() => {
  if (progressTotal.value <= 0) return 0
  return Math.min(100, Math.round((progressDone.value / progressTotal.value) * 100))
})
const activeFile = computed(
  () => files.value.find((f) => f.name === activeName.value && f.open) ?? null,
)
const lineCount = computed(() => {
  const text = activeFile.value?.content ?? ''
  if (!text) return 0
  return text.split('\n').length
})

const lineCountLabel = computed(() => t('editor.lineCount', { n: lineCount.value }))
const webserialAddonUrl = WEBSERIAL_FIREFOX_ADDON_URL

// ---- Problemas: lo que dicen las herramientas + el cruce PCF ↔ top --------

const projectFiles = computed(() =>
  files.value.map((f) => ({ name: f.name, content: f.content })),
)

const hexFiles = computed(() =>
  projectFiles.value.filter((f) => f.name.toLowerCase().endsWith('.hex')),
)

/**
 * Se recalcula con cada tecla y no cuesta nada: los errores de pines aparecen
 * antes de compilar, que es donde duelen menos.
 */
const pcfProblems = computed(() => {
  const pick = pickPcfFile(files.value)
  if (pick.kind !== 'ok') return []
  const found = findTopPorts(projectFiles.value, top.value.trim() || BLINKY_TOP)
  return checkPcf({
    ports: found.ports,
    constraints: parsePcf(pick.file.content),
    pcfName: pick.file.name,
    topName: top.value.trim() || BLINKY_TOP,
    topFile: found.file,
  })
})

const problems = computed(() =>
  mergeProblems(toolProblems.value, fromPcfProblems(pcfProblems.value)),
)

/**
 * Relojes con `set_frequency` en el PCF. Sin esa línea nextpnr compara contra
 * su default de 12 MHz y el PASA del panel no significa nada.
 */
const constrainedClocks = computed(() => {
  const pick = pickPcfFile(files.value)
  if (pick.kind !== 'ok') return []
  return parsePcfFrequencies(pick.file.content).map((f) => f.net)
})
const problemCounts = computed(() => countProblems(problems.value))

function marksForFileName(fileName: string) {
  return marksForFile(problems.value, fileName)
}

function onUpdateFileContent(name: string, content: string) {
  files.value = files.value.map((f) => (f.name === name ? { ...f, content } : f))
}

/** Traduce el log de las herramientas a problemas con archivo y línea. */
function readToolLog(log: string) {
  const pick = pickPcfFile(files.value)
  const diags = parseToolLog(log.split('\n'), {
    files: files.value.map((f) => f.name),
    pcfName: pick.kind === 'ok' ? pick.file.name : undefined,
  })
  toolProblems.value = fromToolDiagnostics(diags)
}

function openProblem(problem: Problem) {
  if (!problem.file) return
  if (!files.value.some((f) => f.name === problem.file)) return
  onOpenFile(problem.file)
  if (problem.line == null) return
  void nextTick(() => editorRef.value?.jumpToLine(problem.line as number))
}

// ---- Revisión rápida (Yosys sin place & route) ----------------------------

/** Estado del indicador de revisión, al lado de las pestañas. */
const checkState = computed<'checking' | 'stale' | 'clean'>(() => {
  if (checking.value) return 'checking'
  return checkDirty.value ? 'stale' : 'clean'
})

async function onCheck(manual = false) {
  if (busyCompile.value || checking.value) return
  checking.value = true
  try {
    const result = await checkFpga(projectFiles.value, top.value.trim() || BLINKY_TOP)
    if (result.status === 'skipped') return
    yosysWarm.value = true
    checkDirty.value = false
    readToolLog(result.log)
    if (manual) {
      const { errors, warnings } = problemCounts.value
      appendLog(
        errors > 0 || warnings > 0
          ? t('ide.checkFound', { errors, warnings })
          : t('ide.checkClean'),
      )
      if (errors > 0 || warnings > 0) rightTab.value = 'problems'
    }
  } catch (err) {
    if (manual) appendLog(compileErrorMessage(err))
  } finally {
    checking.value = false
  }
}

/** Al dejar de escribir. Solo cuando el WASM ya está en el navegador. */
function scheduleCheck() {
  if (checkTimer != null) clearTimeout(checkTimer)
  checkDirty.value = true
  if (!autoCheckRef.value || !yosysWarm.value) return
  checkTimer = setTimeout(() => {
    checkTimer = null
    void onCheck(false)
  }, 900)
}

function onEditorSave() {
  void onCheck(true)
}

function onCancelCompile() {
  if (!cancelCompile()) return
  // Al matar el worker se va con él el `.asc` del último compile: icebram ya no
  // tiene con qué trabajar hasta que se compile de nuevo.
  hasBitstream.value = false
  appendLog(t('ide.cancelled'))
}

function logNeedWebSerial() {
  if (isFirefox()) {
    appendLog(t('fpga.needWebSerialFirefox'))
    appendLog(WEBSERIAL_FIREFOX_ADDON_URL)
    return
  }
  appendLog(t('fpga.needWebSerial'))
}

function dismissFirefoxNotice() {
  showFirefoxNotice.value = false
  try {
    writeSession(FIREFOX_NOTICE_KEY, '1')
  } catch {
    /* private mode */
  }
}

function bumpFont(delta: number) {
  setEditorFontSizePreference(editorFontPx.value + delta)
}

function onOpenFile(name: string) {
  files.value = openFpgaTab(files.value, name)
  activeName.value = name
}

function onReorderTab(fromName: string, beforeName: string | null) {
  files.value = reorderFpgaFile(files.value, fromName, beforeName)
}

function onCloseTab(name: string) {
  if (renaming.value === name) cancelRename()
  files.value = closeFpgaTab(files.value, name)
  if (activeName.value !== name) return
  const next = visibleFpgaTabs(files.value)[0]
  activeName.value = next?.name ?? ''
}

function onAddFile() {
  const next = addFpgaFile(files.value)
  if (next.length === files.value.length) return
  files.value = next
  const added = next[next.length - 1]
  if (added) {
    activeName.value = added.name
    beginRename(added.name, 'tabs')
  }
}

function onDeleteFile(name: string) {
  pendingDeleteName.value = name
}

function onSidebarFileMouseDown(ev: MouseEvent) {
  if (ev.button === 1) ev.preventDefault()
}

function onSidebarFileAuxClick(ev: MouseEvent, name: string) {
  if (ev.button !== 1) return
  if (renaming.value === name && renameWhere.value === 'tree') return
  ev.preventDefault()
  onDeleteFile(name)
}

function confirmDeleteFile() {
  const name = pendingDeleteName.value
  pendingDeleteName.value = null
  if (!name) return
  const next = deleteFpgaFile(files.value, name)
  files.value = next
  if (renaming.value === name) {
    renaming.value = null
    renameWhere.value = null
  }
  if (activeName.value === name) {
    const open = visibleFpgaTabs(next)[0]
    activeName.value = open?.name ?? next[0]?.name ?? ''
  }
}

function getTreeRenameElement(): HTMLInputElement | null {
  const raw = treeRenameInput.value
  if (!raw) return null
  if (Array.isArray(raw)) return (raw[0] as HTMLInputElement) ?? null
  return raw as HTMLInputElement
}

async function beginRename(name: string, where: 'tree' | 'tabs') {
  if (renaming.value && renaming.value !== name) commitRename()
  renaming.value = name
  renameWhere.value = where
  renameDraft.value = name.endsWith('.v') ? name.replace(/\.v$/i, '') : name
  renameReady = true
  if (where !== 'tree') return
  await nextTick()
  const el = getTreeRenameElement()
  if (el && typeof el.focus === 'function') {
    el.focus()
    el.select()
  }
}

function commitRename() {
  if (!renameReady) return
  const from = renaming.value
  if (!from) return
  renameReady = false
  const next = renameFpgaFile(files.value, from, renameDraft.value)
  const to = normalizeFpgaFilename(renameDraft.value)
  files.value = next
  if (to && next.some((f) => f.name === to)) {
    if (activeName.value === from) activeName.value = to
  }
  renaming.value = null
  renameWhere.value = null
}

function cancelRename() {
  renameReady = false
  renaming.value = null
  renameWhere.value = null
}

function onRenameKey(ev: KeyboardEvent) {
  if (ev.key === 'Enter') {
    ev.preventDefault()
    commitRename()
    return
  }
  if (ev.key === 'Escape') {
    ev.preventDefault()
    cancelRename()
  }
}

function onExportZip() {
  showExportModal.value = true
}

function handleConfirmExport(projectName: string) {
  const zip = verilogFilesToZip(projectFiles.value)
  const zipName = projectZipDownloadName(projectName)
  downloadNamed(zipName, new Blob([zip], { type: 'application/zip' }))
  showExportModal.value = false
}

async function onAddProjectFiles(picked: File[]) {
  const allowedExts = getAllowedImportExtensions()
  const taken = new Set(files.value.map((file) => file.name))
  const imported: typeof files.value = []
  const renamed: string[] = []

  for (const file of picked) {
    if (file.name.toLowerCase().endsWith('.zip')) {
      try {
        const archived = await verilogFilesFromZip(await file.arrayBuffer(), allowedExts)
        for (const entry of archived) {
          const name = uniquifyFpgaName(entry.name, taken)
          taken.add(name)
          if (name !== entry.name) renamed.push(`${entry.name} → ${name}`)
          imported.push({ name, content: entry.content, open: true })
        }
      } catch (err) {
        projectOpenError.value = err instanceof Error ? err.message : t('fpga.zipReadFailed')
        appendLog(projectOpenError.value)
        return
      }
      continue
    }
    const safe = sanitizeImportName(file.name, allowedExts)
    if (!safe || file.size > 400_000) continue
    const name = uniquifyFpgaName(safe, taken)
    taken.add(name)
    if (name !== file.name) renamed.push(`${file.name} → ${name}`)
    imported.push({ name, content: await file.text(), open: true })
  }

  if (imported.length === 0) {
    projectOpenError.value = t('openProject.noValidFiles', { exts: allowedExts.map((ext) => `.${ext}`).join(', ') })
    appendLog(projectOpenError.value)
    return
  }

  files.value = [...files.value, ...imported]
  activeName.value = imported[0]?.name ?? activeName.value
  clearBin()
  hasBitstream.value = false
  showOpenProject.value = false
  appendLog(t('openProject.filesAdded', { n: imported.length }))
  if (renamed.length) appendLog(t('folder.renamed', { list: renamed.join(', ') }))
}

function flushUart() {
  uartRaf = null
  if (uartPendingChunks.length === 0) return
  const before = uartState.lines.length
  for (const chunk of uartPendingChunks.splice(0)) {
    pushUartChunk(uartState, chunk.text, chunk.bytes, chunk.ts)
  }
  // Cada línea nueva puede ser una muestra para el gráfico.
  const added = uartState.lines.slice(Math.max(0, before - 1))
  let plotted = false
  for (const line of added) {
    const sample = parsePlotValues(line.text)
    if (!sample) continue
    pushPlotSample(plotSeries, sample)
    plotted = true
  }
  if (plotted) plotVersion.value += 1
  uartVersion.value += 1
}

function onUartChunk(bytes: Uint8Array, text: string) {
  uartPendingChunks.push({ bytes, text, ts: Date.now() })
  if (uartRaf == null) uartRaf = requestAnimationFrame(flushUart)
}

const uartView = computed(() => {
  // uartVersion es la dependencia: el buffer se muta en su lugar.
  void uartVersion.value
  return uartHexRef.value
    ? renderUartHex(uartState)
    : renderUartText(uartState, { timestamps: uartTimestampsRef.value })
})

function clearUart() {
  uartPendingChunks.length = 0
  clearUartState(uartState)
  plotSeries.rows = []
  plotSeries.labels = []
  plotVersion.value += 1
  uartVersion.value += 1
}

function saveUartLog() {
  const text = renderUartText(uartState, { timestamps: true })
  if (!text) return
  downloadNamed('uart.txt', new Blob([text], { type: 'text/plain;charset=utf-8' }))
  appendLog(t('uart.logSaved'))
}

async function sendUart() {
  const text = uartInput.value
  if (!uartSession || !text) return
  try {
    const ok = await uartSession.write(withLineEnding(text, uartEnding.value))
    if (!ok) {
      appendLog(t('uart.writeFailed'))
      return
    }
    uartSendHistory.push(text)
    if (uartSendHistory.length > 50) uartSendHistory.shift()
    uartHistoryAt = uartSendHistory.length
    uartInput.value = ''
  } catch (err) {
    appendLog(uartErrorMessage(err))
  }
}

/** Flechas arriba/abajo: historial de lo enviado, como en cualquier terminal. */
function onUartInputKey(ev: KeyboardEvent) {
  if (ev.key === 'ArrowUp') {
    if (uartSendHistory.length === 0) return
    ev.preventDefault()
    uartHistoryAt = Math.max(0, uartHistoryAt - 1)
    uartInput.value = uartSendHistory[uartHistoryAt] ?? ''
    return
  }
  if (ev.key === 'ArrowDown') {
    if (uartSendHistory.length === 0) return
    ev.preventDefault()
    uartHistoryAt = Math.min(uartSendHistory.length, uartHistoryAt + 1)
    uartInput.value = uartSendHistory[uartHistoryAt] ?? ''
  }
}

async function onUartConnect() {
  if (!hasWebSerial()) {
    logNeedWebSerial()
    return
  }
  uartBusy.value = true
  try {
    uartSession = await openUartSession({
      baudRate: uartBaud.value,
      onChunk: onUartChunk,
      onDisconnect: () => {
        uartConnected.value = false
        uartSession = null
      },
    })
    uartConnected.value = true
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    if (msg.includes('No port selected') || msg.toLowerCase().includes('cancel')) return
    if (msg === 'NEED_WEB_SERIAL') {
      logNeedWebSerial()
      return
    }
    appendLog(uartErrorMessage(err))
  } finally {
    uartBusy.value = false
  }
}

async function onUartDisconnect() {
  uartBusy.value = true
  try {
    await uartSession?.close()
  } finally {
    uartSession = null
    uartConnected.value = false
    uartBusy.value = false
  }
}

function flushLog() {
  logRaf = null
  if (logPending.length === 0) return
  const add = logPending.splice(0).join('\n')
  let next = logText.value ? `${logText.value}\n${add}` : add
  if (next.length > 200_000) next = next.slice(-160_000)
  logText.value = next
}

function appendLog(line: string) {
  logPending.push(line)
  if (logRaf == null) logRaf = requestAnimationFrame(flushLog)
}

function clearLog() {
  logPending.length = 0
  logText.value = ''
  compileBinLink.value = null
}

function setBin(next: Uint8Array) {
  bin.value = markRaw(next)
  if (binObjectUrl.value) URL.revokeObjectURL(binObjectUrl.value)
  binObjectUrl.value = URL.createObjectURL(new Blob([next], { type: 'application/octet-stream' }))
}

function clearBin() {
  bin.value = null
  compileBinLink.value = null
  if (binObjectUrl.value) {
    URL.revokeObjectURL(binObjectUrl.value)
    binObjectUrl.value = null
  }
}

/** Perfil de la placa activa. Computed: `resolveBoard` lee localStorage. */
const activeBoard = computed<BoardProfile>(() => resolveBoard(boardId.value))

function activeProfile(): BoardProfile {
  return activeBoard.value
}

function compileBoardPayload(): CompileBoard {
  const board = activeProfile()
  return {
    device: board.fpga.nextpnr_device,
    package: board.fpga.nextpnr_package,
  }
}

function applyBoard(id: string) {
  const prev = activeProfile()
  const next = resolveBoard(id)
  const keep = filesMatchStarter(files.value, projectStarter(prev))
  boardId.value = next.id
  saveBoardId(next.id)
  setActiveBoard(next)
  clearBin()
  if (keep) {
    const starter = projectStarter(next)
    files.value = cloneStarterFiles(starter)
    activeName.value = starter.files[0]?.name ?? 'top_module.v'
    top.value = starter.top
  } else {
    appendLog(t('board.keptFiles', { name: next.title }))
  }
}

function onBoardSelect(id: string) {
  if (id === boardId.value) return
  applyBoard(id)
}

function onBoardHelp(id: string) {
  helpBoard.value = resolveBoard(id)
}

/** Agrega el PCF de la placa activa al proyecto, como `pins.pcf`. */
function addBoardPcfToProject() {
  const board = activeProfile()
  const text = board.starterPcf
  pcfIssue.value = null
  if (!text.trim()) return
  const exists = files.value.some((f) => f.name === PROJECT_PCF)
  files.value = exists
    ? files.value.map((f) => (f.name === PROJECT_PCF ? { ...f, content: text, open: true } : f))
    : [...files.value, { name: PROJECT_PCF, content: text, open: true }]
  activeName.value = PROJECT_PCF
  appendLog(t('board.pcfCopied', { name: PROJECT_PCF, board: board.title }))
}

function resetLoadedProjectState() {
  clearBin()
  closeFolder(false)
  hasBitstream.value = false
  pcfIssue.value = null
  toolProblems.value = []
  report.value = null
  stat.value = null
  checkDirty.value = true
}

function requestProjectReplacement(action: () => void) {
  if (folderSaving.value) return
  if (!files.value.length) {
    action()
    return
  }
  showOpenProject.value = false
  pendingProjectReplacement.value = action
}

function confirmProjectReplacement() {
  const action = pendingProjectReplacement.value
  pendingProjectReplacement.value = null
  action?.()
}

function cancelProjectReplacement() {
  pendingProjectReplacement.value = null
  showOpenProject.value = true
}

function applyExample(example: FpgaExample) {
  const azukar = resolveBoard(DEFAULT_BOARD_ID)
  boardId.value = azukar.id
  saveBoardId(azukar.id)
  setActiveBoard(azukar)
  files.value = azukarExampleProject(example, azukar.starterPcf)
  activeName.value = files.value[0]?.name ?? ''
  top.value = BLINKY_TOP
  resetLoadedProjectState()
  showOpenProject.value = false
  appendLog(t('openProject.exampleOpened', { n: example.order, name: t(example.titleKey) }))
}

function onOpenExample(example: FpgaExample) {
  requestProjectReplacement(() => applyExample(example))
}

function applyBlankProject() {
  const blank = blankProject()
  files.value = blank.files
  activeName.value = ''
  top.value = blank.top
  resetLoadedProjectState()
  showOpenProject.value = false
  appendLog(t('openProject.blankOpened'))
}

function onBlankProject() {
  requestProjectReplacement(applyBlankProject)
}

function openCustomModal() {
  customDraft.value = emptyCustomDraft()
  showCustomModal.value = true
}

function onCustomSave(draft: CustomBoardDraft) {
  const stored = addCustomBoard({
    ...draft,
    title: draft.title.trim() || t('board.untitled', { n: customBoards.value.length + 1 }),
  })
  customBoards.value = customBoardProfiles()
  showCustomModal.value = false
  applyBoard(stored.id)
}

function askRemoveCustomBoard(id: string) {
  pendingDeleteBoard.value = customBoards.value.find((board) => board.id === id) ?? null
}

function confirmRemoveCustomBoard() {
  const board = pendingDeleteBoard.value
  if (!board) return
  if (boardId.value === board.id) applyBoard(DEFAULT_BOARD_ID)
  removeCustomBoard(board.id)
  customBoards.value = customBoardProfiles()
  pendingDeleteBoard.value = null
}

type CompileFailCode =
  | 'COMPILE_BUSY'
  | 'COMPILE_TOO_LARGE'
  | 'COMPILE_BAD_INPUT'
  | 'COMPILE_NO_VERILOG'
  | 'COMPILE_NO_PCF'
  | 'COMPILE_MANY_PCF'
  | 'COMPILE_WORKER'
type UartFailCode = 'NEED_WEB_SERIAL' | 'UART_NO_READABLE'

function isCompileFailCode(msg: string): msg is CompileFailCode {
  return (
    msg === 'COMPILE_BUSY' ||
    msg === 'COMPILE_TOO_LARGE' ||
    msg === 'COMPILE_BAD_INPUT' ||
    msg === 'COMPILE_NO_VERILOG' ||
    msg === 'COMPILE_NO_PCF' ||
    msg === 'COMPILE_MANY_PCF' ||
    msg === 'COMPILE_WORKER'
  )
}

function isUartFailCode(msg: string): msg is UartFailCode {
  return msg === 'NEED_WEB_SERIAL' || msg === 'UART_NO_READABLE'
}

function compileErrorMessage(err: unknown): string {
  const msg = err instanceof Error ? err.message : ''
  if (!isCompileFailCode(msg)) return msg || t('fpga.compileFailed')
  switch (msg) {
    case 'COMPILE_BUSY':
      return t('fpga.compileBusy')
    case 'COMPILE_TOO_LARGE':
      return t('fpga.compileTooLarge')
    case 'COMPILE_BAD_INPUT':
      return t('fpga.compileBadInput')
    case 'COMPILE_NO_VERILOG':
      return t('fpga.compileNoVerilog')
    case 'COMPILE_NO_PCF':
      return t('fpga.compileNoPcf', { name: PROJECT_PCF })
    case 'COMPILE_MANY_PCF':
      return t('fpga.compileManyPcf')
    case 'COMPILE_WORKER':
      return t('fpga.compileWorker')
    default: {
      const _exhaustive: never = msg
      return _exhaustive
    }
  }
}

function uartErrorMessage(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err)
  if (!isUartFailCode(msg)) return msg
  switch (msg) {
    case 'NEED_WEB_SERIAL':
      return t('fpga.needWebSerial')
    case 'UART_NO_READABLE':
      return t('fpga.uartNoReadable')
    default: {
      const _exhaustive: never = msg
      return _exhaustive
    }
  }
}

function progressPhrase(phase: string): string {
  switch (phase) {
    case 'flash':
    case 'program':
      return t('fpga.flashing')
    case 'sram':
      return t('fpga.sramming')
    case 'read':
      return t('fpga.reading')
    default:
      return phase
  }
}

/** Una fila más del historial de builds del panel de recursos. */
function recordBuild(bytes: number | null) {
  const lc = report.value?.utilisation.find((u) => u.name === 'ICESTORM_LC') ?? null
  const fmax = report.value?.fmax[0] ?? null
  buildHistory.value = [
    {
      at: Date.now(),
      top: top.value.trim() || BLINKY_TOP,
      lcUsed: lc?.used ?? null,
      lcAvailable: lc?.available ?? null,
      fmax: fmax?.achieved ?? null,
      constraint: fmax?.constraint ?? null,
      bytes,
    },
    ...buildHistory.value,
  ].slice(0, 8)
}

async function onCompile() {
  showNoBin.value = false
  if (busyCompile.value) return
  const payload = compileBoardPayload()
  busyCompile.value = true
  appendLog(t('fpga.compileQueuedBrowser'))
  try {
    const result = await compileFpga(
      projectFiles.value,
      top.value.trim() || BLINKY_TOP,
      payload,
      (line) => appendLog(line),
    )
    yosysWarm.value = true
    checkDirty.value = false
    readToolLog(result.log)
    report.value = parsePnrReport(result.report)
    stat.value = parseYosysStat(result.log, top.value.trim() || BLINKY_TOP)
    if (result.status === 'success' && result.bin) {
      hasBitstream.value = true
      setBin(result.bin)
      appendLog(t('fpga.binReady', { n: result.bin.length }))
      compileBinLink.value = { n: result.bin.length, name: binDownloadName(top.value) }
      recordBuild(result.bin.length)
      const lc = report.value?.utilisation.find((u) => u.name === 'ICESTORM_LC')
      const fmax = report.value?.fmax[0]
      if (lc || fmax) {
        appendLog(
          t('ide.summaryLine', {
            used: lc?.used ?? 0,
            available: lc?.available ?? 0,
            fmax: fmax ? fmax.achieved.toFixed(2) : '-',
            constraint: fmax ? fmax.constraint.toFixed(2) : '-',
          }),
        )
      }
    } else if (result.status !== 'success') {
      hasBitstream.value = false
      appendLog(t('fpga.compileNoBin'))
      if (problemCounts.value.errors > 0) rightTab.value = 'problems'
    }
  } catch (err) {
    const code = err instanceof Error ? err.message : ''
    if (code === 'COMPILE_CANCELLED') return
    appendLog(compileErrorMessage(err))
    // Sin .pcf (o con varios) no hay compile: el modal explica y ofrece el de la placa.
    if (code === 'COMPILE_NO_PCF' || code === 'COMPILE_MANY_PCF') {
      const pick = pickPcfFile(files.value)
      pcfIssue.value = pick.kind === 'ok' ? { kind: 'none' } : pick
    }
  } finally {
    busyCompile.value = false
    // Compilation lazily downloads YoWASP through the same offline cache. Keep
    // the per-tool counters in sync as soon as the worker finishes.
    await refreshOfflineStatus()
  }
}

function onProgress(done: number, total: number, phase: string) {
  progressDone.value = done
  progressTotal.value = total
  progressLabel.value = progressPhrase(phase)
}

watch([logText, compileBinLink], async () => {
  await nextTick()
  const el = logEl.value
  if (el) el.scrollTop = el.scrollHeight
})

watch(uartVersion, async () => {
  await nextTick()
  const el = uartEl.value
  if (el) el.scrollTop = el.scrollHeight
})

function closeMenu() {
  showAdvancedTools.value = false
}

function needWebUsb(): boolean {
  if (isFirefox()) {
    appendLog(t('fpga.needWebUsbFirefox'))
    return false
  }
  if (navigator.usb) return true
  appendLog(t('fpga.needWebUsb'))
  return false
}

function usbCatch(label: string, err: unknown) {
  const msg = err instanceof Error ? err.message : String(err)
  const kind = classifyUsbError(msg)
  lastUsbFail.value = kind
  const key = usbBannerKey(kind)
  if (key == null) {
    appendLog(t('fpga.noUsbDevice'))
    return
  }
  const translated = t(key)
  lastErrorMsg.value = translated
  appendLog(translated)
  appendLog(t('fpga.usbFailed', { label, msg }))
}

function downloadNamed(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

async function runUsb(action: UsbAction, fn: () => Promise<void>) {
  if (!needWebUsb()) return
  lastUsbFail.value = null
  usbAction.value = action
  progressDone.value = 0
  progressTotal.value = 0
  progressLabel.value = progressPhrase(action)
  try {
    await fn()
  } catch (err) {
    usbCatch(action, err)
  } finally {
    usbAction.value = null
    progressTotal.value = 0
  }
}

async function doProgram() {
  if (!bin.value) return
  showNoBin.value = false
  lastErrorMsg.value = null
  lastSuccessMsg.value = null
  await runUsb('program', async () => {
    await programIce40Flash(bin.value!, appendLog, onProgress, {
      verify: autoVerifyRef.value,
    })
  })
  if (!lastUsbFail.value) lastSuccessMsg.value = t('fpga.uploadSuccess')
}

async function doSram() {
  if (!bin.value) return
  showNoBin.value = false
  lastErrorMsg.value = null
  lastSuccessMsg.value = null
  let cdone = false
  await runUsb('sram', async () => {
    // El bitbang por ADBUS2 en modo bitbang del FTDI es el camino rápido y el
    // que funciona. Si fallara (otra placa, otro FTDI), reintentamos por GPIO
    // del MPSSE, que es más lento pero no cambia de modo.
    let r = await bitbangIce40Sram(bin.value!, appendLog, onProgress, { fast: true })
    if (!r.cdone && r.adbus2Drives) {
      appendLog(t('fpga.sramRetryMpsse'))
      r = await bitbangIce40Sram(bin.value!, appendLog, onProgress, { fast: false })
    }
    if (!r.cdone) appendLog(t('fpga.sramCdoneLow'))
    cdone = r.cdone === 1
  })
  if (lastUsbFail.value) return
  if (cdone) lastSuccessMsg.value = t('fpga.sramSuccess')
  else lastErrorMsg.value = t('fpga.sramCdoneLow')
}

function onSramCompiled() {
  closeMenu()
  if (!bin.value) {
    showNoBin.value = true
    return
  }
  void doSram()
}

function onSramUpload() {
  closeMenu()
  uploadThen.value = 'sram'
  fileInput.value?.click()
}

async function onCheckSyntax() {
  lastErrorMsg.value = null
  lastSuccessMsg.value = null
  await onCheck(true)
  if (problemCounts.value.errors > 0) {
    rightTab.value = 'problems'
    lastErrorMsg.value = t('ide.checkFound', {
      errors: problemCounts.value.errors,
      warnings: problemCounts.value.warnings,
    })
  } else if (!checkDirty.value) {
    lastSuccessMsg.value = t('fpga.checkSyntaxOk')
  }
}

async function onManualCompile() {
  lastErrorMsg.value = null
  lastSuccessMsg.value = null
  await onCompile()
  if (bin.value) {
    lastSuccessMsg.value = t('fpga.compileSuccess', {
      name: binDownloadName(top.value),
      kib: (bin.value.length / 1024).toFixed(1),
    })
  } else if (problemCounts.value.errors > 0) {
    rightTab.value = 'problems'
    lastErrorMsg.value = t('fpga.compileNoBin')
  }
}

function onDownloadCompiledBin() {
  if (!bin.value) return
  const name = binDownloadName(top.value)
  downloadNamed(name, new Blob([bin.value], { type: 'application/octet-stream' }))
  appendLog(t('fpga.downloadedBin', { name, kib: (bin.value.length / 1024).toFixed(1) }))
}

async function onUploadToBoard() {
  lastErrorMsg.value = null
  lastSuccessMsg.value = null

  if (!bin.value || checkDirty.value) {
    await onCompile()
    if (!bin.value) {
      lastErrorMsg.value = t('fpga.compileNoBin')
      if (problemCounts.value.errors > 0) rightTab.value = 'problems'
      return
    }
  }

  if (!needWebUsb()) return

  try {
    await doProgram()
  } catch (err) {
    lastErrorMsg.value = err instanceof Error ? err.message : String(err)
  }
}

/** Igual que Cargar a la flash, pero configura la FPGA en SRAM. */
async function onUploadToSram() {
  lastErrorMsg.value = null
  lastSuccessMsg.value = null

  if (!bin.value || checkDirty.value) {
    await onCompile()
    if (!bin.value) {
      lastErrorMsg.value = t('fpga.compileNoBin')
      if (problemCounts.value.errors > 0) rightTab.value = 'problems'
      return
    }
  }

  if (!needWebUsb()) return

  try {
    await doSram()
  } catch (err) {
    lastErrorMsg.value = err instanceof Error ? err.message : String(err)
  }
}

function onFlashBinFile() {
  closeMenu()
  showNoBin.value = false
  uploadThen.value = 'flash'
  fileInput.value?.click()
}

function onOpenAbout() {
  showAbout.value = true
}

function onCloseFolder() {
  closeMenu()
  closeFolder()
}

async function onReset() {
  clearUart()
  await runUsb('reset', async () => {
    appendLog(t('fpga.resetLog'))
    await resetIce40FromFlash(appendLog)
  })
}

async function onErase() {
  closeMenu()
  if (!window.confirm(t('fpga.eraseConfirm'))) {
    return
  }
  await runUsb('erase', () => eraseIce40Flash(appendLog))
}

async function onReadFlash(dest: DumpDest) {
  closeMenu()
  await runUsb('read', async () => {
    const dump = await readIce40Flash(appendLog, onProgress)
    if (dest === 'console') {
      const preview = dump.subarray(0, Math.min(FLASH_CONSOLE_BYTES, dump.length))
      appendLog(formatHexDump(preview))
      if (dump.length > FLASH_CONSOLE_BYTES) {
        appendLog(t('fpga.consolePreview', { n: FLASH_CONSOLE_BYTES, total: dump.length }))
      }
      return
    }
    if (dest === 'bin') {
      const payload = trimIce40Image(dump)
      if (payload.length === 0) {
        appendLog(t('fpga.flashEmpty'))
        return
      }
      downloadNamed('azukar-flash.bin', new Blob([payload], { type: 'application/octet-stream' }))
      const note =
        payload.length !== dump.length
          ? t('fpga.flashBinTrimNote', { from: dump.length, to: payload.length })
          : ''
      appendLog(t('fpga.flashBinSaved', { n: payload.length, note }))
      return
    }
    downloadNamed('azukar-flash.hex', new Blob([toIntelHex(dump)], { type: 'text/plain' }))
    appendLog(t('fpga.flashHexSaved', { n: dump.length }))
  })
}

async function onConnect() {
  if (!needWebUsb()) return
  appendLog(t('fpga.connectPicker'))
  await runUsb('connect', () => connectMpsse(appendLog, { forcePicker: true }))
}

async function onReadEeprom(dest: DumpDest) {
  closeMenu()
  await runUsb('eeprom', async () => {
    const raw = await readFtdiConfigEeprom(appendLog)
    if (dest === 'console') return
    if (dest === 'bin') {
      downloadNamed('azukar-ftdi-eeprom.bin', new Blob([raw], { type: 'application/octet-stream' }))
      appendLog(t('fpga.eepromBinSaved', { n: raw.length }))
      return
    }
    downloadNamed('azukar-ftdi-eeprom.hex', new Blob([toIntelHex(raw)], { type: 'text/plain' }))
    appendLog(t('fpga.eepromHexSaved'))
  })
}

async function onDisconnect() {
  await runUsb('disconnect', () => disconnectMpsse(appendLog))
}

async function onReconnect() {
  appendLog(t('fpga.reconnecting'))
  await runUsb('reconnect', async () => {
    await closeMpsseSession({ forget: false, resetUsb: true })
    await connectMpsse(appendLog)
  })
}

function onChooseUpload() {
  showNoBin.value = false
  uploadThen.value = null
  fileInput.value?.click()
}

function onFile(ev: Event) {
  const input = ev.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  void file.arrayBuffer().then((buf) => {
    const raw = new Uint8Array(buf)
    const next = trimIce40Image(raw)
    if (next.length === 0) {
      appendLog(t('fpga.uploadEmpty', { name: file.name }))
      uploadThen.value = null
      return
    }
    setBin(next)
    if (next.length !== raw.length) {
      appendLog(t('fpga.uploadTrimmed', { name: file.name, from: raw.length, to: next.length }))
    } else {
      appendLog(t('fpga.uploadOk', { name: file.name, n: next.length }))
    }
    const nextAction = uploadThen.value
    uploadThen.value = null
    switch (nextAction) {
      case 'flash':
        void doProgram()
        break
      case 'sram':
        void doSram()
        break
      case null:
        break
      default: {
        const _exhaustive: never = nextAction
        return _exhaustive
      }
    }
  })
}

// ---- Verificar lo grabado ------------------------------------------------

async function onVerifyFlash() {
  closeMenu()
  if (!bin.value) {
    showNoBin.value = true
    return
  }
  await runUsb('read', async () => {
    const diff = await verifyIce40Flash(bin.value!, appendLog, onProgress)
    appendLog(diff.equal ? t('ide.verifyOk') : t('ide.verifyBad', { detail: describeDiff(diff) }))
  })
}

function onShowBinHex() {
  if (!bin.value) {
    showNoBin.value = true
    return
  }
  hexTitle.value = t('hex.binTitle', { name: binDownloadName(top.value), n: bin.value.length })
  hexData.value = bin.value
  showHexView.value = true
}

// ---- Compartir el proyecto por link --------------------------------------

async function onShare() {
  try {
    const code = await encodeShareProject({
      top: top.value,
      boardId: boardId.value,
      files: projectFiles.value,
    })
    shareUrl.value = buildShareUrl(window.location.href, code)
    showShare.value = true
  } catch {
    appendLog(t('share.failed'))
  }
}

function isProjectName(name: string): boolean {
  return normalizeFpgaFilename(name) === name
}

/** Si la URL trae `#p=…`, se ofrece abrirlo (reemplaza el proyecto actual). */
async function loadSharedFromHash() {
  const code = readShareCode(window.location.hash)
  if (!code) return
  const project = await decodeShareProject(code)
  // El link queda limpio pase lo que pase: no queremos preguntar en cada F5.
  history.replaceState(null, '', window.location.pathname + window.location.search)
  if (!project) {
    appendLog(t('share.badLink'))
    return
  }
  pendingShare.value = project
}

function acceptShared() {
  const project = pendingShare.value
  pendingShare.value = null
  if (!project) return
  const allowed = project.files.filter((f) => isProjectName(f.name))
  if (allowed.length === 0) {
    appendLog(t('share.badLink'))
    return
  }
  if (project.boardId && project.boardId !== boardId.value) applyBoard(project.boardId)
  files.value = allowed.map((f) => ({ ...f, open: true }))
  activeName.value = allowed[0]?.name ?? ''
  if (project.top.trim()) top.value = project.top
  clearBin()
  appendLog(t('share.opened', { n: allowed.length }))
}

// ---- Asistente de PLL (icepll) -------------------------------------------

function openPll() {
  pllError.value = null
  showPll.value = true
}

function pllErrorMessage(code: string): string {
  switch (code) {
    case 'PLL_BAD_INPUT':
      return t('pll.badInput')
    case 'PLL_BAD_OUTPUT':
      return t('pll.badOutput')
    case 'PLL_BAD_NAME':
      return t('pll.badName')
    case 'PLL_BAD_FILE':
      return t('pll.badFile')
    default:
      return t('pll.failed')
  }
}

async function onPllRun(req: PllRequest) {
  const invalid = validatePllRequest(req)
  if (invalid) {
    pllError.value = pllErrorMessage(invalid)
    return
  }
  pllBusy.value = true
  pllError.value = null
  pllSummary.value = null
  pllVerilog.value = null
  try {
    const result = await runPll(req)
    yosysWarm.value = true
    if (result.status !== 'success' || !result.verilog) {
      pllError.value = t('pll.failed')
      appendLog(result.log)
      return
    }
    pllSummary.value = parseIcepllOutput(result.log)
    pllVerilog.value = result.verilog
    pllFileName.value = req.fileName
  } catch (err) {
    pllError.value = compileErrorMessage(err)
  } finally {
    pllBusy.value = false
  }
}

function onPllAdd() {
  const text = pllVerilog.value
  const name = pllFileName.value
  if (!text || !name) return
  const exists = files.value.some((f) => f.name === name)
  files.value = exists
    ? files.value.map((f) => (f.name === name ? { ...f, content: text, open: true } : f))
    : [...files.value, { name, content: text, open: true }]
  activeName.value = name
  showPll.value = false
  closeMenu()
  appendLog(t('pll.added', { name }))
}

// ---- Cambiar el contenido de una ROM sin re-sintetizar (icebram) ----------

function openBram() {
  bramError.value = null
  bramNote.value = null
  showBram.value = true
}

async function onBramRun(pair: { from: string; to: string }) {
  const from = hexFiles.value.find((f) => f.name === pair.from)
  const to = hexFiles.value.find((f) => f.name === pair.to)
  if (!from || !to) return
  const fromInfo = inspectHexFile(from.content)
  const toInfo = inspectHexFile(to.content)
  if ('error' in fromInfo) {
    bramError.value = `${from.name}: ${t(`icebram.${fromInfo.error}`)}`
    return
  }
  if ('error' in toInfo) {
    bramError.value = `${to.name}: ${t(`icebram.${toInfo.error}`)}`
    return
  }
  const mismatch = hexPairMismatch(fromInfo.info, toInfo.info)
  if (mismatch) {
    bramError.value = t(`icebram.${mismatch}`)
    return
  }
  bramBusy.value = true
  bramError.value = null
  bramNote.value = null
  try {
    const result = await runBramSwap(from, to, (line) => appendLog(line))
    if (result.status !== 'success' || !result.bin) {
      bramError.value = t('icebram.failed')
      return
    }
    setBin(result.bin)
    compileBinLink.value = { n: result.bin.length, name: binDownloadName(top.value) }
    recordBuild(result.bin.length)
    bramNote.value = t('icebram.done', { n: result.bin.length })
    appendLog(t('icebram.done', { n: result.bin.length }))
  } catch (err) {
    bramError.value = compileErrorMessage(err)
  } finally {
    bramBusy.value = false
  }
}

async function onBramGenerate(spec: { widthBits: number; words: number; name: string }) {
  const name = normalizeFpgaFilename(spec.name)
  if (!name || !name.toLowerCase().endsWith('.hex')) {
    bramError.value = t('icebram.badName')
    return
  }
  bramBusy.value = true
  bramError.value = null
  bramNote.value = null
  try {
    const result = await generateBramHex(spec.widthBits, spec.words, (line) => appendLog(line))
    const hex = result.hex
    if (result.status !== 'success' || !hex) {
      bramError.value = t('icebram.genFailed')
      return
    }
    const exists = files.value.some((f) => f.name === name)
    files.value = exists
      ? files.value.map((f) => (f.name === name ? { ...f, content: hex, open: true } : f))
      : [...files.value, { name, content: hex, open: true }]
    bramNote.value = t('icebram.generated', { name, words: spec.words, bits: spec.widthBits })
  } catch (err) {
    bramError.value = compileErrorMessage(err)
  } finally {
    bramBusy.value = false
  }
}

// ---- Carpeta del disco (File System Access) ------------------------------

/** Soltar la carpeta: el permiso y el destino de "Guardar" dejan de aplicar. */
function closeFolder(log = true) {
  if (!folderHandle.value) return
  const name = folderName.value
  folderHandle.value = null
  folderName.value = ''
  if (log) appendLog(t('folder.closed', { name }))
}

async function onOpenFolder() {
  if (folderSaving.value) return
  closeMenu()
  try {
    const handle = await pickProjectFolder()
    if (!handle) return
    const allowedExts = getAllowedImportExtensions()
    // Los nombres terminan en la línea de comandos del WASM: los espacios y los
    // acentos entran como `_` en vez de quedar afuera.
    const renamed: string[] = []
    const taken = new Set<string>()
    const found = (
      await readFolderFiles(handle, (name) => {
        const safe = sanitizeImportName(name, allowedExts)
        if (!safe) return null
        const unique = uniquifyFpgaName(safe, taken)
        taken.add(unique)
        if (unique !== name) renamed.push(`${name} → ${unique}`)
        return unique
      })
    ).map((f) => ({ ...f, open: true }))
    // The native picker must run directly from the click. Confirm replacement
    // afterwards with our own modal while retaining the authorized handle.
    requestProjectReplacement(() => {
      closeFolder(false)
      folderHandle.value = handle
      folderName.value = handle.name
      files.value = found
      activeName.value = found[0]?.name ?? ''
      clearBin()
      hasBitstream.value = false
      showOpenProject.value = false
      appendLog(t('folder.opened', { n: found.length, name: handle.name }))
      if (renamed.length) appendLog(t('folder.renamed', { list: renamed.join(', ') }))
    })
  } catch (err) {
    projectOpenError.value = t('projectActions.importError', { detail: err instanceof Error ? err.message : String(err) })
    appendLog(projectOpenError.value)
  }
}

async function onSaveFolder() {
  closeMenu()
  if (folderSaving.value) return
  folderSaving.value = true
  try {
    const result = await saveProjectToFolder(projectFiles.value, folderHandle.value,
      (names) => window.confirm(t('projectActions.overwrite', { files: names.join(', ') })))
    if (!result) return
    folderHandle.value = result.handle
    folderName.value = result.handle.name
    appendLog(t('folder.saved', { n: result.written, name: result.handle.name }))
  } catch (err) {
    appendLog(t('projectActions.saveError', { detail: err instanceof Error ? err.message : String(err) }))
  } finally {
    folderSaving.value = false
  }
}

// ---- Descargas del último compile -----------------------------------------

function artifactDownloadName(name: ArtifactName): string {
  const stem = top.value.trim() || BLINKY_TOP
  const ext = name.slice(name.indexOf('.') + 1)
  return `${stem}.${ext}`
}

async function onDownloadArtifact(name: ArtifactName) {
  closeMenu()
  try {
    const out = await fetchCompileArtifact(name)
    if (out.status !== 'success') {
      appendLog(t('tools.artifactMissing', { name }))
      return
    }
    const fileName = artifactDownloadName(name)
    if (out.bin) {
      downloadNamed(fileName, new Blob([out.bin], { type: 'application/octet-stream' }))
    } else if (out.text != null) {
      downloadNamed(fileName, new Blob([out.text], { type: 'text/plain;charset=utf-8' }))
    } else {
      appendLog(t('tools.artifactMissing', { name }))
      return
    }
    appendLog(t('tools.artifactSaved', { name: fileName }))
  } catch (err) {
    appendLog(compileErrorMessage(err))
  }
}

function onExportLog() {
  if (!logText.value) return
  downloadNamed('consola.txt', new Blob([logText.value], { type: 'text/plain;charset=utf-8' }))
  appendLog(t('fpga.logExported'))
}

// El autocompletado lee el proyecto desde afuera del componente del editor.
watch(
  [files, top, activeBoard],
  () => {
    setEditorProjectContext({
      files: projectFiles.value,
      top: top.value.trim() || BLINKY_TOP,
      boardPcf: activeBoard.value.starterPcf,
      clocks: activeBoard.value.fpga.clocks ?? [],
    })
  },
  { deep: true, immediate: true },
)

// Revisión rápida al dejar de escribir (si está activada y el WASM ya está).
watch([files, top], scheduleCheck, { deep: true })

/**
 * Solo en desarrollo (npm run dev): avisos de prueba desde la consola del navegador.
 *   azukarAviso('ok', 'texto')        aviso verde
 *   azukarAviso('error', 'texto')     aviso rojo
 *   azukarAviso('progreso', 'texto')  barra de progreso falsa de 3 s
 */
function devAviso(tipo: 'ok' | 'error' | 'progreso', texto?: string) {
  if (tipo === 'ok') {
    lastSuccessMsg.value = null
    void nextTick(() => { lastSuccessMsg.value = texto ?? t('fpga.sramSuccess') })
  } else if (tipo === 'error') {
    lastErrorMsg.value = null
    void nextTick(() => { lastErrorMsg.value = texto ?? t('fpga.sramCdoneLow') })
  } else if (tipo === 'progreso') {
    if (usbAction.value) return
    usbAction.value = 'sram'
    progressLabel.value = texto ?? 'Progreso de prueba…'
    progressTotal.value = 100
    progressDone.value = 0
    const id = setInterval(() => {
      progressDone.value += 5
      if (progressDone.value < 100) return
      clearInterval(id)
      usbAction.value = null
      progressTotal.value = 0
      progressLabel.value = ''
    }, 150)
  }
}

onMounted(() => {
  if (import.meta.env.DEV) {
    ;(window as unknown as Record<string, unknown>).azukarAviso = devAviso
  }
  stopConnectionWatch = onMpsseConnectionChange((open) => {
    boardConnected.value = open
  })
  void loadSharedFromHash()
  if (!isFirefox()) return
  try {
    if (readSession(FIREFOX_NOTICE_KEY) === '1') return
  } catch {
    /* private mode: show once this load */
  }
  showFirefoxNotice.value = true
})

onBeforeUnmount(() => {
  stopConnectionWatch?.()
  if (logRaf != null) cancelAnimationFrame(logRaf)
  if (uartRaf != null) cancelAnimationFrame(uartRaf)
  if (checkTimer != null) clearTimeout(checkTimer)
  if (binObjectUrl.value) URL.revokeObjectURL(binObjectUrl.value)
  void uartSession?.close()
  void closeMpsseSession()
})
</script>

<template>
  <div
    class="programmer-shell flex h-full min-h-0 flex-col overflow-hidden bg-bg max-desk:overflow-x-hidden max-desk:overflow-y-auto"
  >
    <input
      ref="fileInput"
      type="file"
      accept=".bin,application/octet-stream"
      class="hidden"
      @change="onFile"
    >

    <ProgrammerToolbar
      :board-connected="boardConnected"
      :usb-busy="usbBusy"
      :busy-compile="busyCompile"
      :checking="checking"
      :usb-action="usbAction"
      :has-bitstream="bin != null"
      :show-reconnect="showReconnect"
      @check-syntax="onCheckSyntax"
      @compile="onManualCompile"
      @download-bin="onDownloadCompiledBin"
      @upload-board="onUploadToBoard"
      @upload-sram="onUploadToSram"
      @cancel-compile="onCancelCompile"
      @open-advanced="showAdvancedTools = true"
      @reset-board="onReset"
      @disconnect-board="onDisconnect"
      @connect-board="onConnect"
      @reconnect-board="onReconnect"
      @open-help="showHelp = true"
    />

    <QuickStatusBanner
      :busy-compile="busyCompile"
      :usb-action="usbAction"
      :checking="checking"
      :progress-label="progressLabel"
      :progress-pct="progressPct"
      :last-success-message="lastSuccessMsg"
      :last-error-message="lastErrorMsg"
      @dismiss-success="lastSuccessMsg = null"
      @dismiss-error="lastErrorMsg = null"
      @view-problems="rightTab = 'problems'"
    />

    <div class="flex min-h-0 flex-1 gap-3 overflow-hidden px-4 py-3 max-desk:flex-none max-desk:flex-col max-desk:overflow-visible max-md:px-3">
      <section class="flex min-h-0 min-w-0 flex-1 overflow-hidden rounded-lg border border-border bg-surface max-desk:flex-none max-md:flex-col">
        <aside class="flex shrink-0 flex-col overflow-y-auto border-r border-border max-md:w-full max-md:flex-none max-md:overflow-x-auto max-md:overflow-y-hidden max-md:border-r-0 max-md:border-b md:w-[12.5rem]">
          <div class="px-2 pt-3 pb-1">
            <p class="mb-1 block text-[0.625rem] font-bold tracking-[0.14em] text-muted uppercase">
              {{ t('board.selectionTitle') }}
            </p>
            <BoardSelector
              :model-value="boardId"
              :listed="LISTED_BOARDS"
              :customs="customBoards"
              @update:model-value="onBoardSelect"
              @help="onBoardHelp"
              @remove="askRemoveCustomBoard"
              @custom="openCustomModal"
            />
          </div>
          <div class="px-2 pt-3 pb-1">
            <label class="mb-1 block text-[0.625rem] font-bold tracking-[0.14em] text-muted uppercase" for="fpga-top">
              {{ t('fpga.topModule') }}
            </label>
            <input
              id="fpga-top"
              v-model="top"
              class="w-full rounded-md border border-border bg-surface-2 px-2 py-1 font-mono text-xs"
            >
          </div>
          <div class="flex items-center gap-1 px-2 pt-2 pb-2">
            <p class="min-w-0 flex-1 px-1 text-[0.625rem] font-bold tracking-[0.14em] text-muted uppercase">
              {{ t('fpga.files') }}
            </p>
            <button
              type="button"
              class="rounded-sm border border-dashed border-primary/60 px-1.5 py-0 text-sm font-bold text-primary hover:bg-primary/10"
              :title="t('fpga.addFile')"
              @click="onAddFile"
            >
              +
            </button>
          </div>
          <ul class="flex flex-col gap-0.5 px-1.5 pb-2 max-md:flex-row max-md:overflow-x-auto">
            <li v-for="f in files" :key="f.name" class="max-md:shrink-0">
              <div
                class="group flex items-center rounded-md border transition-colors"
                :class="
                  f.name === activeName && f.open
                    ? 'border-border-strong/50 bg-surface-3'
                    : 'border-transparent hover:bg-surface-2'
                "
                @mousedown="onSidebarFileMouseDown"
                @auxclick="onSidebarFileAuxClick($event, f.name)"
              >
                <input
                  v-if="renaming === f.name && renameWhere === 'tree'"
                  ref="treeRenameInput"
                  v-model="renameDraft"
                  class="min-w-0 flex-1 bg-transparent px-2.5 py-1.5 font-mono text-sm text-fg outline-none"
                  :aria-label="t('fpga.renameHint')"
                  @click.stop
                  @keydown="onRenameKey"
                  @blur="commitRename"
                >
                <button
                  v-else
                  type="button"
                  class="min-w-0 flex-1 cursor-pointer truncate py-1.5 pr-1 pl-2.5 text-left font-mono text-sm"
                  :class="
                    f.open
                      ? f.name === activeName
                        ? 'font-semibold text-fg'
                        : 'text-fg hover:text-primary'
                      : 'text-muted hover:text-fg'
                  "
                  :title="t('fpga.renameHint')"
                  @click="onOpenFile(f.name)"
                  @dblclick.prevent.stop="beginRename(f.name, 'tree')"
                >
                  {{ f.name }}
                </button>
                <button
                  type="button"
                  class="mr-1 inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded text-muted transition-colors hover:bg-fg/15 hover:text-error"
                  :title="t('fpga.deleteFile')"
                  :aria-label="t('fpga.deleteFile')"
                  @click="onDeleteFile(f.name)"
                >
                  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" class="h-3.5 w-3.5" aria-hidden="true">
                    <path d="M4 4l8 8M12 4l-8 8" />
                  </svg>
                </button>
              </div>
            </li>
          </ul>
          <div class="mt-auto space-y-2 border-t border-border p-2 max-md:flex max-md:min-w-[22rem] max-md:gap-2 max-md:space-y-0">
            <OfflinePanel />
            <PaletteSelector />
          </div>
        </aside>
        <SplitEditor
          ref="editorRef"
          :files="files"
          :active-name="activeName"
          :font-size="editorFontPx"
          :marks-for="marksForFileName"
          :line-count-label="lineCountLabel"
          :folder-name="folderName"
          :folder-supported="fsSupported"
          :folder-saving="folderSaving"
          :renaming="renaming"
          :rename-where="renameWhere"
          :rename-draft="renameDraft"
          @update:active-name="activeName = $event"
          @update-content="onUpdateFileContent"
          @close-tab="onCloseTab"
          @reorder-tab="onReorderTab"
          @add-file="onAddFile"
          @save="onEditorSave"
          @bump-font="bumpFont"
          @open="showOpenProject = true"
          @save-folder="onSaveFolder"
          @export-zip="onExportZip"
          @begin-rename="beginRename($event, 'tabs')"
          @update:rename-draft="renameDraft = $event"
          @rename-key="onRenameKey"
          @commit-rename="commitRename"
        />
      </section>

      <section class="flex min-h-0 min-w-0 shrink-0 flex-col overflow-hidden rounded-lg border border-border bg-surface max-desk:h-[26rem] max-desk:w-full max-desk:flex-none max-desk:shrink desk:w-[clamp(24rem,42%,39rem)]">
        <div
          class="flex shrink-0 items-center gap-1 border-b border-border bg-surface-2/60 px-2"
          role="tablist"
        >
          <button
            v-for="tab in (['problems', 'resources', 'uart', 'log'] as RightTab[])"
            :key="tab"
            type="button"
            role="tab"
            :aria-selected="rightTab === tab"
            class="inline-flex cursor-pointer items-center gap-1.5 border-b-2 px-2.5 py-2 text-xs font-semibold transition-colors"
            :class="
              rightTab === tab
                ? 'border-primary text-fg'
                : 'border-transparent text-muted hover:text-fg'
            "
            @click="rightTab = tab"
          >
            <span>{{ t(`ide.tab_${tab}`) }}</span>
            <span
              v-if="tab === 'problems' && problems.length"
              class="rounded px-1 text-[0.625rem] leading-4"
              :class="problemCounts.errors ? 'bg-error/15 text-error' : 'bg-warning/20 text-warning'"
            >{{ problems.length }}</span>
            <span
              v-else-if="tab === 'uart' && uartConnected"
              class="inline-block h-1.5 w-1.5 rounded-full bg-success"
              aria-hidden="true"
            />
          </button>

          <div class="ml-auto flex items-center gap-2.5 pr-1">
            <template v-if="rightTab === 'log'">
              <button
                type="button"
                class="cursor-pointer text-xs font-semibold text-muted hover:text-fg disabled:cursor-default disabled:opacity-30"
                :disabled="!logText"
                :title="t('fpga.exportConsoleHint')"
                @click="onExportLog"
              >
                {{ t('fpga.exportConsole') }}
              </button>
              <button
                type="button"
                class="cursor-pointer text-xs font-semibold text-muted hover:text-fg disabled:cursor-default disabled:opacity-30"
                :disabled="!logText"
                @click="clearLog"
              >
                {{ t('fpga.clearConsole') }}
              </button>
            </template>
            <template v-else-if="rightTab === 'uart'">
              <button
                type="button"
                class="cursor-pointer text-xs font-semibold text-muted hover:text-fg disabled:cursor-default disabled:opacity-30"
                :disabled="!uartView"
                @click="saveUartLog"
              >
                {{ t('uart.saveLog') }}
              </button>
              <button
                type="button"
                class="cursor-pointer text-xs font-semibold text-muted hover:text-fg disabled:cursor-default disabled:opacity-30"
                :disabled="!uartView"
                @click="clearUart"
              >
                {{ t('fpga.clearConsole') }}
              </button>
            </template>
          </div>
        </div>

        <!-- Pestaña: Problemas -->
        <div v-if="rightTab === 'problems'" class="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div class="flex shrink-0 items-center justify-between gap-2 border-b border-border bg-surface-2/30 px-2.5 py-1.5">
            <button
              type="button"
              class="inline-flex cursor-pointer items-center gap-1.5 rounded px-1.5 py-0.5 text-[0.6875rem] font-medium hover:bg-surface-2 disabled:cursor-default"
              :class="{
                'text-muted': checkState !== 'clean',
                'text-success': checkState === 'clean',
              }"
              :disabled="checking || busyCompile"
              :title="t('ide.checkHint')"
              @click="onCheck(true)"
            >
              <span
                class="inline-block h-1.5 w-1.5 rounded-full"
                :class="{
                  'bg-warning': checkState === 'stale',
                  'bg-primary': checkState === 'checking',
                  'bg-success': checkState === 'clean',
                }"
                aria-hidden="true"
              />
              <SwapLabel
                :options="[t('ide.stateStale'), t('ide.stateChecking'), t('ide.stateClean')]"
                :index="checkState === 'checking' ? 1 : checkState === 'clean' ? 2 : 0"
              />
            </button>
            <label
              class="flex cursor-pointer items-center gap-1.5 text-[0.6875rem] text-muted"
              :title="t('ide.autoCheckHint')"
            >
              <input v-model="autoCheckRef" type="checkbox" class="accent-primary">
              <span>{{ t('ide.autoCheck') }}</span>
            </label>
          </div>
          <ProblemsPanel
            :items="problems"
            :checking="checking"
            @select="openProblem"
          />
        </div>

        <!-- Pestaña: Recursos -->
        <ResourcePanel
          v-else-if="rightTab === 'resources'"
          :report="report"
          :stat="stat"
          :history="buildHistory"
          :constrained="constrainedClocks"
        />

        <!-- Pestaña: Consola de compilación y grabación -->
        <div v-show="rightTab === 'log'" ref="logEl" class="min-h-0 flex-1 overflow-y-auto">
          <pre class="p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap text-fg">{{
            logText || t('fpga.logEmpty')
          }}</pre>
          <a
            v-if="compileBinLink && binObjectUrl"
            class="block px-3 pb-3 font-mono text-xs text-primary underline"
            :href="binObjectUrl"
            :download="compileBinLink.name"
            :title="t('fpga.downloadBinHint')"
          >{{ t('fpga.binConsoleLink', { name: compileBinLink.name, n: compileBinLink.n }) }}</a>
        </div>

        <!-- Pestaña: Monitor serie UART -->
        <div v-show="rightTab === 'uart'" class="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div class="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-border px-2.5 py-2">
            <span
              class="inline-block h-2 w-2 shrink-0 rounded-full"
              :class="uartConnected ? 'bg-success' : 'bg-subtle/70'"
              aria-hidden="true"
            />
            <label class="sr-only" for="fpga-uart-baud">{{ t('fpga.baud') }}</label>
            <select
              id="fpga-uart-baud"
              v-model.number="uartBaud"
              class="h-8 rounded-md border border-border bg-surface-2 px-2 font-mono text-xs text-fg"
              :disabled="uartConnected || uartBusy"
              :title="t('fpga.baudHint')"
            >
              <option v-for="n in UART_BAUDS" :key="n" :value="n">{{ n }}</option>
            </select>
            <AppButton
              size="sm"
              :disabled="uartBusy || uartConnected"
              :title="t('fpga.connectUartHint')"
              @click="onUartConnect"
            >
              <SwapLabel
                :options="[t('fpga.connectUart'), t('fpga.connectingUart')]"
                :index="uartBusy && !uartConnected ? 1 : 0"
              />
            </AppButton>
            <AppButton
              size="sm"
              variant="outline"
              :disabled="uartBusy || !uartConnected"
              :title="t('fpga.disconnectUartHint')"
              @click="onUartDisconnect"
            >
              {{ t('fpga.disconnectUart') }}
            </AppButton>
          </div>
          <div class="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b border-border bg-surface-2/30 px-2.5 py-1.5">
            <label class="flex cursor-pointer items-center gap-1 text-[0.6875rem] text-muted">
              <input v-model="uartTimestampsRef" type="checkbox" class="accent-primary">
              {{ t('uart.timestamps') }}
            </label>
            <label class="flex cursor-pointer items-center gap-1 text-[0.6875rem] text-muted">
              <input v-model="uartHexRef" type="checkbox" class="accent-primary">
              {{ t('uart.hex') }}
            </label>
            <label
              class="flex cursor-pointer items-center gap-1 text-[0.6875rem] text-muted"
              :title="t('uart.plotHint')"
            >
              <input v-model="showPlot" type="checkbox" class="accent-primary">
              {{ t('uart.plot') }}
            </label>
          </div>
          <UartPlot
            v-if="showPlot"
            :series="plotSeries"
            :version="plotVersion"
            class="min-h-[8rem]"
          />
          <div v-show="!showPlot" ref="uartEl" class="min-h-0 flex-1 overflow-y-auto">
            <pre class="p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap text-fg">{{
              uartView || t('fpga.uartEmpty')
            }}</pre>
          </div>
          <form
            class="flex shrink-0 items-center gap-1.5 border-t border-border p-2"
            @submit.prevent="sendUart"
          >
            <input
              v-model="uartInput"
              class="min-w-0 flex-1 rounded-md border border-border bg-surface-2 px-2.5 py-1.5 font-mono text-xs text-fg"
              :placeholder="t('uart.sendPlaceholder')"
              :disabled="!uartConnected"
              @keydown="onUartInputKey"
            >
            <select
              v-model="uartEnding"
              class="h-8 rounded-md border border-border bg-surface-2 px-1.5 font-mono text-[0.6875rem] text-fg"
              :title="t('uart.endingHint')"
            >
              <option v-for="e in UART_LINE_ENDINGS" :key="e" :value="e">{{ t(`uart.ending_${e}`) }}</option>
            </select>
            <AppButton
              size="sm"
              type="submit"
              :disabled="!uartConnected || !uartInput"
            >
              {{ t('uart.send') }}
            </AppButton>
          </form>
        </div>
      </section>
    </div>

    <AdvancedToolsModal
      :open="showAdvancedTools"
      :hidden="advancedSubmodalOpen"
      :usb-busy="usbBusy"
      :has-bitstream="hasBitstream || bin != null"
      :fs-supported="fsSupported"
      :folder-name="folderName"
      :has-folder="folderHandle != null"
      :artifacts="ARTIFACT_NAMES"
      @close="showAdvancedTools = false"
      @read-flash="onReadFlash"
      @erase-flash="onErase"
      @verify-flash="onVerifyFlash"
      @flash-upload="onFlashBinFile"
      @read-eeprom="onReadEeprom"
      @sram-compiled="onSramCompiled"
      @sram-upload="onSramUpload"
      @open-pll="openPll"
      @open-bram="openBram"
      @open-hex-view="onShowBinHex"
      @download-artifact="onDownloadArtifact"
      @share-project="onShare"
      @open-folder="onOpenFolder"
      @save-folder="onSaveFolder"
      @close-folder="onCloseFolder"
      @open-about="onOpenAbout"
    />

    <div
      v-if="showNoBin"
      class="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4"
    >
      <div class="max-w-md rounded-lg border border-border bg-surface p-5 shadow-lg">
        <p class="text-sm text-fg">{{ t('fpga.noBinTitle') }}</p>
        <div class="mt-4 flex flex-wrap gap-2">
          <AppButton @click="showNoBin = false; closeMenu(); void onManualCompile()">{{ t('fpga.compile') }}</AppButton>
          <AppButton variant="secondary" @click="closeMenu(); onChooseUpload()">{{ t('fpga.uploadBin') }}</AppButton>
          <AppButton variant="outline" @click="showNoBin = false">{{ t('fpga.cancel') }}</AppButton>
        </div>
      </div>
    </div>

    <div
      v-if="showFirefoxNotice"
      class="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4"
    >
      <div class="max-w-md rounded-lg border border-border bg-surface p-5 shadow-lg">
        <p class="text-sm font-semibold text-fg">{{ t('app.firefoxTitle') }}</p>
        <p class="mt-2 text-sm leading-relaxed text-muted">{{ t('app.firefoxBody') }}</p>
        <p class="mt-3 text-sm leading-relaxed text-muted">{{ t('app.firefoxSerial') }}</p>
        <a
          class="mt-2 inline-block text-sm text-primary underline"
          :href="webserialAddonUrl"
          target="_blank"
          rel="noopener noreferrer"
        >{{ t('app.firefoxSerialLink') }}</a>
        <p class="mt-1 break-all text-xs text-muted">{{ webserialAddonUrl }}</p>
        <div class="mt-4">
          <AppButton @click="dismissFirefoxNotice">{{ t('app.firefoxAccept') }}</AppButton>
        </div>
      </div>
    </div>
    <HelpModal :open="showHelp" @close="showHelp = false" />
    <AboutModal :open="showAbout" @close="showAbout = false" />
    <BoardHelpModal :board="helpBoard" @close="helpBoard = null" />
    <PcfIssueModal
      :issue="pcfIssue"
      :board-title="activeBoard.title"
      :board-pcf="activeBoard.starterPcf"
      :pcf-name="PROJECT_PCF"
      @add="addBoardPcfToProject"
      @close="pcfIssue = null"
    />
    <OpenProjectModal
      :open="showOpenProject"
      :error="projectOpenError"
      :busy="folderSaving"
      :examples="AZUKAR_EXAMPLES"
      :allowed-extensions="getAllowedImportExtensions()"
      :folder-supported="fsSupported"
      @example="onOpenExample"
      @files="onAddProjectFiles"
      @folder="onOpenFolder"
      @blank="onBlankProject"
      @close="showOpenProject = false"
    />
    <CustomBoardModal
      :open="showCustomModal"
      :initial="customDraft"
      @save="onCustomSave"
      @close="showCustomModal = false"
    />
    <ExportProjectModal
      :open="showExportModal"
      :initial-name="top.trim().replace(/\.v$/i, '') || 'top_module'"
      @export="handleConfirmExport"
      @close="showExportModal = false"
    />
    <PllModal
      :open="showPll"
      :busy="pllBusy"
      :default-input-mhz="12"
      :summary="pllSummary"
      :verilog="pllVerilog"
      :error="pllError"
      @run="onPllRun"
      @add="onPllAdd"
      @close="showPll = false"
    />
    <IcebramModal
      :open="showBram"
      :busy="bramBusy"
      :hex-files="hexFiles"
      :has-bitstream="hasBitstream"
      :error="bramError"
      :note="bramNote"
      @run="onBramRun"
      @generate="onBramGenerate"
      @close="showBram = false"
    />
    <ShareModal
      :open="showShare"
      :url="shareUrl"
      :file-count="files.length"
      @close="showShare = false"
    />
    <HexViewModal
      :open="showHexView"
      :title="hexTitle"
      :data="hexData"
      @close="showHexView = false"
    />
    <ConfirmModal
      :open="pendingProjectReplacement != null"
      :title="t('projectActions.replaceTitle')"
      :body="t('projectActions.replace')"
      :confirm-label="t('projectActions.replaceConfirm')"
      @confirm="confirmProjectReplacement"
      @close="cancelProjectReplacement"
    />
    <ConfirmModal
      :open="pendingDeleteName != null"
      :title="t('fpga.deleteFileTitle')"
      :body="t('fpga.deleteFileBody', { name: pendingDeleteName ?? '' })"
      :warning="files.length === 1 ? t('fpga.deleteLastFileWarning') : undefined"
      :confirm-label="t('fpga.deleteFileConfirm')"
      confirm-variant="danger"
      @confirm="confirmDeleteFile"
      @close="pendingDeleteName = null"
    />
    <ConfirmModal
      :open="pendingDeleteBoard != null"
      :title="t('board.removeTitle')"
      :body="t('board.removeBody', { name: pendingDeleteBoard?.title ?? '' })"
      :confirm-label="t('board.removeConfirm')"
      @confirm="confirmRemoveCustomBoard"
      @close="pendingDeleteBoard = null"
    />
    <ConfirmModal
      :open="pendingShare != null"
      :title="t('share.openTitle')"
      :body="t('share.openBody', { n: pendingShare?.files.length ?? 0 })"
      :confirm-label="t('share.openConfirm')"
      @confirm="acceptShared"
      @close="pendingShare = null"
    />
  </div>
</template>
