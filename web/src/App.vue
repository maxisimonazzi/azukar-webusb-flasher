<script setup lang="ts">
/**
 * Shell standalone del programador. Hace lo que en Azukar Toolbox reparten
 * App.vue (layout de laboratorio a pantalla completa), AppHeader.vue y
 * pages/ProgrammerPage.vue (paleta en <html> y service worker offline).
 * Todo lo demás vive en `programmer/`, copia de frontend/src/programmer.
 */
import { onMounted, watch } from 'vue'

import ProgrammerApp from '@programmer/ProgrammerApp.vue'
import { initOffline } from '@programmer/lib/offline'
import { paletteRef } from '@programmer/prefs/palette'

import AppHeader from '@/components/AppHeader.vue'

const PALETTE_ATTRIBUTE = 'data-programmer-palette'

// Corre en el setup, antes del primer render. index.html ya puso la paleta
// guardada; esto la mantiene al día cuando se cambia desde el selector.
watch(
  paletteRef,
  (palette) => document.documentElement.setAttribute(PALETTE_ATTRIBUTE, palette),
  { immediate: true },
)

onMounted(() => {
  void initOffline()
})
</script>

<template>
  <div class="flex h-dvh flex-col overflow-hidden font-sans">
    <AppHeader />
    <main
      id="main-content"
      tabindex="-1"
      class="flex min-h-0 flex-1 flex-col overflow-hidden focus:outline-none"
    >
      <ProgrammerApp />
    </main>
    <footer
      class="shrink-0 border-t border-border px-4 py-1.5 text-center text-[0.8125rem] leading-relaxed text-muted max-md:px-3 max-md:text-xs"
    >
      <span>Maximiliano Martin Simonazzi</span>
      <span class="mx-1.5 text-subtle">·</span>
      <a
        class="text-muted no-underline hover:text-fg hover:underline"
        href="https://www.maxisimonazzi.com.ar"
        target="_blank"
        rel="noopener noreferrer"
      >www.maxisimonazzi.com.ar</a>
      <span class="mx-1.5 text-subtle">·</span>
      <a
        class="text-muted no-underline hover:text-fg hover:underline"
        href="https://github.com/maxisimonazzi"
        target="_blank"
        rel="noopener noreferrer"
      >github.com/maxisimonazzi</a>
      <span class="mx-1.5 text-subtle">·</span>
      <a
        class="text-muted no-underline hover:text-fg hover:underline"
        href="https://www.linkedin.com/in/maxisimonazzi/"
        target="_blank"
        rel="noopener noreferrer"
      >linkedin.com/in/maxisimonazzi</a>
    </footer>
  </div>
</template>
