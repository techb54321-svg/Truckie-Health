import { beforeEach, describe, expect, it, vi } from 'vitest'
import { clearNotNow, getNotNow, setNotNow, watchNotNow } from './prefs.ts'

beforeEach(() => {
  localStorage.clear()
})

describe('what the driver has put off with "Not now"', () => {
  it('remembers each card and the day it may come back', () => {
    expect(getNotNow()).toEqual({})
    setNotNow('check:bp', '2026-12-24')
    setNotNow('check:waist', '2026-12-20')
    expect(getNotNow()).toEqual({ 'check:bp': '2026-12-24', 'check:waist': '2026-12-20' })
    setNotNow('check:bp', '2027-01-07')
    expect(getNotNow()['check:bp']).toBe('2027-01-07')
  })

  it('hands back the very same list until something changes, so a screen is not redrawn for nothing', () => {
    setNotNow('check:bp', '2026-12-24')
    const first = getNotNow()
    expect(getNotNow()).toBe(first)
    setNotNow('check:snore', '2026-12-24')
    expect(getNotNow()).not.toBe(first)
  })

  it('tells every card that is watching, and stops when asked', () => {
    const one = vi.fn()
    const two = vi.fn()
    const stopOne = watchNotNow(one)
    watchNotNow(two)
    setNotNow('check:bp', '2026-12-24')
    expect(one).toHaveBeenCalledTimes(1)
    expect(two).toHaveBeenCalledTimes(1)
    stopOne()
    clearNotNow()
    expect(one).toHaveBeenCalledTimes(1)
    expect(two).toHaveBeenCalledTimes(2)
    expect(getNotNow()).toEqual({})
  })

  it('notices when the phone\'s storage is wiped from outside, such as signing out', () => {
    setNotNow('check:bp', '2026-12-24')
    expect(getNotNow()).toEqual({ 'check:bp': '2026-12-24' })
    localStorage.clear()
    expect(getNotNow()).toEqual({})
  })

  it('throws away anything that is not a card name with a date', () => {
    localStorage.setItem('truckie.notNow', JSON.stringify({ 'check:bp': '2026-12-24', broken: 'soon', other: 7 }))
    expect(getNotNow()).toEqual({ 'check:bp': '2026-12-24' })
    localStorage.setItem('truckie.notNow', 'not a list')
    expect(getNotNow()).toEqual({})
    localStorage.setItem('truckie.notNow', '[1,2]')
    expect(getNotNow()).toEqual({})
  })
})
