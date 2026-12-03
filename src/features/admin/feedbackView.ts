// What the owner's list shows of a message: pure, so it is tested without a page.
import type { AdminFeedback } from './remote'

export interface CountryOption {
  code: string
  name: string
  count: number
}

const regionNames = (locale: string) =>
  new Intl.DisplayNames([locale], { type: 'region', fallback: 'code' })

export const countryName = (code: string, locale: string): string =>
  regionNames(locale).of(code) ?? code

export const languageName = (code: string, locale: string): string =>
  new Intl.DisplayNames([locale], { type: 'language', fallback: 'code' }).of(
    code,
  ) ?? code

/** The countries of the rows, each once with how many rows have it, sorted by name; the chosen one always. */
export function countryOptions(
  rows: readonly AdminFeedback[],
  selected: string | undefined,
  locale: string,
): CountryOption[] {
  const counts = new Map<string, number>()
  if (selected !== undefined) counts.set(selected, 0)
  for (const { country } of rows)
    if (country !== null) counts.set(country, (counts.get(country) ?? 0) + 1)
  const names = regionNames(locale)
  return [...counts]
    .map(([code, count]) => ({ code, name: names.of(code) ?? code, count }))
    .sort((a, b) => a.name.localeCompare(b.name, locale))
}

export interface WhenLabel {
  day: 'today' | 'yesterday' | 'date'
  /** The time for today and yesterday, else the date (with the year when it is not this one). */
  text: string
}

const dayKey = (date: Date) =>
  `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`

/** When a message came, in the browser's time zone. */
export function whenOf(iso: string, now: Date, locale: string): WhenLabel {
  const at = new Date(iso)
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  const time = new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(at)
  if (dayKey(at) === dayKey(now)) return { day: 'today', text: time }
  if (dayKey(at) === dayKey(yesterday)) return { day: 'yesterday', text: time }
  return {
    day: 'date',
    text: new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'short',
      ...(at.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
    }).format(at),
  }
}

/** The window the message was sent from, in CSS pixels, and the pixel ratio when it is not 1. */
export function screenSizeOf(row: AdminFeedback): string {
  const size = `${row.viewportW} × ${row.viewportH}`
  return row.dpr === 1 ? size : `${size} @${row.dpr}x`
}

/** The rows with one message marked done at `at`; one already done keeps its first date. */
export function markedDone(
  rows: readonly AdminFeedback[],
  id: string,
  at: Date,
): AdminFeedback[] {
  return rows.map((row) =>
    row.id === id && row.doneAt === null
      ? { ...row, doneAt: at.toISOString() }
      : row,
  )
}
