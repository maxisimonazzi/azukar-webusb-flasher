/**
 * i18n del shell standalone. Los textos del programador vienen tal cual de
 * `programmer/i18n/locales` (la copia de Azukar Toolbox). Encima se mezclan los
 * de `./locales`: el header de esta app y los pocos textos que en el Toolbox
 * nombran al sitio. `programmer/i18n/index.ts` reexporta esta instancia.
 */
import { createI18n } from 'vue-i18n'

import programmerEn from '@programmer/i18n/locales/en.json'
import programmerEs from '@programmer/i18n/locales/es.json'
import { resolveLocale } from '@programmer/prefs/locale'

import shellEn from './locales/en.json'
import shellEs from './locales/es.json'

type Messages = Record<string, unknown>
type MessageSchema = typeof programmerEn & typeof shellEn

function mergeMessages(base: Messages, overrides: Messages): Messages {
  const out: Messages = { ...base }
  for (const [key, value] of Object.entries(overrides)) {
    const previous = out[key]
    if (
      previous != null &&
      value != null &&
      typeof previous === 'object' &&
      typeof value === 'object' &&
      !Array.isArray(previous) &&
      !Array.isArray(value)
    ) {
      out[key] = mergeMessages(previous as Messages, value as Messages)
    } else {
      out[key] = value
    }
  }
  return out
}

export const i18n = createI18n<[MessageSchema], 'en' | 'es'>({
  legacy: false,
  locale: resolveLocale(),
  fallbackLocale: 'en',
  messages: {
    en: mergeMessages(programmerEn, shellEn) as MessageSchema,
    es: mergeMessages(programmerEs, shellEs) as MessageSchema,
  },
})
