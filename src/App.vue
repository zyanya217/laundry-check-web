<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import BestDays from './components/BestDays.vue'
import HourlyChart from './components/HourlyChart.vue'
import LocationSheet from './components/LocationSheet.vue'
import PreviewNotice from './components/PreviewNotice.vue'
import SettingsSheet from './components/SettingsSheet.vue'
import VerdictCard from './components/VerdictCard.vue'
import { t } from './composables/useI18n'
import { useForecast } from './composables/useForecast'
import { settings } from './composables/useSettings'
import { useTheme } from './composables/useTheme'
import { analyze } from './lib/analyze'
import { hh, taipeiClock, taipeiNowIdx, wallHour } from './lib/time'
import { bestOffset, evaluateWeek, judgedPicks } from './lib/week'
import { buildWindow, mergeRows } from './lib/window'

useTheme()
const forecast = useForecast()
const sheetOpen = ref(false)
const locOpen = ref(false)

// Re-evaluate the window once a minute so "now" does not go stale while the page stays open.
const tick = ref(Date.now())
let timer = 0
onMounted(() => (timer = window.setInterval(() => (tick.value = Date.now()), 60_000)))
onBeforeUnmount(() => window.clearInterval(timer))

// Hours picked on the main screen are only a preview: they are not saved, so the defaults come back on reload.
const preview = reactive<{ start: number | null; collect: number | null }>({ start: null, collect: null })
const startHour = computed(() => preview.start ?? settings.startHour)
const collectHour = computed(() => preview.collect ?? settings.collectHour)
const previewing = computed(() => startHour.value !== settings.startHour || collectHour.value !== settings.collectHour)
function resetPreview(): void {
  preview.start = null
  preview.collect = null
}
// Changing a default in the settings sheet ends the preview.
watch(() => [settings.startHour, settings.collectHour], resetPreview)

// The short-range forecast is more precise, so it wins wherever it overlaps the one-week forecast. The verdict and the
// best-days strip judge the same merged hours, so tonight's column always agrees with the verdict.
const merged = computed(() => mergeRows(forecast.rows.value, forecast.weekRows.value))
const win = computed(() =>
  buildWindow(merged.value, taipeiNowIdx(new Date(tick.value)), startHour.value, collectHour.value),
)
const analysis = computed(() =>
  win.value.rows.length > 0 ? analyze(win.value.rows, win.value.expectedHours) : null,
)

const weekPicks = computed(() =>
  evaluateWeek(merged.value, taipeiNowIdx(new Date(tick.value)), startHour.value, collectHour.value),
)
// Only days with a forecast are shown, so there are three or four equal columns and never an empty one.
const shownPicks = computed(() => judgedPicks(weekPicks.value))
const bestDay = computed(() => bestOffset(shownPicks.value))
const hasWeek = computed(() => shownPicks.value.length > 0)

const loading = computed(() => forecast.status.value === 'loading')
const startNote = computed(() => (win.value.startMoved ? t('from_note', { t: hh(wallHour(win.value.startIdx)) }) : null))
const chartLabel = computed(() => {
  const rows = win.value.rows
  if (rows.length === 0) return ''
  return t('chart_aria', {
    a: hh(wallHour(win.value.startIdx)),
    b: hh(wallHour(win.value.endIdx)),
    p: Math.round(Math.max(...rows.map((r) => r.pop))),
  })
})
// "Today 11/20 Fri": the start day of the window being judged. The day number counts wall-clock days, so formatting it in UTC prints the Taipei date.
const relativeKey = { [-1]: 'yesterday', 0: 'today', 1: 'tomorrow' } as const
const dateLabel = computed(() => {
  const w = win.value
  const d = new Date(w.startDay * 86_400_000)
  const weekday = new Intl.DateTimeFormat(settings.lang === 'zh' ? 'zh-TW' : 'en', { weekday: 'short', timeZone: 'UTC' }).format(d)
  const key = relativeKey[w.dayOffset as -1 | 0 | 1]
  return `${key ? t(key) + ' ' : ''}${d.getUTCMonth() + 1}/${d.getUTCDate()} ${weekday}`
})
const updated = computed(() => (forecast.fetchedAt.value ? taipeiClock(forecast.fetchedAt.value) : ''))
// The last fetch failed, so the forecast on screen is the one loaded before.
const offline = computed(() => forecast.status.value === 'error' && forecast.loaded.value)
const footerStatus = computed(() => {
  if (loading.value) return t('loading')
  if (!updated.value) return ''
  return t(offline.value ? 'upd_offline' : 'upd', { t: updated.value })
})
</script>

