import { describe, expect, it } from 'vitest'

import { formatDay, formatTime } from './dates'

describe('formatDay', () => {
  it('shows the calendar day whatever the time zone', () => {
    expect(formatDay('2026-11-02', 'en')).toBe('Nov 2, 2026')
    expect(formatDay('2026-01-01', 'fr')).toBe('1 janv. 2026')
  })
})

describe('formatTime', () => {
  it('shows the hour and minute the way the locale writes them', () => {
    const date = new Date(2026, 0, 1, 14, 5).getTime()
    expect(formatTime(date, 'en')).toMatch(/^2:05\sPM$/)
    expect(formatTime(date, 'fr')).toBe('14:05')
  })
})
