<script setup lang="ts">
import { useI18n } from 'vue-i18n'

defineProps<{ fileCount: number; folderName?: string; folderSupported: boolean; busy?: boolean }>()
defineEmits<{ open: []; save: []; export: [] }>()
const { t } = useI18n()
</script>

<template>
  <div class="flex shrink-0 items-center gap-1">
    <button type="button" class="rounded p-1.5 text-muted hover:bg-surface hover:text-primary disabled:opacity-30"
      :disabled="busy" :title="t('openProject.title')" :aria-label="t('openProject.title')" @click="$emit('open')">
      <svg viewBox="0 0 24 24" fill="currentColor" class="h-5 w-5" aria-hidden="true"><path d="M10 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-8l-2-2Z"/></svg>
    </button>
    <button type="button" class="rounded p-1.5 text-muted hover:bg-surface hover:text-primary disabled:opacity-30"
      :disabled="busy || !fileCount || !folderSupported"
      :title="!folderSupported ? t('openProject.folderUnsupported') : folderName ? t('projectActions.saveFolder', { name: folderName }) : t('projectActions.saveAs')"
      :aria-label="t('projectActions.save')" @click="$emit('save')">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" class="h-5 w-5" aria-hidden="true"><path d="M4 3h13l4 4v14H3V3h1Z M7 3v6h10V3 M7 21v-8h10v8"/></svg>
    </button>
    <button type="button" class="rounded p-1.5 text-muted hover:bg-surface hover:text-primary disabled:opacity-30"
      :disabled="busy || !fileCount" :title="t('fpga.exportProject')" :aria-label="t('fpga.exportProject')" @click="$emit('export')">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" class="h-5 w-5" aria-hidden="true"><path d="M12 3v12m-4-4 4 4 4-4M4 16v5h16v-5"/></svg>
    </button>
  </div>
</template>
