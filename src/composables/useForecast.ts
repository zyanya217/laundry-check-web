import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { HourlyRow } from '../../server/cwa'
import { fetchForecast, ForecastError } from '../lib/api'
import { makeDemo, type DemoScene } from '../lib/demo'
import { settings } from './useSettings'

export type ForecastStatus = 'loading' | 'ready' | 'error'
const STALE_MS = 15 * 60 * 1000

function demoScene(): DemoScene | null {
  const v = new URLSearchParams(location.search).get('demo')
  return v === 'clear' || v === 'rain' || v === 'humid' ? v : null
}

export function useForecast() {
  const rows = ref<HourlyRow[]>([])
  const weekRows = ref<HourlyRow[]>([])
  const status = ref<ForecastStatus>('loading')
  const errorCode = ref('')
  const fetchedAt = ref('')
  const isDemo = ref(false)
  /** A forecast has arrived at least once, so there is something to show. */
  const loaded = ref(false)
  let controller: AbortController | null = null
  let loadedAt = 0
  /** County and district of the forecast in rows, so another district's forecast is never shown. */
  let loadedFor = ''

  async function load(): Promise<void> {
    controller?.abort()
    const scene = demoScene()
    if (scene) {
      rows.value = makeDemo(scene)
      weekRows.value = []
      isDemo.value = true
      loaded.value = true
      status.value = 'ready'
      return
    }
    const mine = (controller = new AbortController())
    // Keep the forecast on screen while reloading the same district; for a different one start from nothing.
    const here = `${settings.county}|${settings.district}`
    if (here !== loadedFor) {
      rows.value = []
      weekRows.value = []
      fetchedAt.value = ''
      loaded.value = false
      loadedFor = ''
    }
    status.value = 'loading'
    errorCode.value = ''
    try {
      const payload = await fetchForecast(settings.county, settings.district, mine.signal)
      rows.value = payload.rows
      weekRows.value = payload.weekRows ?? []
      fetchedAt.value = payload.fetchedAt
      loadedAt = Date.now()
      loadedFor = here
      loaded.value = true
      status.value = 'ready'
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
      errorCode.value = e instanceof ForecastError ? e.code : 'unknown'
      status.value = 'error'
    }
  }

  const onVisible = () => {
    if (document.visibilityState === 'visible' && status.value === 'ready' && !isDemo.value && Date.now() - loadedAt > STALE_MS) {
      void load()
    }
  }

  watch(() => [settings.county, settings.district], load, { immediate: true })
  onMounted(() => document.addEventListener('visibilitychange', onVisible))
  onBeforeUnmount(() => {
    document.removeEventListener('visibilitychange', onVisible)
    controller?.abort()
  })

  return { rows, weekRows, status, errorCode, fetchedAt, isDemo, loaded, reload: load }
}
