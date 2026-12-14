import { ref } from 'vue'

import { readLocal, writeLocal } from '../lib/storage.ts'

import type { AppPalette } from './types.ts'
import { APP_PALETTES, PALETTE_KEY } from './types.ts'

export const PALETTE_DEFAULT: AppPalette = 'sandbox'

/** Signature swatch for the picker; independent of the live theme tokens. */
export const PALETTE_SWATCH: Record<AppPalette, string> = {
  sandbox: 'oklch(0.74 0.13 190)',
  amber: 'oklch(0.82 0.1 72)',
  sky: 'oklch(0.7 0.12 240)',
  red: 'oklch(0.6 0.22 25)',
  violet: 'oklch(0.68 0.14 305)',
  orange: 'oklch(0.72 0.2 52)',
  green: 'oklch(0.7 0.14 145)',
  yellow: 'oklch(0.82 0.14 95)',
}

export const paletteRef = ref<AppPalette>(PALETTE_DEFAULT)

export function isAppPalette(value: string | null | undefined): value is AppPalette {
  return value != null && (APP_PALETTES as readonly string[]).includes(value)
}

export function readStoredPalette(): AppPalette | null {
  const value = readLocal(PALETTE_KEY)
  return isAppPalette(value) ? value : null
}

export function resolvePalette(): AppPalette {
  return readStoredPalette() ?? PALETTE_DEFAULT
}

export function applyPalette(palette: AppPalette): void {
  paletteRef.value = palette
}

export function writePalette(palette: AppPalette): void {
  writeLocal(PALETTE_KEY, palette)
}

export function setPalettePreference(palette: AppPalette): void {
  writePalette(palette)
  applyPalette(palette)
}

export function initPalette(): AppPalette {
  const palette = resolvePalette()
  applyPalette(palette)
  return palette
}
