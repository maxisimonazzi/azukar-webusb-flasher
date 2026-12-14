<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'

defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()
const bumping = ref(false)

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
  <div
    v-if="open"
    class="fixed inset-0 z-[60] flex items-center justify-center bg-black/45 p-4"
    @click.self="onBackdrop"
  >
    <section
      class="w-full max-w-lg overflow-hidden rounded-xl border border-border bg-surface shadow-xl"
      :class="bumping ? 'modal-nudge' : ''"
      role="dialog"
      aria-modal="true"
      :aria-label="t('about.title')"
      @animationend="onNudgeEnd"
    >
      <header class="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
        <h2 class="font-semibold text-fg">{{ t('about.title') }}</h2>
        <button
          type="button"
          class="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-fg"
          :aria-label="t('fpga.cancel')"
          @click="emit('close')"
        >×</button>
      </header>
      <div class="space-y-3 px-5 py-4 text-sm leading-relaxed text-muted">
        <p>{{ t('about.body') }}</p>
        <p>{{ t('about.offline') }}</p>
        <ul class="space-y-2">
          <li>
            <a href="https://github.com/maxisimonazzi/Azukar-FPGA" target="_blank" rel="noopener noreferrer">
              Azukar FPGA
            </a>
          </li>
          <li>
            <a href="https://github.com/maxisimonazzi/azukar-webusb-flasher" target="_blank" rel="noopener noreferrer">
              Azukar WebUSB Flasher
            </a>
          </li>
        </ul>
      </div>
    </section>
  </div>
</template>
