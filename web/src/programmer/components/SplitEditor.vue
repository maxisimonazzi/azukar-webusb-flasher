<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import { toggleButtonClasses } from '@/components/ui/buttonStyles'
import ProjectActions from '@programmer/components/ProjectActions.vue'
import VerilogEditor from '@programmer/components/VerilogEditor.vue'
import { isPcfFilename } from '@programmer/fpga/files'
import type { EditorMark } from '@programmer/lib/editorExtensions'
import type { EditorLanguage } from '@programmer/lib/verilogEditor'
import { EDITOR_FONT_MAX, EDITOR_FONT_MIN } from '@programmer/prefs/editorFont'

export type SplitFpgaFile = {
  name: string
  content: string
  open: boolean
}

const props = defineProps<{
  files: SplitFpgaFile[]
  activeName: string
  fontSize: number
  marksFor: (fileName: string) => EditorMark[]
  lineCountLabel: string
  folderName: string
  folderSupported: boolean
  folderSaving: boolean
  renaming: string | null
  renameWhere: 'tree' | 'tabs' | null
  renameDraft: string
}>()

const emit = defineEmits<{
  'update:activeName': [name: string]
  'update-content': [name: string, content: string]
  'close-tab': [name: string]
  'reorder-tab': [fromName: string, beforeName: string | null]
  'add-file': []
  save: []
  'bump-font': [delta: number]
  open: []
  'save-folder': []
  'export-zip': []
  'begin-rename': [name: string]
  'update:renameDraft': [value: string]
  'rename-key': [ev: KeyboardEvent]
  'commit-rename': []
}>()

const { t } = useI18n()

const primaryEditorRef = ref<InstanceType<typeof VerilogEditor> | null>(null)
const tablistRef = ref<HTMLElement | null>(null)
const tabsRenameInput = ref<HTMLInputElement | null>(null)
const isSplit = ref(false)
const secondaryName = ref('')
const liveAnnouncement = ref('')

// Pointer drag state for horizontal tab reordering.
const DRAG_THRESHOLD_PX = 5
const dragName = ref<string | null>(null)
const dragDx = ref(0)

type PendingDrag = {
  name: string
  pointerId: number
  startX: number
  startScrollLeft: number
  tabEl: HTMLElement
}

type ActiveDrag = PendingDrag & {
  currentX: number
  beforeName: string | null | undefined // undefined = no-op (own slot)
}

let pendingDrag: PendingDrag | null = null
let activeDrag: ActiveDrag | null = null
let autoScrollRaf: number | null = null
let lastAutoScrollTime = 0
let announcementTimer: number | null = null
let suppressClickCleanup: (() => void) | null = null
let dragGeneration = 0

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function announce(message: string) {
  if (announcementTimer != null) window.clearTimeout(announcementTimer)
  liveAnnouncement.value = ''
  announcementTimer = window.setTimeout(() => {
    liveAnnouncement.value = message
    announcementTimer = null
  }, 50)
}

function tabElements(): HTMLElement[] {
  const list = tablistRef.value
  if (!list) return []
  return Array.from(list.querySelectorAll<HTMLElement>('[data-tab-name]'))
}

function tabElementByName(name: string): HTMLElement | null {
  return tabElements().find((el) => el.dataset.tabName === name) ?? null
}

function clearDropMarker() {
  const list = tablistRef.value
  if (!list) return
  list.removeAttribute('data-drop')
  list.style.removeProperty('--drop-x')
  list.style.removeProperty('--drop-y')
  list.style.removeProperty('--drop-h')
}

function isNoOpDrop(fromName: string, beforeName: string | null): boolean {
  const names = openTabs.value.map((f) => f.name)
  const fromIdx = names.indexOf(fromName)
  if (fromIdx < 0) return true
  if (beforeName === fromName) return true
  if (beforeName === null) return fromIdx === names.length - 1
  return names[fromIdx + 1] === beforeName
}

