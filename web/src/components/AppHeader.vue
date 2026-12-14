<script setup lang="ts">
/**
 * Header del grabador standalone. Copia el del Toolbox (AppHeader.vue) sin la
 * navegación del sitio ni la sesión: marca, idioma y tema. La marca no es un
 * link a propósito: recargar la página perdería el proyecto abierto.
 */
import { useI18n } from 'vue-i18n'

import { setLocalePreference } from '@programmer/prefs/locale'
import type { AppLocale, AppTheme } from '@programmer/prefs/types'

import { setThemePreferenceWithTransition, themeRef } from '@/prefs/theme'

const { t, locale } = useI18n()
const logoUrl = `${import.meta.env.BASE_URL}favicon.svg`

function applyLocale(next: AppLocale) {
  setLocalePreference(next)
  locale.value = next
  document.documentElement.lang = next
}

async function onLocale(next: AppLocale) {
  if (locale.value === next) return
  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => { finished: Promise<void> }
  }
  if (
    typeof doc.startViewTransition === 'function' &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    await doc.startViewTransition(() => applyLocale(next)).finished
    return
  }
  applyLocale(next)
}

function localeBtnClass(code: AppLocale): string {
  const active = locale.value === code
  return [
    'cursor-pointer rounded-md px-2 py-1 text-xs font-semibold tracking-wide transition-colors',
    active ? 'bg-primary/15 text-primary' : 'text-muted hover:bg-surface-2 hover:text-fg',
  ].join(' ')
}

async function toggleTheme() {
  const next: AppTheme = themeRef.value === 'dark' ? 'light' : 'dark'
  await setThemePreferenceWithTransition(next)
}
</script>

<template>
  <header class="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur-sm">
    <a href="#main-content" class="skip-link">
      {{ t('shell.skipToContent') }}
    </a>
    <div
      class="mx-auto flex w-full max-w-[1900px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8"
    >
      <h1 class="inline-flex min-w-0 items-center gap-2.5 text-lg font-semibold tracking-tight text-fg max-md:text-base">
        <img :src="logoUrl" alt="" width="28" height="28" class="h-7 w-7 shrink-0">
        <span class="truncate">{{ t('app.title') }}</span>
      </h1>

      <div class="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
        <div
          class="inline-flex items-center gap-0.5 rounded-lg border border-border bg-surface-2/60 p-0.5"
          role="group"
          :aria-label="t('app.localeGroup')"
        >
          <button
            type="button"
            :class="localeBtnClass('es')"
            :aria-pressed="locale === 'es'"
            @click="onLocale('es')"
          >
            {{ t('app.localeEs') }}
          </button>
          <button
            type="button"
            :class="localeBtnClass('en')"
            :aria-pressed="locale === 'en'"
            @click="onLocale('en')"
          >
            {{ t('app.localeEn') }}
          </button>
        </div>

        <button
          type="button"
          class="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-primary transition-colors hover:bg-surface-2"
          :aria-label="themeRef === 'dark' ? t('app.themeLight') : t('app.themeDark')"
          :title="themeRef === 'dark' ? t('app.themeLight') : t('app.themeDark')"
          @click="toggleTheme"
        >
          <svg
            v-if="themeRef !== 'dark'"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="currentColor"
            class="h-5 w-5"
            aria-hidden="true"
          >
            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
          </svg>
          <svg
            v-else
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="currentColor"
            class="h-5 w-5"
            aria-hidden="true"
          >
            <path
              d="M12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12zm0-16a1 1 0 0 1 1 1v1a1 1 0 1 1-2 0V3a1 1 0 0 1 1-1zm0 18a1 1 0 0 1 1 1v1a1 1 0 1 1-2 0v-1a1 1 0 0 1 1-1zm10-8a1 1 0 0 1-1 1h-1a1 1 0 1 1 0-2h1a1 1 0 0 1 1 1zM4 12a1 1 0 0 1-1 1H2a1 1 0 1 1 0-2h1a1 1 0 0 1 1 1zm14.95 6.364a1 1 0 0 1 0 1.414l-.707.707a1 1 0 1 1-1.414-1.414l.707-.707a1 1 0 0 1 1.414 0zM6.464 5.05a1 1 0 0 1 0 1.414l-.707.707A1 1 0 0 1 4.343 5.757l.707-.707a1 1 0 0 1 1.414 0zm12.728 0a1 1 0 0 1-1.414 0l-.707-.707a1 1 0 1 1 1.414-1.414l.707.707a1 1 0 0 1 0 1.414zM6.464 18.95a1 1 0 0 1-1.414 0l-.707-.707a1 1 0 1 1 1.414-1.414l.707.707a1 1 0 0 1 0 1.414z"
            />
          </svg>
        </button>
      </div>
    </div>
  </header>
</template>
