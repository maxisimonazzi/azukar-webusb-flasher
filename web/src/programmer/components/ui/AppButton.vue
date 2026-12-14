<script setup lang="ts">
import { computed } from 'vue'

import {
  buttonClasses,
  type ButtonSize,
  type ButtonVariant,
} from '@/components/ui/buttonStyles'

const props = withDefaults(
  defineProps<{
    variant?: ButtonVariant
    size?: ButtonSize
    type?: 'button' | 'submit' | 'reset'
    disabled?: boolean
    class?: string
  }>(),
  {
    variant: 'primary',
    size: 'md',
    type: 'button',
    disabled: false,
  },
)

const classes = computed(() =>
  buttonClasses({
    variant: props.variant,
    size: props.size,
    extra: props.class,
  }),
)
</script>

<template>
  <button :type="type" :class="classes" :disabled="disabled">
    <slot />
  </button>
</template>
