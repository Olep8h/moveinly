import { message } from '../text/messages'
import { COLORS } from '../theme'
import { VerdictIcon } from './VerdictIcon'
import type { Locale } from '../text/messages'

const STEPS = [
  'picture_step_picture',
  'picture_step_prepare',
  'picture_step_read',
  'picture_step_check',
] as const

/** The guided page's four steps (Picture, Prepare, Read, Check) with the current one in blue. */
export function StepBar(props: { locale: Locale; current: number }) {
  return (
    <div
      style={{
        display: 'flex',
        gap: 10,
        alignItems: 'center',
        flexWrap: 'nowrap',
      }}
    >
      {STEPS.map((key, index) => {
        const done = index < props.current
        const current = index === props.current
        return (
          <div
            key={key}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '10px 16px',
              borderRadius: 999,
              fontSize: 24,
              fontWeight: 600,
              whiteSpace: 'nowrap',
              backgroundColor: current
                ? COLORS.accent
                : done
                  ? COLORS.accentTint
                  : COLORS.card,
              color: current ? '#ffffff' : done ? COLORS.accent : COLORS.body,
              border: `2px solid ${current ? COLORS.accent : COLORS.hairline}`,
            }}
          >
            {done ? <VerdictIcon fits size={22} /> : <span>{index + 1}</span>}
            {message(props.locale, key)}
          </div>
        )
      })}
    </div>
  )
}
