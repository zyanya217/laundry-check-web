<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { COUNTY_DATASETS } from '../data/counties'
import { DISTRICTS } from '../data/districts'
import { settings } from '../composables/useSettings'
import { t } from '../composables/useI18n'
import { GeoError, locate } from '../composables/useGeolocation'
import { MAX_GPS_KM, nearestDistrict } from '../lib/geo'
import type { MsgKey } from '../i18n/messages'

// Opens from the place button at the top of the main screen. Changes apply as soon as they are made.
const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()

const closeBtn = ref<HTMLButtonElement | null>(null)
const busy = ref(false)
const gpsMsg = ref('')

watch(
  () => props.open,
  async (isOpen) => {
    if (!isOpen) return
    gpsMsg.value = ''
    await nextTick()
    closeBtn.value?.focus()
  },
)

const counties = computed(() => {
  const list = Object.keys(DISTRICTS).filter((c) => c in COUNTY_DATASETS)
  return list.includes(settings.county) ? list : [settings.county, ...list]
})
const districts = computed(() => {
  const list = (DISTRICTS[settings.county] ?? []).map((d) => d.name)
  return list.includes(settings.district) ? list : [settings.district, ...list]
})

function onCounty(e: Event): void {
  const county = (e.target as HTMLSelectElement).value
  settings.county = county
  settings.district = DISTRICTS[county]?.[0]?.name ?? ''
  gpsMsg.value = ''
}

// The browser's permission prompt appears only here, when the person taps the button.
async function useMyLocation(): Promise<void> {
  busy.value = true
  gpsMsg.value = ''
  try {
    const pos = await locate()
    const hit = nearestDistrict(pos.lat, pos.lon, DISTRICTS)
    if (!hit) gpsMsg.value = t('gps_no_table')
    else if (hit.km > MAX_GPS_KM) gpsMsg.value = t('gps_outside')
    else {
      settings.county = hit.county
      settings.district = hit.district
      gpsMsg.value = t('gps_ok', { c: hit.county, d: hit.district })
    }
  } catch (e) {
    const kind = e instanceof GeoError ? e.kind : 'unavailable'
    gpsMsg.value = t(`gps_${kind}` as MsgKey)
  } finally {
    busy.value = false
  }
}

const field = 'min-h-[46px] w-full rounded-[14px] border-0 bg-surface-2 px-3.5'
</script>

<template>
  <div v-if="open" class="fixed inset-0 z-20 flex items-end justify-center" @keydown.esc="emit('close')">
    <div class="absolute inset-0 bg-scrim" @click="emit('close')" />
    <div
      class="sheet-pad relative flex max-h-[88%] w-full max-w-[480px] flex-col gap-[18px] overflow-auto rounded-t-[28px] bg-surface text-fg"
      role="dialog"
      aria-modal="true"
      aria-labelledby="loc-sheet-title"
    >
      <div class="mx-auto -mt-2 h-1 w-9 rounded-full bg-line" aria-hidden="true" />
      <div class="flex items-center justify-between">
        <h2 id="loc-sheet-title" class="font-display text-[22px]">{{ t('loc') }}</h2>
        <button ref="closeBtn" type="button" class="-mr-2.5 grid size-11 cursor-pointer place-items-center" :aria-label="t('close')" @click="emit('close')">
          <svg width="22" height="22" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
            <path d="M5 5l10 10M15 5L5 15" />
          </svg>
        </button>
      </div>

      <div class="flex flex-col gap-2.5">
        <div class="grid grid-cols-2 gap-2.5">
          <div class="flex min-w-0 flex-col gap-1.5">
            <label for="county-select" class="text-xs text-muted">{{ t('county') }}</label>
            <select id="county-select" :class="field" :value="settings.county" @change="onCounty">
              <option v-for="c in counties" :key="c" :value="c">{{ c }}</option>
            </select>
          </div>
          <div class="flex min-w-0 flex-col gap-1.5">
            <label for="district-select" class="text-xs text-muted">{{ t('district') }}</label>
            <select id="district-select" v-model="settings.district" :class="field">
              <option v-for="d in districts" :key="d" :value="d">{{ d }}</option>
            </select>
          </div>
        </div>
        <button
          type="button"
          class="inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-full border-[1.5px] border-line bg-surface px-3 font-medium disabled:opacity-60"
          :disabled="busy"
          @click="useMyLocation"
        >
          <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">
            <circle cx="10" cy="10" r="3.2" />
            <path d="M10 1.5v3M10 15.5v3M1.5 10h3M15.5 10h3" />
          </svg>
          {{ busy ? t('locating') : t('use_gps') }}
        </button>
        <p v-if="gpsMsg" class="text-[13px] text-muted" role="status">{{ gpsMsg }}</p>
      </div>
    </div>
  </div>
</template>
