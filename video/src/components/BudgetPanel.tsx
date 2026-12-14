import { LIVING_BUDGET, LIVING_LIST, listTotal } from '../product/content'
import { countedTo, formatCrowns } from '../text/format'
import { message } from '../text/messages'
import { COLORS } from '../theme'
import { Card } from './Card'
import type { Locale } from '../text/messages'

const TRACK = 742

/**
 * The living room's budget, as the home page shows it: the chosen products with their prices,
 * the sum counting up and the bar filling (the `settle` spring).
 */
export function BudgetPanel(props: {
  locale: Locale
  /** Per row of the list, 0 to 1. */
  rows: number[]
  /** The sum and the bar, 0 to 1 (a spring). */
  filled: number
}) {
  const t = (key: Parameters<typeof message>[1]) => message(props.locale, key)
  const total = listTotal()
  const spent = countedTo(total, props.filled, 100)
  return (
    <Card floating style={{ padding: 40, width: 822 }}>
      <div style={{ fontSize: 34, fontWeight: 700, letterSpacing: '-0.01em' }}>
        {t('budget_title')}
      </div>
      <div style={{ marginTop: 18 }}>
        {LIVING_LIST.map((entry, index) => {
          const shown = props.rows[index] ?? 0
          return (
            <div
              key={entry.name}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                padding: '11px 0',
                borderBottom: `2px solid ${COLORS.hairline}`,
                fontSize: 28,
                opacity: shown,
                translate: `${(1 - shown) * 30}px 0`,
              }}
            >
              <span style={{ color: COLORS.body }}>{t(entry.name)}</span>
              <span style={{ fontWeight: 600 }}>
                {formatCrowns(entry.price, props.locale)}
              </span>
            </div>
          )
        })}
      </div>
      <div
        style={{
          marginTop: 22,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'baseline',
        }}
      >
        <span style={{ fontSize: 28, fontWeight: 600, color: COLORS.body }}>
          {t('budget_total')}
        </span>
        <span style={{ fontSize: 40, fontWeight: 700 }}>
          {formatCrowns(spent, props.locale)}{' '}
          <span style={{ fontSize: 28, fontWeight: 500, color: COLORS.body }}>
            {t('budget_of')} {formatCrowns(LIVING_BUDGET, props.locale)}
          </span>
        </span>
      </div>
      <div
        style={{
          marginTop: 18,
          width: TRACK,
          height: 18,
          borderRadius: 9,
          backgroundColor: 'rgba(0,0,0,0.08)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            width: TRACK * (total / LIVING_BUDGET),
            height: 18,
            borderRadius: 9,
            backgroundColor: COLORS.accent,
            scale: `${Math.max(0, props.filled)} 1`,
            transformOrigin: 'left center',
          }}
        />
      </div>
    </Card>
  )
}
