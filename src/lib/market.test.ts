import { describe, expect, it } from 'vitest'
import { exchangeStamp, marketStatus, sameSession } from './market'

// 2026-03-06 is a Friday; New York is on EST (UTC-5) until 2026-03-08.
const t = (iso: string) => Date.parse(iso)

describe('market hours', () => {
  it('is open during the session and counts down to the close', () => {
    expect(marketStatus(t('2026-03-06T16:46:00Z'))).toEqual({ open: true, text: 'Market open · closes in 4h 14m' })
  })
  it('counts down to the next open before 9:30', () => {
    expect(marketStatus(t('2026-03-06T13:00:00Z'))).toEqual({ open: false, text: 'Market closed · opens in 1h 30m' })
  })
  it('names the day when the next open is more than a day away', () => {
    expect(marketStatus(t('2026-03-07T17:00:00Z'))).toEqual({ open: false, text: 'Market closed · opens Mon 9:30 AM ET' })
  })
  it('follows daylight saving time', () => {
    // Monday 2026-03-09 is EDT (UTC-4): 9:30 AM is 13:30 UTC
    expect(marketStatus(t('2026-03-09T13:29:00Z')).open).toBe(false)
    expect(marketStatus(t('2026-03-09T13:30:00Z')).open).toBe(true)
  })
  it('trusts a fresh quote that says closed during normal hours (holiday)', () => {
    expect(marketStatus(t('2026-03-06T16:46:00Z'), false)).toEqual({ open: false, text: 'Market closed today' })
  })
  it('formats exchange time and same-session checks', () => {
    expect(exchangeStamp(t('2026-03-06T16:46:05Z'))).toBe('2026-03-06 11:46:05')
    expect(sameSession('2026-03-06T15:00:00Z', t('2026-03-06T18:00:00Z'))).toBe(true)
    expect(sameSession('2026-03-06T13:00:00Z', t('2026-03-06T18:00:00Z'))).toBe(false)
  })
})
