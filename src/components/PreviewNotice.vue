<script setup lang="ts">
import { t } from '../composables/useI18n'

defineEmits<{ reset: [] }>()
</script>

<template>
  <!-- Says the hours on screen are not the saved ones, with the way back. -->
  <p class="mt-1 flex items-center gap-1 text-xs text-muted" role="status">
    <span>{{ t('previewing') }}</span>
    <button type="button" class="min-h-8 cursor-pointer rounded-full px-2.5 font-bold text-accent" @click="$emit('reset')">
      {{ t('preview_reset') }}
    </button>
  </p>
</template>
