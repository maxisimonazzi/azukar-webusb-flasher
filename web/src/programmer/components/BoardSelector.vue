<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  type CSSProperties,
} from 'vue'
import { useI18n } from 'vue-i18n'

import { type BoardProfile } from '@programmer/fpga/boardTypes'

const props = defineProps<{
  modelValue: string
  listed: BoardProfile[]
  customs: BoardProfile[]
}>()

const emit = defineEmits<{
  'update:modelValue': [id: string]
  help: [id: string]
  remove: [id: string]
  custom: []
}>()

const { t } = useI18n()
const open = ref(false)
const root = ref<HTMLElement | null>(null)
const trigger = ref<HTMLButtonElement | null>(null)
const menu = ref<HTMLElement | null>(null)
const menuStyle = ref<CSSProperties>({})

const currentTitle = computed(() => {
  const listed = props.listed.find((b) => b.id === props.modelValue)
  if (listed) return listed.title
  const custom = props.customs.find((b) => b.id === props.modelValue)
  if (custom) return custom.title
  return props.modelValue
})

function close() {
  open.value = false
}

function updateMenuPosition() {
  const button = trigger.value
  if (!button) return
  const rect = button.getBoundingClientRect()
  const margin = 8
  const gap = 4
  const viewportWidth = document.documentElement.clientWidth
  const viewportHeight = document.documentElement.clientHeight
  const width = Math.min(Math.max(256, rect.width), Math.max(0, viewportWidth - margin * 2))
  const left = Math.min(
    Math.max(margin, rect.left),
    Math.max(margin, viewportWidth - width - margin),
  )
  const spaceBelow = Math.max(0, viewportHeight - rect.bottom - gap - margin)
  const spaceAbove = Math.max(0, rect.top - gap - margin)
  const renderedHeight = menu.value?.scrollHeight ?? 0
  const placeAbove = renderedHeight > spaceBelow && spaceAbove > spaceBelow

  menuStyle.value = {
    left: `${left}px`,
    width: `${width}px`,
    maxHeight: `${placeAbove ? spaceAbove : spaceBelow}px`,
    ...(placeAbove
      ? { bottom: `${viewportHeight - rect.top + gap}px`, top: 'auto' }
      : { top: `${rect.bottom + gap}px`, bottom: 'auto' }),
  }
}

async function toggle() {
  if (open.value) {
    close()
    return
  }
  updateMenuPosition()
  open.value = true
  await nextTick()
  updateMenuPosition()
}

function pick(id: string) {
  emit('update:modelValue', id)
  close()
}

function addUnlisted() {
  emit('custom')
  close()
}

function onHelp(id: string, ev: Event) {
  ev.stopPropagation()
  ev.preventDefault()
  emit('help', id)
  close()
}

function onRemove(id: string, ev: Event) {
  ev.stopPropagation()
  ev.preventDefault()
  emit('remove', id)
  close()
}

function onPointer(ev: PointerEvent) {
  const node = ev.target
  if (
    !(node instanceof Node) ||
    root.value?.contains(node) ||
    menu.value?.contains(node)
  ) return
  close()
}

onMounted(() => {
  document.addEventListener('pointerdown', onPointer)
  window.addEventListener('resize', updateMenuPosition)
  window.addEventListener('scroll', updateMenuPosition, true)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onPointer)
  window.removeEventListener('resize', updateMenuPosition)
  window.removeEventListener('scroll', updateMenuPosition, true)
})
</script>

<template>
  <div ref="root" class="relative" data-board-drop>
    <button
      ref="trigger"
      type="button"
      class="inline-flex w-full max-w-none items-center justify-between gap-1 rounded-lg border border-border bg-surface-2/60 px-2 py-1.5 text-xs font-semibold tracking-wide text-fg transition-colors hover:bg-surface-2"
      :aria-expanded="open"
      :aria-label="t('board.group')"
      @click="toggle"
    >
      <span class="truncate">{{ currentTitle }}</span>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 20 20"
        fill="currentColor"
        class="h-3.5 w-3.5 shrink-0 text-muted"
        aria-hidden="true"
      >
        <path
          fill-rule="evenodd"
          d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 10.94l3.71-3.71a.75.75 0 1 1 1.06 1.06l-4.24 4.24a.75.75 0 0 1-1.06 0L5.21 8.29a.75.75 0 0 1 .02-1.08z"
          clip-rule="evenodd"
        />
      </svg>
    </button>
    <Teleport to="body">
      <div
        v-if="open"
        ref="menu"
        class="fixed z-[60] overflow-y-auto rounded-lg border border-border bg-surface py-1 shadow-lg"
        :style="menuStyle"
        role="listbox"
      >
      <div
        v-for="b in listed"
        :key="b.id"
        class="flex items-center"
      >
        <button
          type="button"
          class="min-w-0 flex-1 truncate px-3 py-2 text-left text-sm text-fg hover:bg-surface-2"
          :class="b.id === modelValue ? 'font-semibold' : ''"
          role="option"
          :aria-selected="b.id === modelValue"
          @click="pick(b.id)"
        >
          {{ b.title }}
        </button>
        <button
          type="button"
          class="mr-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface-2 hover:text-primary"
          :title="t('board.help')"
          :aria-label="t('board.helpNamed', { name: b.title })"
          @click="onHelp(b.id, $event)"
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" class="h-4 w-4" aria-hidden="true">
            <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.75" />
            <path
              stroke="currentColor"
              stroke-width="1.75"
              stroke-linecap="round"
              d="M9.8 9.6a2.2 2.2 0 1 1 3.4 1.85c-.7.45-1.2.9-1.2 1.85"
            />
            <circle cx="12" cy="16.4" r="0.9" fill="currentColor" />
          </svg>
        </button>
      </div>
      <template v-if="customs.length">
        <div class="my-1 border-t border-border" />
        <div
          v-for="b in customs"
          :key="b.id"
          class="flex items-center"
        >
          <button
            type="button"
            class="min-w-0 flex-1 truncate px-3 py-2 text-left text-sm text-fg hover:bg-surface-2"
            :class="b.id === modelValue ? 'font-semibold' : ''"
            role="option"
            :aria-selected="b.id === modelValue"
            @click="pick(b.id)"
          >
            {{ b.title }}
          </button>
          <button
            type="button"
            class="mr-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface-2 hover:text-primary"
            :title="t('board.help')"
            :aria-label="t('board.helpNamed', { name: b.title })"
            @click="onHelp(b.id, $event)"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" class="h-4 w-4" aria-hidden="true">
              <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.75" />
              <path
                stroke="currentColor"
                stroke-width="1.75"
                stroke-linecap="round"
                d="M9.8 9.6a2.2 2.2 0 1 1 3.4 1.85c-.7.45-1.2.9-1.2 1.85"
              />
              <circle cx="12" cy="16.4" r="0.9" fill="currentColor" />
            </svg>
          </button>
          <button
            type="button"
            class="mr-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted hover:bg-error/10 hover:text-error"
            :title="t('board.remove')"
            :aria-label="t('board.removeNamed', { name: b.title })"
            @click="onRemove(b.id, $event)"
          >
            ×
          </button>
        </div>
      </template>
      <div class="my-1 border-t border-border" />
      <button
        type="button"
        class="block w-full px-3 py-2 text-left text-sm text-muted hover:bg-surface-2 hover:text-fg"
        @click="addUnlisted"
      >
        {{ t('board.unlisted') }}
      </button>
      </div>
    </Teleport>
  </div>
</template>
