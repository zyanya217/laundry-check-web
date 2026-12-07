import type { HourlyRow } from '../../server/cwa'
import { analyze, type Analysis, type Level } from './analyze'
import { buildWindow } from './window'

/**
 * How many evenings to try. The short-range forecast only reaches about three to four days (it grows through the day as the
 * forecast is reissued), and the one-week dataset has no rain probability past that, so the last ones are often unjudged.
 */
export const WEEK_DAYS = 4
export interface DayPick {
  /** Start day relative to today; -1 is a window still running since yesterday. */
  offset: number
  /** Wall-clock day number (days since the epoch), used to print the date. */
  dayNumber: number
  analysis: Analysis | null
  /** Highest rain probability in the window, for display. */
  maxPop: number
}

const levelRank: Record<Level, number> = { ok: 0, mid: 1, bad: 2 }

/** Judges the window on each of the next days with the same window the main verdict uses (start hour to collect hour). */
export function evaluateWeek(
  rows: HourlyRow[],
  nowIdx: number,
  startHour: number,
  collectHour: number,
  covered: boolean,
): DayPick[] {
  const picks: DayPick[] = []
  for (let ahead = 0; ahead < WEEK_DAYS; ahead++) {
    const w = buildWindow(rows, nowIdx, startHour, collectHour, ahead)
    const has = w.rows.length > 0
    picks.push({
      offset: w.dayOffset,
      dayNumber: w.startDay,
      analysis: has ? analyze(w.rows, covered, w.expectedHours) : null,
      maxPop: has ? Math.max(...w.rows.map((r) => r.pop)) : 0,
    })
  }
  return picks
}

/**
 * The offset of the best evening, or null when no evening has any data. When every evening is bad this is
 * still the least bad one, shown as "relatively best".
 * Better verdict first, then the higher dryness score, then the earlier day.
 */
export function bestOffset(picks: DayPick[]): number | null {
  const judged = picks.filter((p): p is DayPick & { analysis: Analysis } => p.analysis !== null)
  if (judged.length === 0) return null
  const sorted = [...judged].sort(
    (a, b) =>
      levelRank[a.analysis.level] - levelRank[b.analysis.level] ||
      b.analysis.score - a.analysis.score ||
      a.offset - b.offset,
  )
  return sorted[0].offset
}

/** Only show evenings that can be compared. */
export function judgedPicks(picks: DayPick[]): DayPick[] {
  return picks.filter((p) => p.analysis !== null)
}
