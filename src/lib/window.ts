import type { HourlyRow } from '../../server/cwa'

export interface HangWindow {
  rows: HourlyRow[]
  startIdx: number
  endIdx: number
  /** Which day the clothes come in, relative to now. */
  collectDay: 'today' | 'tomorrow' | 'dat'
  /** Day number the window was scheduled to start on; differs from startIdx's day once hours have passed. */
  startDay: number
  /** startDay relative to today: -1 is a window that began yesterday and is still running. */
  dayOffset: number
  /** Hours from startIdx to endIdx inclusive, whether or not the forecast covers them. */
  expectedHours: number
  /** True when the chosen start hour had already passed and the window begins at the next full hour. */
  startMoved: boolean
}

/** Combines two forecasts by hour. Where both have an hour, `primary` wins. */
export function mergeRows(primary: HourlyRow[], fallback: HourlyRow[]): HourlyRow[] {
  const byIdx = new Map(fallback.map((r) => [r.idx, r]))
  for (const r of primary) byIdx.set(r.idx, r)
  return [...byIdx.values()].sort((a, b) => a.idx - b.idx)
}

/**
 * Hours from the start of hanging up to (and including) the collect hour. A collect hour at or before
 * the start hour means the next day. The first window is the earliest one that has not finished yet,
 * which may be one that began yesterday. `daysAhead` moves it forward by whole days.
 */
export function buildWindow(
  rows: HourlyRow[],
  nowIdx: number,
  startHour: number,
  collectHour: number,
  daysAhead = 0,
): HangWindow {
  const today = Math.floor(nowIdx / 24)
  const length = ((collectHour - startHour) % 24 + 24) % 24 || 24
  let first = (today - 1) * 24 + startHour
  while (first + length <= nowIdx) first += 24

  const wanted = first + daysAhead * 24
  const startIdx = Math.max(wanted, nowIdx + 1)
  const endIdx = wanted + length
  const startDay = Math.floor(wanted / 24)

  const byIdx = new Map(rows.map((r) => [r.idx, r]))
  const inWindow: HourlyRow[] = []
  for (let i = startIdx; i <= endIdx; i++) {
    const r = byIdx.get(i)
    if (r) inWindow.push(r)
  }

  const dayDiff = Math.floor(endIdx / 24) - today
  return {
    rows: inWindow,
    startIdx,
    endIdx,
    collectDay: dayDiff <= 0 ? 'today' : dayDiff === 1 ? 'tomorrow' : 'dat',
    startDay,
    dayOffset: startDay - today,
    expectedHours: endIdx - startIdx + 1,
    startMoved: startIdx > wanted,
  }
}

/** Every hour of the window in order, with null where the forecast has no data. */
export function hourlySlots(w: HangWindow): (HourlyRow | null)[] {
  const byIdx = new Map(w.rows.map((r) => [r.idx, r]))
  const slots: (HourlyRow | null)[] = []
  for (let i = w.startIdx; i <= w.endIdx; i++) slots.push(byIdx.get(i) ?? null)
  return slots
}
