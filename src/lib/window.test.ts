import { describe, expect, it } from 'vitest'
import type { HourlyRow } from '../../server/cwa'
import { buildWindow, hourlySlots, mergeRows } from './window'

const DAY20 = 24 * 20
const rows: HourlyRow[] = Array.from({ length: 72 }, (_, i) => ({ idx: DAY20 + i, temp: 20, rh: 70, wind: 2, pop: 10, code: 4 }))

describe('buildWindow', () => {
  it('runs from the start hour tonight to the collect hour tomorrow, inclusive', () => {
    const w = buildWindow(rows, DAY20 + 13, 21, 8)
    expect(w.startIdx).toBe(DAY20 + 21)
    expect(w.endIdx).toBe(DAY20 + 32)
    expect(w.rows).toHaveLength(12)
    expect(w.collectDay).toBe('tomorrow')
    expect(w.startMoved).toBe(false)
  })

  it('starts at the next full hour when the chosen start has already passed', () => {
    const w = buildWindow(rows, DAY20 + 22, 21, 8)
    expect(w.startIdx).toBe(DAY20 + 23)
    expect(w.startMoved).toBe(true)
  })

  it('keeps only the hours the forecast covers', () => {
    const short = rows.filter((r) => r.idx <= DAY20 + 26)
    expect(buildWindow(short, DAY20 + 13, 21, 8).rows).toHaveLength(6)
  })

  it('keeps gaps at the beginning, middle and end in hourlySlots', () => {
    const w = buildWindow([rows[22], rows[24]], DAY20 + 13, 21, 8)
    expect(w.expectedHours).toBe(12)
    expect(hourlySlots(w).map((r) => r?.idx ?? null)).toEqual([null, DAY20 + 22, null, DAY20 + 24, ...Array(8).fill(null)])
  })

  it('collects the same day when the start is after midnight', () => {
    const w = buildWindow(rows, DAY20 + 1, 3, 8)
    expect(w.collectDay).toBe('today')
  })

  it('moves the whole window forward by daysAhead days', () => {
    const w = buildWindow(rows, DAY20 + 13, 21, 8, 1)
    expect(w.startIdx).toBe(DAY20 + 24 + 21)
    expect(w.endIdx).toBe(DAY20 + 24 + 32)
    expect(w.collectDay).toBe('dat')
    expect(w.startMoved).toBe(false)
  })

  it('keeps daytime hours on the same day', () => {
    const w = buildWindow(rows, DAY20 + 8, 10, 17)
    expect(w.startIdx).toBe(DAY20 + 10)
    expect(w.endIdx).toBe(DAY20 + 17)
    expect(w.collectDay).toBe('today')
  })

  it('starts a running daytime window at the next hour', () => {
    const w = buildWindow(rows, DAY20 + 14, 10, 17)
    expect(w.startIdx).toBe(DAY20 + 15)
    expect(w.endIdx).toBe(DAY20 + 17)
    expect(w.dayOffset).toBe(0)
    expect(w.startMoved).toBe(true)
  })

  it('moves a finished daytime window to tomorrow', () => {
    const w = buildWindow(rows, DAY20 + 18, 10, 17)
    expect(w.startIdx).toBe(DAY20 + 24 + 10)
    expect(w.endIdx).toBe(DAY20 + 24 + 17)
    expect(w.dayOffset).toBe(1)
    expect(w.startMoved).toBe(false)
  })

  it('continues an overnight window from yesterday after midnight', () => {
    const w = buildWindow(rows, DAY20 + 24 + 1, 21, 8)
    expect(w.startIdx).toBe(DAY20 + 24 + 2)
    expect(w.endIdx).toBe(DAY20 + 24 + 8)
    expect(w.dayOffset).toBe(-1)
    expect(w.collectDay).toBe('today')
  })
})

describe('mergeRows', () => {
  const row = (idx: number, temp: number): HourlyRow => ({ idx, temp, rh: 70, wind: 2, pop: 10, code: 4 })

  it('keeps every hour from both lists in order, preferring the primary where they overlap', () => {
    const merged = mergeRows([row(2, 99), row(3, 99)], [row(1, 1), row(2, 1), row(4, 1)])
    expect(merged.map((r) => r.idx)).toEqual([1, 2, 3, 4])
    expect(merged.map((r) => r.temp)).toEqual([1, 99, 99, 1])
  })

  it('works when one list is empty', () => {
    expect(mergeRows([], [row(1, 1)])).toHaveLength(1)
    expect(mergeRows([row(1, 1)], [])).toHaveLength(1)
  })
})
