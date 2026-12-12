import { message } from '../text/messages'
import { COLORS } from '../theme'
import { Card } from './Card'
import { SheetPicture } from './SheetPicture'
import { StepBar } from './StepBar'
import { SHEET_CROP } from '../plan/sheet'
import type { Locale } from '../text/messages'

const THUMB_WIDTH = 300
const THUMB_HEIGHT = Math.round(
  (THUMB_WIDTH * (SHEET_CROP.maxY - SHEET_CROP.minY)) /
    (SHEET_CROP.maxX - SHEET_CROP.minX),
)

/**
 * The guided page while it reads: the prepared picture with a sweep over it, the app's progress
 * lines (rooms and doors found, checking the draft), and a plain note that the video is sped up.
 */
export function ReadingCard(props: {
  locale: Locale
  /** Where the sweep is over the picture, 0 to 1. */
  sweep: number
  rooms: number
  openings: number
  /** Each progress line, 0 to 1. */
  lines: [number, number, number]
}) {
  const t = (
    key: Parameters<typeof message>[1],
    values?: Record<string, number>,
  ) => message(props.locale, key, values)
  const line = (shown: number) => ({
    opacity: shown,
    translate: `0 ${(1 - shown) * 14}px`,
    fontSize: 26,
    fontWeight: 500,
    whiteSpace: 'nowrap' as const,
    display: 'flex',
    gap: 12,
    alignItems: 'center',
  })
  const dot = (done: boolean) => (
    <span
      style={{
        width: 16,
        height: 16,
        borderRadius: 8,
        flexShrink: 0,
        backgroundColor: done ? COLORS.accent : 'transparent',
        border: `3px solid ${COLORS.accent}`,
      }}
    />
  )
  return (
    <Card floating style={{ padding: 40, width: 822 }}>
      <StepBar locale={props.locale} current={2} />
      <div
        style={{
          marginTop: 28,
          display: 'flex',
          alignItems: 'center',
          gap: 16,
        }}
      >
        <span
          style={{ fontSize: 42, fontWeight: 700, letterSpacing: '-0.02em' }}
        >
          {t('picture_reading_title')}
        </span>
        <span
          style={{
            fontSize: 22,
            fontWeight: 600,
            color: COLORS.accent,
            backgroundColor: COLORS.accentTint,
            padding: '6px 14px',
            borderRadius: 999,
          }}
        >
          {t('picture_beta')}
        </span>
      </div>
      <div style={{ marginTop: 28, display: 'flex', gap: 30 }}>
        <div
          style={{
            position: 'relative',
            width: THUMB_WIDTH,
            height: THUMB_HEIGHT,
            borderRadius: 12,
            overflow: 'hidden',
            border: `2px solid ${COLORS.hairline}`,
          }}
        >
          <SheetPicture
            locale={props.locale}
            area={SHEET_CROP}
            width={THUMB_WIDTH}
            height={THUMB_HEIGHT}
          />
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: props.sweep * THUMB_HEIGHT - 60,
              height: 60,
              background:
                'linear-gradient(to bottom, rgba(0,102,192,0), rgba(0,102,192,0.28))',
              borderBottom: `3px solid ${COLORS.accent}`,
            }}
          />
        </div>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 26,
            paddingTop: 8,
          }}
        >
          <div style={line(props.lines[0])}>
            {dot(props.lines[1] > 0)}
            {t('picture_rooms_found', { count: props.rooms })}
          </div>
          <div style={line(props.lines[1])}>
            {dot(props.lines[2] > 0)}
            {t('picture_openings_found', { count: props.openings })}
          </div>
          <div style={line(props.lines[2])}>
            {dot(false)}
            {t('picture_checking')}
          </div>
        </div>
      </div>
      <div style={{ marginTop: 26, fontSize: 22, color: COLORS.body }}>
        {t('picture_sped_up')}
      </div>
    </Card>
  )
}
