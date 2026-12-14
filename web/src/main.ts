import { createApp } from 'vue'

import { initEditorFontSize } from '@programmer/prefs/editorFont'
import { resolveLocale } from '@programmer/prefs/locale'
import { initPalette } from '@programmer/prefs/palette'

import App from './App.vue'
import { i18n } from './i18n'
import { initTheme } from './prefs/theme'
import './style.css'

initTheme()
initEditorFontSize()
initPalette()
document.documentElement.lang = resolveLocale()
createApp(App).use(i18n).mount('#app')
