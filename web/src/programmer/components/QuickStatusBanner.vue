<script setup lang="ts">
import { computed, onBeforeUnmount, watch } from 'vue'
import { useI18n } from 'vue-i18n'

/**
 * Avisos flotantes: no ocupan lugar en la pantalla, así que no mueven el editor.
 * El progreso queda mientras dura la operación; el éxito se va solo a los 4 s y
 * el error a los 8 s (o antes, con la X). Con el mouse encima no se van.
 */

const SUCCESS_MS = 4000
const ERROR_MS = 8000

const props = defineProps<{
  busyCompile: boolean
  usbAction: string | null
  checking: boolean
  progressLabel: string
  progressPct: number
  lastSuccessMessage: string | null
  lastErrorMessage: string | null
}>()

const emit = defineEmits<{
  'dismiss-success': []
  'dismiss-error': []
  'view-problems': []
}>()

const { t } = useI18n()

const isActive = computed(
  () => props.busyCompile || props.usbAction != null || props.checking,
)

const activeLabel = computed(() => {
  if (props.checking) return t('ide.checking')
  if (props.busyCompile) return t('fpga.compiling')
  if (props.usbAction) return props.progressLabel || t('fpga.flashing')
  return ''
})

type Kind = 'success' | 'error'
const timers: Record<Kind, ReturnType<typeof setTimeout> | null> = { success: null, error: null }

function stopTimer(kind: Kind) {
  const id = timers[kind]
  if (id != null) clearTimeout(id)
  timers[kind] = null
}

function startTimer(kind: Kind) {
  stopTimer(kind)
  const ms = kind === 'success' ? SUCCESS_MS : ERROR_MS
  timers[kind] = setTimeout(() => {
    timers[kind] = null
    if (kind === 'success') emit('dismiss-success')
    else emit('dismiss-error')
  }, ms)
}

watch(
  () => props.lastSuccessMessage,
  (msg) => (msg ? startTimer('success') : stopTimer('success')),
  { immediate: true },
)
watch(
  () => props.lastErrorMessage,
  (msg) => (msg ? startTimer('error') : stopTimer('error')),
  { immediate: true },
)

onBeforeUnmount(() => {
  stopTimer('success')
  stopTimer('error')
})

function onViewProblems() {
  emit('view-problems')
  emit('dismiss-error')
}
</script>

<template>
  <div
    class="pointer-events-none fixed inset-x-0 bottom-4 z-[80] flex flex-col items-center gap-2 px-4"
  >
    <Transition name="aviso">
      <div
        v-if="isActive"
        role="status"
        aria-live="polite"
        class="aviso pointer-events-auto"
        style="--tono: var(--primary)"
      >
        <svg
          class="h-4 w-4 shrink-0 animate-spin text-primary"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.4"
          aria-hidden="true"
        >
          <path d="M12 2v4m0 12v4M4.93 4.93l2.83 2.83m8.48 8.48l2.83 2.83M2 12h4m12 0h4M4.93 19.07l2.83-2.83m8.48-8.48l2.83-2.83" />
        </svg>
        <div class="flex min-w-0 flex-1 flex-col gap-1">
          <div class="flex items-center justify-between gap-3">
            <span class="truncate font-medium text-fg">{{ activeLabel }}</span>
            <span v-if="progressPct > 0" class="shrink-0 font-mono text-muted">{{ progressPct }}%</span>
          </div>
          <div v-if="progressPct > 0" class="h-1 w-full overflow-hidden rounded-full bg-surface-3/70">
            <div
              class="h-full bg-primary transition-[width] duration-100 ease-out"
              :style="{ width: `${progressPct}%` }"
            />
          </div>
        </div>
      </div>
    </Transition>

    <Transition name="aviso">
      <div
        v-if="lastSuccessMessage"
        role="status"
        aria-live="polite"
        class="aviso pointer-events-auto"
        style="--tono: var(--success)"
        @mouseenter="stopTimer('success')"
        @mouseleave="startTimer('success')"
      >
        <svg class="h-4 w-4 shrink-0 text-success" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 2a10 10 0 1 0 10 10A10.011 10.011 0 0 0 12 2zm-1 15-4-4 1.41-1.41L11 14.17l6.59-6.59L19 9z" />
        </svg>
        <span class="min-w-0 flex-1 font-medium text-fg">{{ lastSuccessMessage }}</span>
        <button
          type="button"
          class="aviso-x"
          :aria-label="t('fpga.dismissError')"
          @click="emit('dismiss-success')"
        >
          ×
        </button>
      </div>
    </Transition>

    <Transition name="aviso">
      <div
        v-if="lastErrorMessage"
        role="alert"
        class="aviso pointer-events-auto"
        style="--tono: var(--error)"
        @mouseenter="stopTimer('error')"
        @mouseleave="startTimer('error')"
      >
        <svg class="h-4 w-4 shrink-0 text-error" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 2a10 10 0 1 0 10 10A10.011 10.011 0 0 0 12 2zm1 14h-2v-2h2zm0-4h-2V7h2z" />
        </svg>
        <span class="min-w-0 flex-1 break-words font-medium text-fg">{{ lastErrorMessage }}</span>
        <button
          type="button"
          class="shrink-0 cursor-pointer rounded px-1.5 py-0.5 text-[0.6875rem] font-semibold text-error underline-offset-2 hover:underline"
          @click="onViewProblems"
        >
          {{ t('ide.tab_problems') }}
        </button>
        <button
          type="button"
          class="aviso-x"
          :aria-label="t('fpga.dismissError')"
          @click="emit('dismiss-error')"
        >
          ×
        </button>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.aviso {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  width: min(28rem, 100%);
  padding: 0.5rem 0.625rem 0.5rem 0.75rem;
  border: 1px solid color-mix(in srgb, var(--tono) 45%, transparent);
  border-radius: 0.625rem;
  font-size: 0.75rem;
  line-height: 1.35;
  /* Base translúcida del fondo con desenfoque, y encima un tinte del color del aviso. */
  background:
    linear-gradient(
      color-mix(in srgb, var(--tono) 12%, transparent),
      color-mix(in srgb, var(--tono) 12%, transparent)
    ),
    color-mix(in srgb, var(--surface) 82%, transparent);
  box-shadow: 0 6px 20px -6px rgb(0 0 0 / 0.35);
  backdrop-filter: blur(8px);
}

.aviso-x {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  min-width: 1.5rem;
  min-height: 1.5rem;
  border-radius: 0.375rem;
  font-size: 1rem;
  line-height: 1;
  color: var(--muted);
  cursor: pointer;
}

.aviso-x:hover {
  color: var(--fg);
  background: color-mix(in srgb, var(--fg) 8%, transparent);
}

.aviso-enter-active,
.aviso-leave-active {
  transition:
    opacity 180ms ease,
    transform 180ms ease;
}

.aviso-enter-from,
.aviso-leave-to {
  opacity: 0;
  transform: translateY(0.5rem);
}

@media (prefers-reduced-motion: reduce) {
  .aviso-enter-active,
  .aviso-leave-active {
    transition: opacity 120ms linear;
  }

  .aviso-enter-from,
  .aviso-leave-to {
    transform: none;
  }
}
</style>
