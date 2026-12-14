<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import AppButton from '@programmer/components/ui/AppButton.vue'
import { filterExamples } from '@programmer/fpga/exampleSearch'
import type { FpgaExample } from '@programmer/fpga/examples'

type Section = 'examples' | 'files' | 'folder' | 'blank'

const props = defineProps<{
  open: boolean
  examples: FpgaExample[]
  allowedExtensions: string[]
  folderSupported: boolean
  error?: string
  busy?: boolean
  simulation?: boolean
}>()

const emit = defineEmits<{
  close: []
  example: [example: FpgaExample]
  files: [files: File[]]
  folder: []
  blank: []
}>()

const { t } = useI18n()
const section = ref<Section>('examples')
const selectedExample = ref<FpgaExample | null>(null)
const selectedFiles = ref<File[]>([])
const filePicker = ref<HTMLInputElement | null>(null)
const bumping = ref(false)
const search = ref('')
const filteredExamples = computed(() => filterExamples(props.examples, search.value, t))
watch(filteredExamples, (items) => {
  if (!items.some((item) => item.id === selectedExample.value?.id)) selectedExample.value = null
})

const accept = computed(() => [...props.allowedExtensions.map((ext) => `.${ext}`), '.zip'].join(','))

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) return
    section.value = 'examples'
    search.value = ''
    selectedExample.value = null
    selectedFiles.value = []
  },
)

function chooseFiles(event: Event) {
  const input = event.target as HTMLInputElement
  selectedFiles.value = Array.from(input.files ?? [])
  input.value = ''
}

function openExample(example: FpgaExample) {
  selectedExample.value = example
  if (!props.busy) emit('example', example)
}

function onBackdrop() {
  bumping.value = false
  requestAnimationFrame(() => {
    bumping.value = true
  })
}

function onKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape') return
  event.preventDefault()
  emit('close')
}
</script>

