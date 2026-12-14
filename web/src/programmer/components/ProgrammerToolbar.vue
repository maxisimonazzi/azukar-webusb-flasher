<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import AppButton from '@programmer/components/ui/AppButton.vue'
import SwapLabel from '@programmer/components/ui/SwapLabel.vue'

const props = defineProps<{
  boardConnected: boolean
  usbBusy: boolean
  busyCompile: boolean
  checking: boolean
  usbAction: string | null
  hasBitstream: boolean
  showReconnect: boolean
}>()

const emit = defineEmits<{
  'check-syntax': []
  compile: []
  'download-bin': []
  'upload-board': []
  'upload-sram': []
  'cancel-compile': []
  'open-advanced': []
  'reset-board': []
  'disconnect-board': []
  'connect-board': []
  'reconnect-board': []
  'open-help': []
}>()

const { t } = useI18n()

const isUploading = computed(
  () => props.busyCompile || props.usbAction === 'program',
)
const isSramLoading = computed(() => props.usbAction === 'sram')
</script>

<template>
  <div
    class="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border bg-surface px-4 py-2 max-md:px-3 xl:grid xl:grid-cols-[1fr_auto_1fr] xl:items-center"
  >
    <!-- Estado de conexión WebUSB -->
    <div class="flex flex-wrap items-center gap-1.5 xl:justify-self-start">
      <span
        class="inline-flex min-h-7 items-center rounded-full px-3 py-1 text-xs font-semibold leading-none transition-colors"
        :class="
          boardConnected
            ? 'bg-[#169b49] text-white'
            : 'border border-border bg-surface-3 text-muted'
        "
        :title="boardConnected ? t('fpga.programmerOn') : t('fpga.programmerOff')"
      >
        {{ boardConnected ? t('fpga.boardConnected') : t('fpga.boardDisconnected') }}
      </span>

      <template v-if="boardConnected">
        <AppButton
          size="sm"
          variant="outline"
          :disabled="usbBusy"
          :title="t('fpga.resetHint')"
          @click="emit('reset-board')"
        >
          {{ t('fpga.reset') }}
        </AppButton>
        <AppButton
          size="sm"
          variant="danger"
          :disabled="usbBusy"
          :title="t('fpga.disconnectProgrammerHint')"
          @click="emit('disconnect-board')"
        >
          <SwapLabel
            :options="[t('fpga.disconnectProgrammer'), t('fpga.closingProgrammer')]"
            :index="usbAction === 'disconnect' ? 1 : 0"
          />
        </AppButton>
      </template>
      <AppButton
        v-else
        size="sm"
        variant="outline"
        :disabled="usbBusy"
        :title="t('fpga.connectProgrammerHint')"
        @click="emit('connect-board')"
      >
        <SwapLabel
          :options="[t('fpga.connectProgrammer'), t('fpga.connectingProgrammer')]"
          :index="usbAction === 'connect' ? 1 : 0"
        />
      </AppButton>

      <AppButton
        v-if="showReconnect"
        size="sm"
        variant="outline"
        :disabled="usbBusy"
        :title="t('fpga.reconnectHint')"
        @click="emit('reconnect-board')"
      >
        <SwapLabel
          :options="[t('fpga.reconnect'), t('fpga.reconnecting')]"
          :index="usbAction === 'reconnect' ? 1 : 0"
        />
      </AppButton>
    </div>

    <!-- Flujo principal: verificar, compilar, descargar, cargar -->
    <div class="flex flex-wrap items-center gap-1.5 xl:justify-self-center">
      <AppButton
        size="sm"
        variant="secondary"
        :disabled="checking || busyCompile || usbBusy"
        :title="t('ide.checkHint')"
        @click="emit('check-syntax')"
      >
        <svg
          class="h-3.5 w-3.5 shrink-0"
          :class="checking ? 'animate-spin text-primary' : 'text-primary'"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path v-if="!checking" d="M20 6L9 17l-5-5" />
          <path v-else d="M21 12a9 9 0 1 1-6.219-8.56" />
        </svg>
        <span>{{ checking ? t('ide.checking') : t('fpga.checkSyntax') }}</span>
      </AppButton>

      <AppButton
        v-if="!busyCompile"
        size="sm"
        variant="secondary"
        :disabled="checking || usbBusy"
        :title="t('fpga.compileHint')"
        @click="emit('compile')"
      >
        <svg
          class="h-3.5 w-3.5 shrink-0 text-accent"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <polygon points="12 2 2 7 12 12 22 7 12 2" />
          <polyline points="2 17 12 22 22 17" />
          <polyline points="2 12 12 17 22 12" />
        </svg>
        <span>{{ t('fpga.compile') }}</span>
      </AppButton>

      <AppButton
        v-if="hasBitstream && !busyCompile"
        size="sm"
        variant="outline"
        :title="t('fpga.downloadBinHint')"
        @click="emit('download-bin')"
      >
        <svg
          class="h-3.5 w-3.5 shrink-0 text-primary"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="7 10 12 15 17 10" />
          <line x1="12" y1="15" x2="12" y2="3" />
        </svg>
        <span>{{ t('fpga.downloadBin') }}</span>
      </AppButton>

      <AppButton
        v-if="!busyCompile"
        size="sm"
        variant="primary"
        :disabled="usbBusy || checking"
        :title="t('fpga.uploadToBoardHint')"
        @click="emit('upload-board')"
      >
        <svg
          v-if="!isUploading"
          class="h-3.5 w-3.5 shrink-0"
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M12 2L4.5 9h4.5v8h6V9h4.5L12 2zM4 19h16v2H4v-2z" />
        </svg>
        <svg
          v-else
          class="h-3.5 w-3.5 shrink-0 animate-spin"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.4"
          aria-hidden="true"
        >
          <path d="M12 2v4m0 12v4M4.93 4.93l2.83 2.83m8.48 8.48l2.83 2.83M2 12h4m12 0h4M4.93 19.07l2.83-2.83m8.48-8.48l2.83-2.83" />
        </svg>
        <span>{{ isUploading ? t('fpga.uploadingToBoard') : t('fpga.uploadToBoard') }}</span>
      </AppButton>

      <AppButton
        v-if="!busyCompile"
        size="sm"
        variant="secondary"
        :disabled="usbBusy || checking"
        :title="t('fpga.uploadToSramHint')"
        @click="emit('upload-sram')"
      >
        <svg
          v-if="!isSramLoading"
          class="h-3.5 w-3.5 shrink-0 text-primary"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
        </svg>
        <svg
          v-else
          class="h-3.5 w-3.5 shrink-0 animate-spin text-primary"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.4"
          aria-hidden="true"
        >
          <path d="M12 2v4m0 12v4M4.93 4.93l2.83 2.83m8.48 8.48l2.83 2.83M2 12h4m12 0h4M4.93 19.07l2.83-2.83m8.48-8.48l2.83-2.83" />
        </svg>
        <span>{{ isSramLoading ? t('fpga.uploadingToBoard') : t('fpga.uploadToSram') }}</span>
      </AppButton>

      <AppButton
        v-else
        size="sm"
        variant="danger"
        :title="t('ide.cancelHint')"
        @click="emit('cancel-compile')"
      >
        <span>{{ t('fpga.compilingCancel') }}</span>
      </AppButton>

    </div>

    <!-- Avanzado y ayuda -->
    <div class="flex items-center gap-1.5 xl:justify-self-end">
      <AppButton
        size="sm"
        variant="outline"
        :title="t('fpga.advancedToolsTitle')"
        @click="emit('open-advanced')"
      >
        <svg
          class="h-3.5 w-3.5 shrink-0"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
        <span>{{ t('fpga.advancedTools') }}</span>
      </AppButton>

      <AppButton size="sm" variant="ghost" @click="emit('open-help')">
        {{ t('app.help') }}
      </AppButton>
    </div>
  </div>
</template>
