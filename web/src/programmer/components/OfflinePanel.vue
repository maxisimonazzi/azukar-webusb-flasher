<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

import AppButton from '@programmer/components/ui/AppButton.vue'
import ConfirmModal from '@programmer/components/ConfirmModal.vue'
import { resetCompilerWorker } from '@programmer/fpga/compile'
import {
  clearOfflineCache,
  downloadOffline,
  formatBytes,
  offlineBytesRef,
  offlineDownloadingRef,
  offlineErrorRef,
  offlineGroupsRef,
  offlineProgressRef,
  offlineReadyRef,
  offlineStatusRef,
  offlineTotalBytesRef,
  refreshOfflineStatus,
} from '@programmer/lib/offline'

const { t } = useI18n()
const open = ref(false)
const bumping = ref(false)
const showClearConfirm = ref(false)
const cleared = ref(false)

const progressPct = computed(() => {
  const progress = offlineProgressRef.value
  if (progress.totalBytes > 0) {
    return Math.min(100, Math.round((progress.doneBytes / progress.totalBytes) * 100))
  }
  if (progress.total > 0) {
    return Math.min(100, Math.round((progress.done / progress.total) * 100))
  }
  return 0
})

async function showDetails() {
  open.value = true
  cleared.value = false
  await refreshOfflineStatus()
}

async function downloadAll() {
  try {
    cleared.value = false
    await downloadOffline(offlineReadyRef.value)
  } catch {
    // The actionable detail is rendered in the modal.
  }
}

async function clearAll() {
  // A long-lived compiler worker keeps imported WASM modules in memory. Kill it
  // together with Cache Storage so "clear" has one unambiguous meaning.
  resetCompilerWorker()
  await clearOfflineCache()
  showClearConfirm.value = false
  cleared.value = true
}

function onBackdrop() {
  bumping.value = false
  requestAnimationFrame(() => {
    bumping.value = true
  })
}

function onNudgeEnd() {
  bumping.value = false
}
</script>

<template>
  <div>
    <button
      type="button"
      class="flex w-full cursor-pointer items-center justify-between gap-1.5 rounded-md border border-border bg-surface-2 px-2 py-1.5 text-left text-[11px] font-semibold text-fg transition-colors hover:border-primary/50 hover:bg-surface-3"
      :aria-label="t('offline.openPanel')"
      @click="showDetails"
    >
      <span class="whitespace-nowrap leading-none">{{ t('offline.question') }}</span>
      <span
        class="inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-semibold leading-none transition-colors"
        :class="
          offlineReadyRef
            ? 'bg-[#169b49] text-white'
            : 'border border-border bg-surface-3 text-muted'
        "
      >
        {{ offlineReadyRef ? t('offline.readyShort') : t('offline.missingShort') }}
      </span>
    </button>

    <div
      v-if="open"
      class="fixed inset-0 z-[60] flex items-center justify-center bg-black/45 p-4"
      @click.self="onBackdrop"
    >
      <section
        class="flex max-h-[85dvh] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-border bg-surface shadow-xl"
        :class="bumping ? 'modal-nudge' : ''"
        role="dialog"
        aria-modal="true"
        :aria-label="t('offline.title')"
        @animationend="onNudgeEnd"
      >
        <header class="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <h2 class="font-semibold text-fg">{{ t('offline.title') }}</h2>
            <p class="mt-1 text-xs leading-relaxed text-muted">{{ t('offline.description') }}</p>
          </div>
          <button
            type="button"
            class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-fg"
            :aria-label="t('fpga.cancel')"
            @click="open = false"
          >×</button>
        </header>

        <div class="min-h-0 overflow-y-auto px-5 py-4">
          <div class="overflow-hidden rounded-lg border border-border">
            <div
              v-for="group in offlineGroupsRef"
              :key="group.id"
              class="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b border-border px-3 py-2.5 text-sm last:border-b-0"
            >
              <span
                class="h-2 w-2 rounded-full"
                :class="group.complete ? 'bg-success' : 'bg-subtle/60'"
                aria-hidden="true"
              />
              <span class="font-medium text-fg">{{ t(`offline.group_${group.id}`) }}</span>
              <span class="text-xs tabular-nums text-muted">
                {{ group.cachedCount }}/{{ group.count }} · {{ formatBytes(group.bytes) }}
              </span>
            </div>
            <p v-if="offlineGroupsRef.length === 0" class="px-3 py-5 text-center text-sm text-muted">
              {{ t(`offline.state_${offlineStatusRef}`) }}
            </p>
          </div>

          <div class="mt-3 flex items-center justify-between gap-3 text-sm">
            <span class="font-semibold text-fg">{{ t('offline.total') }}</span>
            <span class="tabular-nums text-muted">
              {{ formatBytes(offlineBytesRef) }} / {{ formatBytes(offlineTotalBytesRef) }}
            </span>
          </div>

          <div v-if="offlineDownloadingRef" class="mt-4">
            <div class="mb-1 flex justify-between text-xs text-muted">
              <span>{{ t('offline.downloading') }}</span>
              <span>{{ progressPct }}%</span>
            </div>
            <div class="h-2 overflow-hidden rounded-full bg-surface-3">
              <div
                class="h-full bg-primary transition-[width] duration-150"
                :style="{ width: `${progressPct}%` }"
              />
            </div>
          </div>

          <p v-if="offlineErrorRef" class="mt-3 rounded-lg bg-error/10 px-3 py-2 text-xs text-error">
            {{ offlineErrorRef }}
          </p>
          <p v-if="cleared" class="mt-3 rounded-lg bg-success/10 px-3 py-2 text-xs text-success">
            {{ t('offline.cleared') }}
          </p>
        </div>

        <footer class="grid grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-2 border-t border-border px-5 py-3 max-sm:grid-cols-1">
          <AppButton
            variant="danger"
            class="whitespace-nowrap"
            :disabled="offlineDownloadingRef"
            @click="showClearConfirm = true"
          >
            {{ t('offline.clear') }}
          </AppButton>
          <AppButton class="whitespace-nowrap" variant="outline" @click="open = false">{{ t('fpga.cancel') }}</AppButton>
          <AppButton
            class="min-w-0 whitespace-nowrap"
            :disabled="offlineDownloadingRef || offlineStatusRef === 'unsupported'"
            @click="downloadAll"
          >
            {{ offlineReadyRef ? t('offline.redownload') : t('offline.download') }}
          </AppButton>
        </footer>
      </section>

      <ConfirmModal
        :open="showClearConfirm"
        :title="t('offline.clearTitle')"
        :body="t('offline.clearBody')"
        :confirm-label="t('offline.clearConfirm')"
        @confirm="clearAll"
        @close="showClearConfirm = false"
      />
    </div>
  </div>
</template>
