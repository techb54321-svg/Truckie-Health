/** Dates and numbers, written the way the driver's language expects. */
import type { TFunction } from 'i18next'
import { daysBetween, toLocalDate, type LocalDate } from '../domain/dates.ts'
import { stampMs } from '../domain/times.ts'

export function dateFromLocal(d: LocalDate): Date {
  const [y, m, day] = d.split('-').map(Number)
  return new Date(y ?? 2000, (m ?? 1) - 1, day ?? 1)
}

export function formatDate(d: LocalDate, locale: string, options: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' }): string {
  return new Intl.DateTimeFormat(locale, options).format(dateFromLocal(d))
}

export function formatNumber(n: number, locale: string, maxDecimals = 1): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: maxDecimals }).format(n)
}

/** A saved moment, as a time of day on this phone's clock ("3:15 pm"). */
export function formatTime(stamp: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(new Date(stampMs(stamp)))
}

/** The calendar day, on this phone's clock, that a saved moment falls on. */
export function localDateOfStamp(stamp: string): LocalDate {
  return toLocalDate(new Date(stampMs(stamp)))
}

/** "Today", "Yesterday", "3 days ago", or the date for anything older than a fortnight. */
export function agoLabel(d: LocalDate, today: LocalDate, t: TFunction, locale: string): string {
  const days = daysBetween(d, today)
  if (days <= 0) return t('common.today')
  if (days === 1) return t('common.yesterday')
  if (days <= 14) return t('common.daysAgo', { count: days })
  return formatDate(d, locale, { day: 'numeric', month: 'short', year: 'numeric' })
}

/** 75 seconds -> "1:15" */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