function updateDropTarget() {
  const drag = activeDrag
  const list = tablistRef.value
  if (!drag || !list) return

  const items = tabElements()
  if (items.length <= 1) {
    drag.beforeName = undefined
    clearDropMarker()
    return
  }

  const listRect = list.getBoundingClientRect()
  const clampedClientX = Math.max(listRect.left, Math.min(listRect.right, drag.currentX))
  const pointerInList = clampedClientX - listRect.left - list.clientLeft + list.scrollLeft

  let beforeIndex = items.length
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i]!
    const midpoint = item.offsetLeft + item.offsetWidth / 2
    if (pointerInList < midpoint) {
      beforeIndex = i
      break
    }
  }

  const beforeName = beforeIndex < items.length ? (items[beforeIndex]!.dataset.tabName ?? null) : null
  if (isNoOpDrop(drag.name, beforeName)) {
    drag.beforeName = undefined
    clearDropMarker()
    return
  }

  drag.beforeName = beforeName
  const prevEl = beforeIndex > 0 ? items[beforeIndex - 1]! : null
  const nextEl = beforeIndex < items.length ? items[beforeIndex]! : null
  let dropX: number
  if (prevEl && nextEl) {
    const prevRect = prevEl.getBoundingClientRect()
    const nextRect = nextEl.getBoundingClientRect()
    dropX = (prevRect.right + nextRect.left) / 2
  } else if (nextEl) {
    dropX = nextEl.getBoundingClientRect().left - 2
  } else if (prevEl) {
    dropX = prevEl.getBoundingClientRect().right + 2
  } else {
    clearDropMarker()
    return
  }

  const refRect = (nextEl ?? prevEl)!.getBoundingClientRect()
  list.setAttribute('data-drop', '')
  list.style.setProperty('--drop-x', `${Math.round(dropX)}px`)
  list.style.setProperty('--drop-y', `${Math.round(refRect.top + 2)}px`)
  list.style.setProperty('--drop-h', `${Math.max(16, Math.round(refRect.height - 4))}px`)
}

function stopAutoScroll() {
  if (autoScrollRaf != null) {
    cancelAnimationFrame(autoScrollRaf)
    autoScrollRaf = null
  }
  lastAutoScrollTime = 0
}

function clampDragDx(drag: ActiveDrag, rawDx: number): number {
  const list = tablistRef.value
  if (!list) return rawDx
  const items = tabElements()
  const last = items[items.length - 1]
  const contentEnd = last ? last.offsetLeft + last.offsetWidth : list.clientWidth
  const minDx = -drag.tabEl.offsetLeft
  const maxDx = Math.max(minDx, contentEnd - drag.tabEl.offsetLeft - drag.tabEl.offsetWidth)
  return Math.max(minDx, Math.min(maxDx, rawDx))
}

function stepAutoScroll(now: number) {
  autoScrollRaf = null
  const drag = activeDrag
  const list = tablistRef.value
  if (!drag || !list) return

  const dt = lastAutoScrollTime > 0 ? Math.min(64, now - lastAutoScrollTime) : 16
  lastAutoScrollTime = now

  if (list.scrollWidth > list.clientWidth) {
    const listRect = list.getBoundingClientRect()
    const tabWidth = drag.tabEl.offsetWidth || 80
    const edgeZone = Math.min(tabWidth, listRect.width / 3)
    let velocity = 0
    if (drag.currentX < listRect.left + edgeZone) {
      const ratio = Math.min(2, (listRect.left + edgeZone - drag.currentX) / Math.max(1, edgeZone))
      velocity = -ratio * 0.45
    } else if (drag.currentX > listRect.right - edgeZone) {
      const ratio = Math.min(2, (drag.currentX - (listRect.right - edgeZone)) / Math.max(1, edgeZone))
      velocity = ratio * 0.45
    }
    if (velocity !== 0) {
      const prevScroll = list.scrollLeft
      list.scrollLeft += velocity * dt
      if (list.scrollLeft !== prevScroll) {
        dragDx.value = clampDragDx(
          drag,
          drag.currentX - drag.startX + (list.scrollLeft - drag.startScrollLeft),
        )
        updateDropTarget()
      }
    }
  }

  autoScrollRaf = requestAnimationFrame(stepAutoScroll)
}

