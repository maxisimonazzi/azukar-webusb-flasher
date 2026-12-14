<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'

import AppButton from '@programmer/components/ui/AppButton.vue'
import type { ArtifactName } from '@programmer/fpga/compileProtocol'
import { autoVerifyRef } from '@programmer/prefs/ide'

const props = defineProps<{
  open: boolean
  hidden?: boolean
  usbBusy: boolean
  hasBitstream: boolean
  fsSupported: boolean
  folderName: string
  hasFolder: boolean
  artifacts: readonly ArtifactName[]
}>()

const emit = defineEmits<{
  close: []
  'read-flash': [dest: 'bin' | 'hex' | 'console']
  'erase-flash': []
  'verify-flash': []
  'flash-upload': []
  'read-eeprom': [dest: 'bin' | 'hex' | 'console']
  'sram-compiled': []
  'sram-upload': []
  'open-pll': []
  'open-bram': []
  'open-hex-view': []
  'download-artifact': [name: ArtifactName]
  'share-project': []
  'open-folder': []
  'save-folder': []
  'close-folder': []
  'open-about': []
}>()

const { t } = useI18n()
type AdvTab = 'flash' | 'sram' | 'eeprom' | 'tools' | 'files'
const activeTab = ref<AdvTab>('flash')
const bumping = ref(false)

function onBackdrop() {
  bumping.value = false
  requestAnimationFrame(() => {
    bumping.value = true
  })
}

function onKeydown(ev: KeyboardEvent) {
  if (!props.open || props.hidden || ev.key !== 'Escape') return
  ev.preventDefault()
  emit('close')
}

onMounted(() => document.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => document.removeEventListener('keydown', onKeydown))

const tabs: { id: AdvTab; key: string }[] = [
  { id: 'flash', key: 'advanced.tabFlash' },
  { id: 'sram', key: 'advanced.tabSram' },
  { id: 'eeprom', key: 'advanced.tabEeprom' },
  { id: 'tools', key: 'advanced.tabEda' },
  { id: 'files', key: 'advanced.tabFiles' },
]
</script>

