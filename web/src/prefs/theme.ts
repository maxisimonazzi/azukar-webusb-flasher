/**
 * Tema del shell standalone. En Azukar Toolbox este archivo es el tema global
 * del sitio; `programmer/prefs/theme.ts` lo reexporta tal cual, así que tiene
 * que exponer los mismos nombres. Acá se guarda como `lattice.theme`, la clave
 * de siempre del grabador.
 */
import { ref } from 'vue'

import { readLocal, writeLocal } from '@programmer/lib/storage'
import type { AppTheme } from '@programmer/prefs/types'
import { THEME_KEY } from '@programmer/prefs/types'

/** Tema reactivo para lo que tiene que volver a montarse (CodeMirror). */
export const themeRef = ref<AppTheme>('dark')

export function readStoredTheme(): AppTheme | null {
  const value = readLocal(THEME_KEY)
  return value === 'light' || value === 'dark' ? value : null
}

/** Primera visita: oscuro. Lo guardado gana. */
export function resolveTheme(): AppTheme {
  return readStoredTheme() ?? 'dark'
}

export function applyTheme(theme: AppTheme): void {
  document.documentElement.classList.toggle('dark', theme === 'dark')
  themeRef.value = theme
}

export function writeTheme(theme: AppTheme): void {
  writeLocal(THEME_KEY, theme)
}

export async function setThemePreference(theme: AppTheme): Promise<void> {
  writeTheme(theme)
  applyTheme(theme)
}

/**
 * Una sola captura del root con View Transitions en vez de transiciones por
 * nodo, igual que en Azukar Toolbox. Sin la API, un fundido corto.
 */
export async function setThemePreferenceWithTransition(theme: AppTheme): Promise<void> {
  const update = () => {
    writeTheme(theme)
    applyTheme(theme)
  }
  const doc = document as Document & {
    startViewTransition?: (callback: () => void) => { finished: Promise<void> }
  }
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  if (typeof doc.startViewTransition === 'function' && !reduceMotion) {
    await doc.startViewTransition(update).finished
    return
  }
  update()
  if (!reduceMotion) {
    await document.documentElement.animate([{ opacity: 0.86 }, { opacity: 1 }], {
      duration: 160,
      easing: 'ease-out',
    }).finished
  }
}

export function initTheme(): AppTheme {
  const theme = resolveTheme()
  applyTheme(theme)
  return theme
}
