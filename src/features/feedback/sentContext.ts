// What goes with every feedback message besides what the person wrote, and how the form shows
// it under "What will be sent with it": the rows are made from the very fields that are sent.
import type { BuildInfo } from '#/lib/build'

export type FeedbackLocale = 'en' | 'cs'

/** The fields the server takes (`feedbackSchema`), within its limits. */
export interface SentData {
  page: string
  locale: FeedbackLocale
  width: number
  height: number
  dpr: number
  build: string
}

export type SentRow =
  | { id: 'page'; text: string }
  | { id: 'language'; text: string }
  | { id: 'screen'; size: string; scale: string }
  | { id: 'version'; commit: string; date: string | null }

const MAX_PAGE_LENGTH = 500
const MAX_BUILD_LENGTH = 64
const MAX_SIDE = 100_000

export function sentContext(input: {
  /** The page's path, without its search or hash. */
  path: string
  locale: FeedbackLocale
  width: number
  height: number
  dpr: number
  build: BuildInfo
}): { data: SentData; rows: SentRow[] } {
  const page = pathOnly(input.path).slice(0, MAX_PAGE_LENGTH)
  const commit = input.build.commit.trim().slice(0, MAX_BUILD_LENGTH) || 'dev'
  const data: SentData = {
    page,
    locale: input.locale,
    width: side(input.width),
    height: side(input.height),
    dpr:
      Number.isFinite(input.dpr) && input.dpr > 0
        ? Math.min(Math.round(input.dpr * 100) / 100, 16)
        : 1,
    build: commit,
  }
  const numbers = new Intl.NumberFormat(input.locale)
  // Pixels as a screen's size is written: 1440, not 1,440.
  const pixels = new Intl.NumberFormat(input.locale, { useGrouping: false })
  const languages = new Intl.DisplayNames([input.locale], { type: 'language' })
  const rows: SentRow[] = [
    { id: 'page', text: data.page },
    { id: 'language', text: languages.of(input.locale) ?? input.locale },
    {
      id: 'screen',
      size: `${pixels.format(data.width)} × ${pixels.format(data.height)}`,
      scale: numbers.format(data.dpr),
    },
    {
      id: 'version',
      commit,
      date:
        input.build.time === null
          ? null
          : new Intl.DateTimeFormat(input.locale, {
              dateStyle: 'medium',
              timeZone: 'UTC',
            }).format(input.build.time),
    },
  ]
  return { data, rows }
}

/** A path as the server takes it: from "/", nothing after "?" or "#", no white space. */
function pathOnly(path: string): string {
  const bare = path.split(/[?#]/, 1)[0].replace(/\s/g, '')
  return bare.startsWith('/') ? bare : `/${bare}`
}

function side(value: number): number {
  return Number.isFinite(value)
    ? Math.min(Math.max(Math.round(value), 0), MAX_SIDE)
    : 0
}