<template>
  <div
    v-if="open"
    v-show="!hidden"
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
    @click.self="onBackdrop"
  >
    <div
      class="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-border bg-surface shadow-2xl"
      :class="bumping ? 'modal-nudge' : ''"
      role="dialog"
      aria-modal="true"
      :aria-label="t('fpga.advancedToolsTitle')"
      @animationend="bumping = false"
    >
      <div class="flex items-center justify-between border-b border-border px-5 py-3.5">
        <div class="flex items-center gap-2">
          <svg
            class="h-4 w-4 text-primary"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
          <h2 class="text-base font-semibold text-fg">{{ t('fpga.advancedToolsTitle') }}</h2>
        </div>
        <button
          type="button"
          class="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-muted hover:bg-surface-2 hover:text-fg"
          :aria-label="t('app.helpClose')"
          @click="emit('close')"
        >
          ×
        </button>
      </div>

      <div class="flex flex-wrap border-b border-border bg-surface-2 px-3 text-xs font-semibold" role="tablist">
        <button
          v-for="tab in tabs"
          :key="tab.id"
          type="button"
          role="tab"
          :aria-selected="activeTab === tab.id"
          class="cursor-pointer border-b-2 px-3 py-2.5 transition-colors"
          :class="
            activeTab === tab.id
              ? 'border-primary text-primary'
              : 'border-transparent text-muted hover:text-fg'
          "
          @click="activeTab = tab.id"
        >
          {{ t(tab.key) }}
        </button>
      </div>

      <div class="min-h-60 overflow-y-auto p-5 text-sm">
        <!-- Flash SPI -->
        <div v-if="activeTab === 'flash'" class="space-y-4">
          <p class="text-xs leading-relaxed text-muted">
            {{ t('advanced.flashIntro') }}
          </p>
          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div class="rounded-md border border-border bg-surface-2/40 p-3.5 sm:col-span-2">
              <h3 class="mb-1.5 text-xs font-semibold text-fg">
                {{ t('advanced.flashWriteTitle') }}
              </h3>
              <p class="mb-3 text-xs leading-relaxed text-muted">
                {{ t('advanced.flashWriteBody') }}
              </p>
              <AppButton size="sm" variant="outline" :disabled="usbBusy" @click="emit('flash-upload')">
                {{ t('advanced.flashUpload') }}
              </AppButton>
            </div>

            <div class="rounded-md border border-border bg-surface-2/40 p-3.5">
              <h3 class="mb-1.5 text-xs font-semibold text-fg">
                {{ t('advanced.flashReadTitle') }}
              </h3>
              <p class="mb-3 text-xs leading-relaxed text-muted">
                {{ t('advanced.flashReadBody') }}
              </p>
              <div class="flex flex-wrap gap-2">
                <AppButton size="sm" variant="outline" :disabled="usbBusy" @click="emit('read-flash', 'bin')">
                  {{ t('fpga.readDownloadBin') }}
                </AppButton>
                <AppButton size="sm" variant="outline" :disabled="usbBusy" @click="emit('read-flash', 'hex')">
                  {{ t('fpga.readDownloadHex') }}
                </AppButton>
                <AppButton size="sm" variant="outline" :disabled="usbBusy" @click="emit('read-flash', 'console')">
                  {{ t('fpga.readShowConsole') }}
                </AppButton>
              </div>
            </div>

            <div class="rounded-md border border-border bg-surface-2/40 p-3.5">
              <h3 class="mb-1.5 text-xs font-semibold text-fg">
                {{ t('advanced.flashMaintTitle') }}
              </h3>
              <p class="mb-3 text-xs leading-relaxed text-muted">
                {{ t('advanced.flashMaintBody') }}
              </p>
              <label class="mb-3 flex cursor-pointer items-center gap-2 text-xs text-fg">
                <input v-model="autoVerifyRef" type="checkbox" class="accent-primary">
                <span>{{ t('ide.autoVerify') }}</span>
              </label>
              <div class="flex flex-wrap gap-2">
                <AppButton
                  size="sm"
                  variant="outline"
                  :disabled="usbBusy || !hasBitstream"
                  @click="emit('verify-flash')"
                >
                  {{ t('ide.verify') }}
                </AppButton>
                <AppButton
                  size="sm"
                  variant="danger"
                  :disabled="usbBusy"
                  @click="emit('erase-flash')"
                >
                  {{ t('fpga.eraseFlash') }}
                </AppButton>
              </div>
            </div>
          </div>
        </div>

        <!-- SRAM -->
        <div v-else-if="activeTab === 'sram'" class="space-y-4">
          <p class="text-xs leading-relaxed text-muted">
            {{ t('advanced.sramIntro') }}
          </p>
          <div class="flex flex-wrap gap-2">
            <AppButton
              size="sm"
              variant="secondary"
              :disabled="usbBusy || !hasBitstream"
              @click="emit('sram-compiled')"
            >
              {{ t('fpga.sramCompiled') }}
            </AppButton>
            <AppButton
              size="sm"
              variant="outline"
              :disabled="usbBusy"
              @click="emit('sram-upload')"
            >
              {{ t('fpga.sramUpload') }}
            </AppButton>
          </div>
        </div>

        <!-- EEPROM FTDI -->
        <div v-else-if="activeTab === 'eeprom'" class="space-y-4">
          <p class="text-xs leading-relaxed text-muted">
            {{ t('advanced.eepromIntro') }}
          </p>
          <div class="flex flex-wrap gap-2">
            <AppButton size="sm" variant="outline" :disabled="usbBusy" @click="emit('read-eeprom', 'bin')">
              {{ t('fpga.readDownloadBin') }}
            </AppButton>
            <AppButton size="sm" variant="outline" :disabled="usbBusy" @click="emit('read-eeprom', 'hex')">
              {{ t('fpga.readDownloadHex') }}
            </AppButton>
            <AppButton size="sm" variant="outline" :disabled="usbBusy" @click="emit('read-eeprom', 'console')">
              {{ t('fpga.readShowConsole') }}
            </AppButton>
          </div>
        </div>

        <!-- Utilidades EDA -->
        <div v-else-if="activeTab === 'tools'" class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div class="rounded-md border border-border bg-surface-2/40 p-3.5">
            <h3 class="mb-2.5 text-xs font-semibold text-fg">
              {{ t('advanced.edaGeneratorsTitle') }}
            </h3>
            <div class="space-y-2">
              <button
                type="button"
                class="w-full cursor-pointer rounded-md border border-border bg-surface px-3 py-2 text-left transition-[background-color,border-color,transform] duration-150 ease-out hover:border-primary/60 hover:bg-surface-2 active:scale-[0.99]"
                @click="emit('open-pll')"
              >
                <span class="block text-xs font-semibold text-fg">{{ t('tools.pll') }}</span>
                <span class="mt-0.5 block text-[0.6875rem] text-muted">
                  {{ t('advanced.pllDesc') }}
                </span>
              </button>
              <button
                type="button"
                class="w-full cursor-pointer rounded-md border border-border bg-surface px-3 py-2 text-left transition-[background-color,border-color,transform] duration-150 ease-out hover:border-primary/60 hover:bg-surface-2 active:scale-[0.99]"
                @click="emit('open-bram')"
              >
                <span class="block text-xs font-semibold text-fg">{{ t('tools.icebram') }}</span>
                <span class="mt-0.5 block text-[0.6875rem] text-muted">
                  {{ t('advanced.icebramDesc') }}
                </span>
              </button>
              <button
                type="button"
                class="w-full cursor-pointer rounded-md border border-border bg-surface px-3 py-2 text-left transition-[background-color,border-color,transform] duration-150 ease-out hover:border-primary/60 hover:bg-surface-2 active:scale-[0.99]"
                @click="emit('open-hex-view')"
              >
                <span class="block text-xs font-semibold text-fg">{{ t('tools.hexView') }}</span>
                <span class="mt-0.5 block text-[0.6875rem] text-muted">
                  {{ t('advanced.hexViewDesc') }}
                </span>
              </button>
            </div>
          </div>

          <div class="rounded-md border border-border bg-surface-2/40 p-3.5">
            <h3 class="mb-1.5 text-xs font-semibold text-fg">
              {{ t('advanced.artifactsTitle') }}
            </h3>
            <p class="mb-3 text-xs leading-relaxed text-muted">
              {{ t('advanced.artifactsBody') }}
            </p>
            <div class="space-y-1.5">
              <button
                v-for="art in artifacts"
                :key="art"
                type="button"
                class="flex w-full cursor-pointer items-baseline justify-between gap-2 rounded-md border border-border bg-surface px-2.5 py-1.5 text-left text-xs transition-colors hover:border-primary/60 hover:bg-surface-2 disabled:pointer-events-none disabled:opacity-45"
                :disabled="!hasBitstream"
                @click="emit('download-artifact', art)"
              >
                <span class="font-mono font-semibold text-fg">{{ art }}</span>
                <span class="truncate text-[0.6875rem] text-muted">
                  {{ t('tools.artifactHint_' + art.replace('.', '_')) }}
                </span>
              </button>
            </div>
          </div>
        </div>

        <!-- Archivos y proyecto -->
        <div v-else class="space-y-4">
          <div class="space-y-2.5">
            <h3 class="text-xs font-semibold text-fg">
              {{ t('advanced.filesSyncTitle') }}
            </h3>
            <p class="text-xs leading-relaxed text-muted">
              {{ t('advanced.filesSyncBody') }}
            </p>
            <div class="flex flex-wrap gap-2">
              <AppButton size="sm" variant="secondary" @click="emit('share-project')">
                {{ t('tools.share') }}
              </AppButton>
              <AppButton
                v-if="fsSupported"
                size="sm"
                variant="outline"
                @click="emit('open-folder')"
              >
                {{ t('tools.openFolder') }}
              </AppButton>
              <AppButton
                v-if="fsSupported && hasFolder"
                size="sm"
                variant="outline"
                @click="emit('save-folder')"
              >
                {{ folderName ? t('tools.saveFolderNamed', { name: folderName }) : t('tools.saveFolder') }}
              </AppButton>
              <AppButton
                v-if="fsSupported && hasFolder"
                size="sm"
                variant="danger"
                @click="emit('close-folder')"
              >
                {{ t('tools.closeFolder', { name: folderName }) }}
              </AppButton>
            </div>
          </div>

          <div class="border-t border-border pt-4">
            <AppButton size="sm" variant="outline" @click="emit('open-about')">
              {{ t('about.title') }}
            </AppButton>
          </div>
        </div>
      </div>

      <div class="flex justify-end border-t border-border bg-surface-2/40 px-5 py-3">
        <AppButton size="sm" variant="secondary" @click="emit('close')">
          {{ t('app.helpClose') }}
        </AppButton>
      </div>
    </div>
  </div>
</template>
