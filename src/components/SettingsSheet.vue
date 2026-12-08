<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { settings, type ThemeChoice } from '../composables/useSettings'
import { t } from '../composables/useI18n'
import { hh } from '../lib/time'
import type { Lang, MsgKey } from '../i18n/messages'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()

const closeBtn = ref<HTMLButtonElement | null>(null)

watch(
  () => props.open,
  async (isOpen) => {
    if (!isOpen) return
    await nextTick()
    closeBtn.value?.focus()
  },
)

const langs: { v: Lang; label: string }[] = [
  { v: 'zh', label: '繁體中文' },
  { v: 'en', label: 'English' },
]
const themes: { v: ThemeChoice; key: MsgKey }[] = [
  { v: 'auto', key: 'th_auto' },
  { v: 'light', key: 'th_light' },
  { v: 'dark', key: 'th_dark' },
]
const startHours = Array.from({ length: 24 }, (_, i) => i)
const collectHours = Array.from({ length: 24 }, (_, i) => i)

const field = 'min-h-[46px] w-full rounded-[14px] border-0 bg-surface-2 px-3.5'
const segBtn =
  'min-h-10 min-w-0 flex-1 cursor-pointer rounded-full border-0 bg-transparent text-muted aria-pressed:bg-surface aria-pressed:font-bold aria-pressed:text-fg aria-pressed:shadow-sm'
const segGroup = 'flex rounded-full bg-surface-2 p-[3px]'
</script>

<template>
  <div v-if="open" class="fixed inset-0 z-20 flex items-end justify-center" @keydown.esc="emit('close')">
    <div class="absolute inset-0 bg-scrim" @click="emit('close')" />
    <div
      class="sheet-pad relative flex max-h-[88%] w-full max-w-[480px] flex-col gap-[18px] overflow-auto rounded-t-[28px] bg-surface text-fg"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sheet-title"
    >
      <div class="mx-auto -mt-2 h-1 w-9 rounded-full bg-line" aria-hidden="true" />
      <div class="flex items-center justify-between">
        <h2 id="sheet-title" class="font-display text-[22px]">{{ t('settings') }}</h2>
        <button ref="closeBtn" type="button" class="-mr-2.5 grid size-11 cursor-pointer place-items-center" :aria-label="t('close')" @click="emit('close')">
          <svg width="22" height="22" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
            <path d="M5 5l10 10M15 5L5 15" />
          </svg>
        </button>
      </div>

      <div class="grid grid-cols-2 gap-2.5">
        <div class="flex min-w-0 flex-col gap-1.5">
          <label for="start-default" class="text-xs text-muted">{{ t('start_def') }}</label>
          <select id="start-default" v-model.number="settings.startHour" :class="[field, 'font-mono']">
            <option v-for="h in startHours" :key="h" :value="h">{{ hh(h) }}</option>
          </select>
        </div>
        <div class="flex min-w-0 flex-col gap-1.5">
          <label for="collect-default" class="text-xs text-muted">{{ t('collect_def') }}</label>
          <select id="collect-default" v-model.number="settings.collectHour" :class="[field, 'font-mono']">
            <option v-for="h in collectHours" :key="h" :value="h">{{ hh(h) }}</option>
          </select>
        </div>
      </div>

      <div class="flex flex-col gap-1.5">
        <span class="text-xs text-muted">{{ t('lang') }}</span>
        <div :class="segGroup" role="group">
          <button
            v-for="l in langs"
            :key="l.v"
            type="button"
            :class="segBtn"
            :aria-pressed="settings.lang === l.v"
            @click="settings.lang = l.v"
          >{{ l.label }}</button>
        </div>
      </div>

      <div class="flex flex-col gap-1.5">
        <span class="text-xs text-muted">{{ t('theme') }}</span>
        <div :class="segGroup" role="group">
          <button
            v-for="th in themes"
            :key="th.v"
            type="button"
            :class="segBtn"
            :aria-pressed="settings.theme === th.v"
            @click="settings.theme = th.v"
          >{{ t(th.key) }}</button>
        </div>
      </div>
    </div>
  </div>
</template>