<template>
  <div
    v-if="props.open"
    class="fixed inset-0 z-[60] flex items-center justify-center bg-black/45 p-4"
    @click.self="onBackdrop"
    @keydown="onKeydown"
  >
    <div
      class="flex h-[min(44rem,88vh)] w-full max-w-5xl flex-col overflow-hidden rounded-lg border border-border bg-surface shadow-xl"
      :class="bumping ? 'modal-nudge' : ''"
      role="dialog"
      aria-modal="true"
      :aria-label="t('openProject.title')"
      @animationend="bumping = false"
    >
      <header class="flex shrink-0 items-center justify-between border-b border-border px-5 py-3">
        <h2 class="text-base font-semibold text-fg">{{ t('openProject.title') }}</h2>
        <button
          type="button"
          class="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-fg"
          :title="t('fpga.cancel')"
          :aria-label="t('fpga.cancel')"
          @click="emit('close')"
        >
          <svg viewBox="0 0 20 20" fill="currentColor" class="h-4 w-4" aria-hidden="true">
            <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22z" />
          </svg>
        </button>
      </header>

      <p v-if="error" role="alert" class="px-5 py-2 text-sm text-error">{{ error }}</p>
      <div class="flex min-h-0 flex-1 max-md:flex-col" :class="busy ? 'pointer-events-none opacity-60' : ''" :inert="busy || undefined">
        <nav class="w-52 shrink-0 border-r border-border bg-surface-2/60 p-2 max-md:w-full max-md:border-r-0 max-md:border-b">
          <div class="flex flex-col gap-1 max-md:flex-row max-md:overflow-x-auto">
            <button
              v-for="item in (['examples', 'files', 'folder', 'blank'] as Section[])"
              :key="item"
              type="button"
              class="flex items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-semibold whitespace-nowrap"
              :class="section === item ? 'bg-primary/12 text-primary' : 'text-fg hover:bg-surface-3'"
              @click="section = item"
            >
              <svg v-if="item === 'examples'" viewBox="0 0 24 24" fill="currentColor" class="h-5 w-5" aria-hidden="true">
                <path d="M10 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-8l-2-2Z" />
              </svg>
              <svg v-else-if="item === 'files'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="h-5 w-5" aria-hidden="true">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" /><path d="M14 2v6h6" />
              </svg>
              <svg v-else-if="item === 'folder'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="h-5 w-5" aria-hidden="true">
                <path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
              </svg>
              <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="h-5 w-5" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
              {{ t(`openProject.${item}`) }}
            </button>
          </div>
        </nav>

        <main class="min-h-0 flex-1 overflow-y-auto p-5">
          <section v-if="section === 'examples'">
            <h3 class="mb-3 text-sm font-semibold text-fg">
              {{ simulation ? t('projectActions.simulationLibraryTitle') : t('openProject.examplesTitle') }}
            </h3>
            <input
              v-model="search"
              type="search"
              :aria-label="t('projectActions.search')"
              class="mb-4 w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm text-fg"
              :placeholder="t('projectActions.searchHint')"
            >
            <p v-if="simulation" class="mb-4 text-xs text-muted">{{ t('projectActions.simulationHint') }}</p>
            <p v-if="!filteredExamples.length" role="status" class="py-8 text-center text-sm text-muted">{{ t('projectActions.noResults') }}</p>
            <div class="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-2.5">
              <button
                v-for="example in filteredExamples"
                :key="example.id"
                type="button"
                class="group flex min-h-20 cursor-pointer flex-col items-start justify-between rounded-md border px-3.5 py-3 text-left transition-[background-color,border-color,transform] duration-150 ease-out active:scale-[0.99]"
                :class="selectedExample?.id === example.id
                  ? 'border-primary bg-primary/10 ring-1 ring-primary/30'
                  : 'border-border bg-surface-2/40 hover:border-primary/50 hover:bg-surface-2'"
                @click="selectedExample = example"
                @dblclick="openExample(example)"
              >
                <span class="font-mono text-[0.6875rem] font-semibold text-accent">
                  {{ String(example.order).padStart(2, '0') }}
                </span>
                <span class="mt-2 text-xs leading-snug font-semibold text-fg">
                  {{ t(example.titleKey) }}
                </span>
              </button>
            </div>
          </section>

          <section v-else-if="section === 'files'" class="mx-auto max-w-2xl">
            <h3 class="text-sm font-semibold text-fg">{{ t('openProject.filesTitle') }}</h3>
            <p class="mt-1 text-sm leading-relaxed text-muted">{{ t('openProject.filesHint', { exts: accept }) }}</p>
            <input
              ref="filePicker"
              type="file"
              multiple
              :accept="accept"
              class="hidden"
              @change="chooseFiles"
            >
            <button
              type="button"
              class="mt-5 flex min-h-40 w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-border-strong bg-surface-2/50 px-6 text-center hover:border-primary hover:bg-primary/5"
              @click="filePicker?.click()"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" class="h-10 w-10 text-primary" aria-hidden="true">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" /><path d="M14 2v6h6M12 18v-6m-3 3h6" />
              </svg>
              <span class="mt-3 text-sm font-semibold text-fg">{{ t('openProject.chooseFiles') }}</span>
              <span class="mt-1 text-xs text-muted">{{ t('openProject.multipleFiles') }}</span>
            </button>
            <ul v-if="selectedFiles.length" class="mt-4 divide-y divide-border rounded-lg border border-border bg-surface-2">
              <li v-for="file in selectedFiles" :key="`${file.name}-${file.size}`" class="flex items-center gap-2 px-3 py-2 text-sm">
                <span class="min-w-0 flex-1 truncate font-mono text-fg">{{ file.name }}</span>
                <span class="text-xs text-muted">{{ file.size.toLocaleString() }} B</span>
              </li>
            </ul>
          </section>

          <section v-else-if="section === 'folder'" class="mx-auto flex h-full max-w-2xl flex-col items-center justify-center text-center">
            <div class="flex h-20 w-20 items-center justify-center rounded-lg border border-border-strong bg-surface-2 text-primary">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" class="h-10 w-10" aria-hidden="true">
                <path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
              </svg>
            </div>
            <h3 class="mt-3 text-base font-semibold text-fg">{{ t('openProject.folderTitle') }}</h3>
            <p class="mt-2 max-w-lg text-sm leading-relaxed text-muted">
              {{ folderSupported ? t('openProject.folderHint', { exts: accept }) : t('openProject.folderUnsupported') }}
            </p>
            <AppButton class="mt-5" :disabled="!folderSupported" @click="emit('folder')">
              {{ t('openProject.chooseFolder') }}
            </AppButton>
          </section>

          <section v-else class="mx-auto flex h-full max-w-2xl flex-col items-center justify-center text-center">
            <div class="flex h-24 w-24 items-center justify-center rounded-2xl border-2 border-dashed border-border-strong bg-surface-2 text-primary">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" class="h-12 w-12" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </div>
            <h3 class="mt-4 text-base font-semibold text-fg">{{ t('openProject.blankTitle') }}</h3>
            <p class="mt-2 max-w-lg text-sm leading-relaxed text-muted">{{ t('openProject.blankHint') }}</p>
            <AppButton class="mt-5" @click="emit('blank')">{{ t('openProject.createBlank') }}</AppButton>
          </section>
        </main>
      </div>

      <footer v-if="section === 'examples' || section === 'files'" class="flex shrink-0 justify-end gap-2 border-t border-border px-5 py-3">
        <AppButton variant="outline" @click="emit('close')">{{ t('fpga.cancel') }}</AppButton>
        <AppButton
          v-if="section === 'examples'"
          :disabled="busy || !selectedExample"
          @click="selectedExample && openExample(selectedExample)"
        >
          {{ t('openProject.openExample') }}
        </AppButton>
        <AppButton
          v-else
          :disabled="busy || selectedFiles.length === 0"
          @click="emit('files', selectedFiles)"
        >
          {{ t('openProject.addFiles', { n: selectedFiles.length }) }}
        </AppButton>
      </footer>
    </div>
  </div>
</template>