<template>
  <main class="page-pad mx-auto flex max-w-[480px] flex-col gap-[18px]">
    <header class="flex items-center justify-between gap-2.5">
      <button
        type="button"
        class="inline-flex min-h-11 min-w-0 cursor-pointer items-center gap-1.5 rounded-full bg-surface-2 pr-3.5 pl-4 font-medium"
        :aria-label="`${t('aria_loc')}: ${settings.county} ${settings.district}`"
        @click="locOpen = true"
      >
        <span class="truncate">{{ settings.county }} {{ settings.district }}</span>
        <svg class="flex-none" width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M5 8l5 5 5-5" />
        </svg>
      </button>
      <button
        type="button"
        class="grid size-11 flex-none cursor-pointer place-items-center"
        :aria-label="t('aria_set')"
        @click="sheetOpen = true"
      >
        <svg width="22" height="22" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">
          <path d="M3 6h9M16 6h1M3 14h1M8 14h9" />
          <circle cx="14" cy="6" r="2" />
          <circle cx="6" cy="14" r="2" />
        </svg>
      </button>
    </header>

    <section
      v-if="forecast.status.value === 'error' && !forecast.loaded.value"
      class="flex flex-col items-start gap-2.5 rounded-[22px] bg-bad-bg px-5 py-5 text-bad"
      role="alert"
    >
      <h1 class="text-2xl leading-tight font-bold">{{ t('load_err') }}</h1>
      <p class="text-[15px] text-fg">{{ t('err_hint') }}</p>
      <p class="font-mono text-xs text-muted">{{ forecast.errorCode.value }}</p>
      <button type="button" class="min-h-11 cursor-pointer rounded-full bg-accent px-5 font-bold text-bg" @click="forecast.reload()">
        {{ t('retry') }}
      </button>
    </section>

    <div v-else-if="!forecast.loaded.value" class="h-[190px] animate-pulse rounded-[22px] bg-surface-2" aria-hidden="true" />

    <div v-else class="flex flex-col gap-[18px] transition-opacity" :class="loading ? 'opacity-55' : ''">
      <VerdictCard
        v-if="analysis"
        :analysis="analysis"
        :date-label="dateLabel"
        :collect-day="win.collectDay"
        :start-note="startNote"
        :estimated="win.rows.length < win.expectedHours"
        :start-hour="startHour"
        :collect-hour="collectHour"
        :previewing="previewing"
        @start="(h) => (preview.start = h)"
        @collect="(h) => (preview.collect = h)"
        @reset="resetPreview"
      />
      <section v-else class="rounded-[22px] bg-mid-bg px-5 py-5 text-mid">
        <h1 class="text-2xl leading-tight font-bold">{{ t('no_data') }}</h1>
        <!-- The time pickers are gone with the verdict, so the way back has to stay. -->
        <PreviewNotice v-if="previewing" @reset="resetPreview" />
      </section>
      <!-- Other days may still have a forecast when the chosen window has none. -->
      <template v-if="hasWeek">
        <hr class="border-line" />
        <BestDays :picks="shownPicks" :best="bestDay" />
      </template>
      <template v-if="analysis">
        <hr class="border-line" />
        <HourlyChart :window="win" :label="chartLabel" />
      </template>
    </div>

    <footer class="flex flex-wrap justify-between gap-x-3.5 gap-y-1 text-xs text-muted">
      <span>{{ forecast.isDemo.value ? t('src_demo') : t('src_cwa') }}</span>
      <span>{{ footerStatus }}</span>
    </footer>
  </main>

  <LocationSheet :open="locOpen" @close="locOpen = false" />
  <SettingsSheet :open="sheetOpen" @close="sheetOpen = false" />
</template>