function armClickSuppression() {
  suppressClickCleanup?.()
  const block = (ev: MouseEvent) => {
    ev.preventDefault()
    ev.stopPropagation()
  }
  window.addEventListener('click', block, { capture: true, once: true })
  const timer = window.setTimeout(() => {
    window.removeEventListener('click', block, { capture: true })
    suppressClickCleanup = null
  }, 150)
  suppressClickCleanup = () => {
    window.clearTimeout(timer)
    window.removeEventListener('click', block, { capture: true })
    suppressClickCleanup = null
  }
}

function runFlipAnimations(beforeRects: Map<string, DOMRect>, gen: number) {
  if (prefersReducedMotion()) return
  for (const el of tabElements()) {
    const name = el.dataset.tabName
    if (!name) continue
    const oldRect = beforeRects.get(name)
    if (!oldRect) continue
    const newRect = el.getBoundingClientRect()
    const deltaX = oldRect.left - newRect.left
    if (Math.abs(deltaX) < 1) continue
    const anim = el.animate(
      [{ translate: `${deltaX}px 0` }, { translate: '0 0' }],
      { duration: 180, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
    )
    anim.onfinish = () => {
      if (dragGeneration !== gen) return
    }
  }
}

function detachDragListeners() {
  document.removeEventListener('pointermove', onDocumentPointerMove)
  document.removeEventListener('pointerup', onDocumentPointerUp)
  document.removeEventListener('pointercancel', onDocumentPointerCancel)
  window.removeEventListener('keydown', onDragKeydown)
}

function endDragCleanup(tabEl: HTMLElement | null, pointerId: number) {
  stopAutoScroll()
  detachDragListeners()
  clearDropMarker()
  document.documentElement.classList.remove('tab-drag-active')
  if (tabEl) {
    try {
      if (tabEl.hasPointerCapture(pointerId)) tabEl.releasePointerCapture(pointerId)
    } catch {
      /* ignore if capture was already lost */
    }
  }
}

async function finishActiveDrag(commit: boolean) {
  const drag = activeDrag
  if (!drag) return
  activeDrag = null
  const gen = ++dragGeneration

  // Capture every tab's current on-screen rect before resetting drag translate.
  const beforeRects = new Map<string, DOMRect>()
  for (const el of tabElements()) {
    const name = el.dataset.tabName
    if (!name) continue
    if (name !== drag.name) {
      el.getAnimations().forEach((a) => a.finish())
    }
    beforeRects.set(name, el.getBoundingClientRect())
  }

  endDragCleanup(drag.tabEl, drag.pointerId)
  dragName.value = null
  dragDx.value = 0
  armClickSuppression()

  if (commit && drag.beforeName !== undefined) {
    emit('reorder-tab', drag.name, drag.beforeName)
    await nextTick()
    const movedEl = tabElementByName(drag.name)
    movedEl?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    runFlipAnimations(beforeRects, gen)
    const idx = openTabs.value.findIndex((f) => f.name === drag.name)
    if (idx >= 0) {
      announce(t('fpga.tabMoved', { name: drag.name, pos: idx + 1, total: openTabs.value.length }))
    }
  } else {
    await nextTick()
    const el = tabElementByName(drag.name)
    el?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    runFlipAnimations(beforeRects, gen)
    if (!commit) {
      announce(t('fpga.tabReorderCancelled'))
    }
  }
}

function onDragKeydown(ev: KeyboardEvent) {
  if (ev.key === 'Escape' && activeDrag) {
    ev.preventDefault()
    void finishActiveDrag(false)
  }
}

function onDocumentPointerMove(ev: PointerEvent) {
  if (pendingDrag && ev.pointerId === pendingDrag.pointerId) {
    const dx = ev.clientX - pendingDrag.startX
    if (Math.abs(dx) < DRAG_THRESHOLD_PX) return

    const started = pendingDrag
    pendingDrag = null
    dragGeneration += 1
    activeDrag = {
      ...started,
      currentX: ev.clientX,
      beforeName: undefined,
    }
    dragName.value = started.name
    dragDx.value = clampDragDx(activeDrag, dx)
    document.documentElement.classList.add('tab-drag-active')
    window.addEventListener('keydown', onDragKeydown)
    try {
      started.tabEl.setPointerCapture(ev.pointerId)
    } catch {
      /* synthetic pointer events without active capture */
    }
    if (props.activeName !== started.name) {
      emit('update:activeName', started.name)
    }
    updateDropTarget()
    stopAutoScroll()
    autoScrollRaf = requestAnimationFrame(stepAutoScroll)
    return
  }

  if (!activeDrag || ev.pointerId !== activeDrag.pointerId) return
  const list = tablistRef.value
  activeDrag.currentX = ev.clientX
  dragDx.value = clampDragDx(
    activeDrag,
    ev.clientX - activeDrag.startX + ((list?.scrollLeft ?? 0) - activeDrag.startScrollLeft),
  )
  updateDropTarget()
}

function onDocumentPointerUp(ev: PointerEvent) {
  if (pendingDrag && ev.pointerId === pendingDrag.pointerId) {
    pendingDrag = null
    detachDragListeners()
    return
  }
  if (!activeDrag || ev.pointerId !== activeDrag.pointerId) return
  void finishActiveDrag(true)
}

function onDocumentPointerCancel(ev: PointerEvent) {
  if (pendingDrag && ev.pointerId === pendingDrag.pointerId) {
    pendingDrag = null
    detachDragListeners()
    return
  }
  if (!activeDrag || ev.pointerId !== activeDrag.pointerId) return
  void finishActiveDrag(false)
}

function onTabPointerDown(ev: PointerEvent, name: string) {
  if (ev.button !== 0) return
  if (props.renaming === name && props.renameWhere === 'tabs') return
  if (pendingDrag || activeDrag) return
  const target = ev.target as HTMLElement | null
  if (target?.closest('[data-tab-close]')) return

  const tabEl = ev.currentTarget as HTMLElement | null
  const list = tablistRef.value
  if (!tabEl || !list) return

  pendingDrag = {
    name,
    pointerId: ev.pointerId,
    startX: ev.clientX,
    startScrollLeft: list.scrollLeft,
    tabEl,
  }
  document.addEventListener('pointermove', onDocumentPointerMove)
  document.addEventListener('pointerup', onDocumentPointerUp)
  document.addEventListener('pointercancel', onDocumentPointerCancel)
}

function onTabLostPointerCapture(ev: PointerEvent) {
  if (!activeDrag || ev.pointerId !== activeDrag.pointerId) return
  void finishActiveDrag(true)
}

function onTabMouseDown(ev: MouseEvent) {
  // Prevent Windows/Linux middle-click autoscroll so auxclick cleanly closes the tab.
  if (ev.button === 1) ev.preventDefault()
}

function onTabAuxClick(ev: MouseEvent, name: string) {
  if (ev.button !== 1) return
  if (props.renaming === name && props.renameWhere === 'tabs') return
  ev.preventDefault()
  emit('close-tab', name)
}

async function moveTabByKeyboard(name: string, direction: -1 | 1) {
  const names = openTabs.value.map((f) => f.name)
  const idx = names.indexOf(name)
  if (idx < 0) return
  const targetIdx = idx + direction
  if (targetIdx < 0 || targetIdx >= names.length) return

  const beforeName = direction === -1 ? names[targetIdx]! : (names[targetIdx + 1] ?? null)
  const beforeRects = new Map<string, DOMRect>()
  for (const el of tabElements()) {
    const tabName = el.dataset.tabName
    if (!tabName) continue
    el.getAnimations().forEach((a) => a.finish())
    beforeRects.set(tabName, el.getBoundingClientRect())
  }

  const gen = ++dragGeneration
  emit('reorder-tab', name, beforeName)
  await nextTick()
  const movedEl = tabElementByName(name)
  movedEl?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  const focusBtn = movedEl?.querySelector<HTMLButtonElement>('[data-tab-trigger]')
  focusBtn?.focus({ preventScroll: true })
  runFlipAnimations(beforeRects, gen)
  announce(t('fpga.tabMoved', { name, pos: targetIdx + 1, total: names.length }))
}

function focusTabByIndex(index: number) {
  const tabs = openTabs.value
  if (!tabs.length) return
  const target = tabs[(index + tabs.length) % tabs.length]
  if (!target) return
  emit('update:activeName', target.name)
  void nextTick(() => {
    const el = tabElementByName(target.name)
    el?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    el?.querySelector<HTMLButtonElement>('[data-tab-trigger]')?.focus({ preventScroll: true })
  })
}

function onTabKeydown(ev: KeyboardEvent, name: string) {
  if (ev.altKey && !ev.ctrlKey && !ev.metaKey && !ev.shiftKey) {
    if (ev.key === 'ArrowLeft') {
      ev.preventDefault()
      void moveTabByKeyboard(name, -1)
      return
    }
    if (ev.key === 'ArrowRight') {
      ev.preventDefault()
      void moveTabByKeyboard(name, 1)
      return
    }
  }
  if (ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey) return

  const idx = openTabs.value.findIndex((f) => f.name === name)
  if (idx < 0) return
  if (ev.key === 'ArrowLeft') {
    ev.preventDefault()
    focusTabByIndex(idx - 1)
  } else if (ev.key === 'ArrowRight') {
    ev.preventDefault()
    focusTabByIndex(idx + 1)
  } else if (ev.key === 'Home') {
    ev.preventDefault()
    focusTabByIndex(0)
  } else if (ev.key === 'End') {
    ev.preventDefault()
    focusTabByIndex(openTabs.value.length - 1)
  }
}

watch(isSplit, (split) => {
  if (!split) return
  if (!secondaryName.value || secondaryName.value === props.activeName) {
    const other = props.files.find((f) => f.name !== props.activeName)
    secondaryName.value = other ? other.name : props.activeName
  }
})

watch(
  () => props.activeName,
  (name) => {
    if (!name || activeDrag) return
    void nextTick(() => {
      tabElementByName(name)?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    })
  },
)

watch(
  () => props.files,
  (currentFiles) => {
    if (isSplit.value && !currentFiles.some((f) => f.name === secondaryName.value)) {
      const other = currentFiles.find((f) => f.name !== props.activeName)
      secondaryName.value = other ? other.name : props.activeName
    }
  },
  { deep: true },
)

watch(
  () => [props.renaming, props.renameWhere],
  ([name, where]) => {
    if (!name || where !== 'tabs') return
    void nextTick(() => {
      const input = Array.isArray(tabsRenameInput.value)
        ? tabsRenameInput.value[0]
        : tabsRenameInput.value
      input?.focus()
      input?.select()
    })
  },
)

onBeforeUnmount(() => {
  if (activeDrag) {
    endDragCleanup(activeDrag.tabEl, activeDrag.pointerId)
    activeDrag = null
  } else if (pendingDrag) {
    detachDragListeners()
    pendingDrag = null
  }
  suppressClickCleanup?.()
  if (announcementTimer != null) window.clearTimeout(announcementTimer)
})

const openTabs = computed(() => props.files.filter((f) => f.open))
const primaryFile = computed(
  () => props.files.find((f) => f.name === props.activeName && f.open) ?? null,
)
const secondaryFile = computed(
  () => props.files.find((f) => f.name === secondaryName.value) ?? null,
)

function languageFor(name: string): EditorLanguage {
  if (isPcfFilename(name)) return 'pcf'
  return name.toLowerCase().endsWith('.v') ? 'verilog' : 'plain'
}

function jumpToLine(line: number) {
  primaryEditorRef.value?.jumpToLine(line)
}

defineExpose({ jumpToLine })
</script>

<template>
  <div class="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-surface">
    <!-- Barra de pestañas y acciones de proyecto / vista dividida -->
    <div class="flex shrink-0 flex-wrap items-center gap-2 border-b border-border bg-surface-2/80 px-2 py-1">
      <div class="flex min-w-0 flex-1 items-center gap-1">
        <div
          ref="tablistRef"
          class="editor-tablist relative flex min-w-0 items-center gap-1 overflow-x-auto py-0.5"
          role="tablist"
          :aria-label="t('fpga.tabListLabel')"
        >
          <div
            v-for="f in openTabs"
            :key="f.name"
            :data-tab-name="f.name"
            role="tab"
            :aria-selected="f.name === activeName"
            class="group relative flex shrink-0 items-center gap-1 rounded-md border py-1 pr-1 pl-2.5 text-xs font-semibold whitespace-nowrap select-none transition-[background-color,border-color,color,box-shadow] [scroll-margin-inline:0.5rem]"
            :class="[
              f.name === activeName
                ? 'border-border-strong/60 bg-surface-3 text-fg'
                : 'border-transparent text-muted hover:bg-surface-3/55 hover:text-fg',
              dragName === f.name
                ? 'z-20 cursor-grabbing shadow-md ring-1 ring-primary/40'
                : '',
            ]"
            :style="
              dragName === f.name
                ? { translate: `${dragDx}px 0`, pointerEvents: 'none' }
                : undefined
            "
            @click="!(renaming === f.name && renameWhere === 'tabs') && emit('update:activeName', f.name)"
            @mousedown="onTabMouseDown"
            @auxclick="onTabAuxClick($event, f.name)"
            @pointerdown="onTabPointerDown($event, f.name)"
            @lostpointercapture="onTabLostPointerCapture"
          >
            <input
              v-if="renaming === f.name && renameWhere === 'tabs'"
              ref="tabsRenameInput"
              :value="renameDraft"
              class="w-28 bg-transparent font-mono text-xs text-fg outline-none"
              :aria-label="t('fpga.renameHint')"
              @input="emit('update:renameDraft', ($event.target as HTMLInputElement).value)"
              @click.stop
              @pointerdown.stop
              @keydown="emit('rename-key', $event)"
              @blur="emit('commit-rename')"
            >
            <button
              v-else
              type="button"
              data-tab-trigger="true"
              :tabindex="f.name === activeName ? 0 : -1"
              class="cursor-grab bg-transparent p-0 font-mono text-xs font-semibold text-inherit active:cursor-grabbing"
              :title="t('fpga.tabDragHint')"
              @dblclick.prevent.stop="emit('begin-rename', f.name)"
              @keydown="onTabKeydown($event, f.name)"
            >
              {{ f.name }}
            </button>
            <button
              type="button"
              data-tab-close="true"
              tabindex="-1"
              class="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded text-muted transition-colors hover:bg-fg/15 hover:text-fg focus-visible:bg-fg/15 focus-visible:text-fg"
              :class="f.name === activeName ? 'opacity-90' : 'opacity-65 group-hover:opacity-100'"
              :title="t('fpga.closeTab')"
              :aria-label="t('fpga.closeTab')"
              @pointerdown.stop
              @click.stop="emit('close-tab', f.name)"
            >
              <svg
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                class="h-3.5 w-3.5"
                aria-hidden="true"
              >
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </button>
          </div>
        </div>
        <button
          type="button"
          class="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md border border-dashed border-primary/60 text-sm font-bold text-primary transition-colors hover:bg-primary/10"
          :title="t('fpga.addFile')"
          :aria-label="t('fpga.addFile')"
          @click="emit('add-file')"
        >
          +
        </button>
        <span class="sr-only" aria-live="polite">{{ liveAnnouncement }}</span>
      </div>

      <div class="ml-auto flex shrink-0 items-center gap-2 pr-1">
        <ProjectActions
          :file-count="files.length"
          :folder-name="folderName"
          :folder-supported="folderSupported"
          :busy="folderSaving"
          @open="emit('open')"
          @save="emit('save-folder')"
          @export="emit('export-zip')"
        />

        <span class="h-4 w-px bg-border" aria-hidden="true" />

        <button
          type="button"
          :class="toggleButtonClasses(isSplit, 'gap-1.5 text-xs')"
          :aria-pressed="isSplit"
          :title="isSplit ? t('fpga.singleView') : t('fpga.splitView')"
          @click="isSplit = !isSplit"
        >
          <svg class="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
            <line x1="12" y1="3" x2="12" y2="21" />
          </svg>
          <span class="hidden sm:inline">{{ isSplit ? t('fpga.singleView') : t('fpga.splitView') }}</span>
        </button>
      </div>
    </div>

    <!-- Editores: simple o dividido -->
    <div class="flex min-h-0 flex-1 overflow-hidden max-md:h-[50vh] md:max-desk:h-[62vh]">
      <div
        class="flex min-h-0 flex-col overflow-hidden"
        :class="isSplit ? 'w-1/2 border-r border-border' : 'w-full'"
      >
        <div
          v-if="isSplit"
          class="flex items-center justify-between border-b border-border/70 bg-surface-2/40 px-3 py-1 text-xs text-muted"
        >
          <span class="font-mono font-semibold text-fg">{{ activeName }}</span>
          <span class="text-[0.6875rem]">{{ t('fpga.primaryEditor') }}</span>
        </div>
        <div class="min-h-0 flex-1 p-2">
          <VerilogEditor
            v-if="primaryFile"
            :key="activeName"
            ref="primaryEditorRef"
            :model-value="primaryFile.content"
            :font-size="fontSize"
            :language="languageFor(activeName)"
            :marks="marksFor(activeName)"
            height-class="h-full min-h-0"
            @update:model-value="emit('update-content', activeName, $event)"
            @save="emit('save')"
          />
          <p v-else class="p-4 text-sm leading-relaxed text-muted">
            {{ files.length === 0 ? t('fpga.emptyProject') : t('fpga.noOpenTab') }}
          </p>
        </div>
      </div>

      <div
        v-if="isSplit"
        class="flex min-h-0 w-1/2 flex-col overflow-hidden bg-surface"
      >
        <div class="flex items-center justify-between gap-2 border-b border-border/70 bg-surface-2/40 px-3 py-1 text-xs">
          <label class="flex min-w-0 items-center gap-1.5 text-muted">
            <span>{{ t('fpga.secondaryFile') }}</span>
            <select
              v-model="secondaryName"
              class="rounded border border-border bg-surface px-2 py-0.5 font-mono text-xs text-fg"
            >
              <option v-for="f in files" :key="f.name" :value="f.name">
                {{ f.name }}
              </option>
            </select>
          </label>
          <button
            type="button"
            class="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded text-muted hover:bg-surface-2 hover:text-fg"
            :title="t('fpga.singleView')"
            :aria-label="t('fpga.singleView')"
            @click="isSplit = false"
          >
            ×
          </button>
        </div>
        <div class="min-h-0 flex-1 p-2">
          <VerilogEditor
            v-if="secondaryFile"
            :key="secondaryName"
            :model-value="secondaryFile.content"
            :font-size="fontSize"
            :language="languageFor(secondaryName)"
            :marks="marksFor(secondaryName)"
            height-class="h-full min-h-0"
            @update:model-value="emit('update-content', secondaryName, $event)"
            @save="emit('save')"
          />
        </div>
      </div>
    </div>

    <!-- Barra de estado inferior del editor (líneas + tamaño de letra) -->
    <div class="flex shrink-0 items-center justify-between gap-3 border-t border-border bg-surface-2/50 px-3 py-1 text-xs text-muted">
      <span class="font-mono">{{ lineCountLabel }}</span>
      <div class="flex items-center gap-1">
        <button
          type="button"
          class="inline-flex min-h-6 min-w-6 cursor-pointer items-center justify-center rounded px-1.5 text-xs font-semibold text-muted hover:bg-surface-2 hover:text-fg disabled:opacity-30"
          :disabled="fontSize <= EDITOR_FONT_MIN"
          :title="t('editor.fontSmaller')"
          @click="emit('bump-font', -1)"
        >
          A−
        </button>
        <span class="min-w-[2.25rem] text-center font-mono text-xs text-fg">{{ fontSize }} px</span>
        <button
          type="button"
          class="inline-flex min-h-6 min-w-6 cursor-pointer items-center justify-center rounded px-1.5 text-xs font-semibold text-muted hover:bg-surface-2 hover:text-fg disabled:opacity-30"
          :disabled="fontSize >= EDITOR_FONT_MAX"
          :title="t('editor.fontLarger')"
          @click="emit('bump-font', 1)"
        >
          A+
        </button>
      </div>
    </div>
  </div>
</template>
