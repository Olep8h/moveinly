import { PRODUCT } from '../product/content'
import { formatCrowns } from '../text/format'
import { message } from '../text/messages'
import { COLORS } from '../theme'
import { Card } from './Card'
import { ProductPicture } from './ProductPicture'
import type { Locale } from '../text/messages'

/**
 * The app's "Add a product" dialog: a shop link typed into the field, "Read from the page"
 * pressed, and the product filled in from the page (name, shop, size, price).
 */
export function ProductDialog(props: {
  locale: Locale
  /** How many characters of the link are typed. */
  typed: number
  /** The button is being pressed, 0 to 1 and back. */
  press: number
  /** The product's rows coming in, 0 to 1. */
  filled: number
  cursorOn: boolean
}) {
  const t = (key: Parameters<typeof message>[1]) => message(props.locale, key)
  const url = t('product_url')
  const [width, depth, height] = PRODUCT.size
  const row = (index: number) => {
    const shown = Math.min(1, Math.max(0, props.filled * 3 - index * 0.5))
    return { opacity: shown, translate: `0 ${(1 - shown) * 16}px` }
  }
  return (
    <Card floating style={{ padding: 40, width: 822 }}>
      <div style={{ fontSize: 40, fontWeight: 700, letterSpacing: '-0.02em' }}>
        {t('product_title')}
      </div>
      <div
        style={{
          marginTop: 26,
          fontSize: 26,
          fontWeight: 500,
          color: COLORS.body,
        }}
      >
        {t('product_field_url')}
      </div>
      <div
        style={{
          marginTop: 12,
          height: 76,
          borderRadius: 16,
          border: `2px solid ${props.typed > 0 ? COLORS.accent : 'rgba(0,0,0,0.16)'}`,
          display: 'flex',
          alignItems: 'center',
          padding: '0 22px',
          fontSize: 27,
          whiteSpace: 'nowrap',
          overflow: 'hidden',
        }}
      >
        {url.slice(0, props.typed)}
        <span
          style={{
            display: 'inline-block',
            width: 3,
            height: 34,
            marginLeft: 2,
            backgroundColor: COLORS.ink,
            opacity: props.cursorOn ? 1 : 0,
          }}
        />
      </div>
      <div
        style={{
          marginTop: 20,
          display: 'inline-block',
          padding: '16px 30px',
          borderRadius: 16,
          backgroundColor: COLORS.accent,
          color: '#ffffff',
          fontSize: 28,
          fontWeight: 600,
          scale: String(1 - 0.05 * props.press),
        }}
      >
        {t('product_lookup')}
      </div>
      <div
        style={{
          marginTop: 30,
          display: 'flex',
          gap: 28,
          alignItems: 'center',
          ...row(0),
        }}
      >
        <ProductPicture width={200} height={144} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ fontSize: 36, fontWeight: 700 }}>
            {t('product_name')}
          </div>
          <div style={{ fontSize: 24, color: COLORS.body }}>
            {t('product_shop')}
          </div>
          <div style={{ fontSize: 26, color: COLORS.body, ...row(1) }}>
            {t('product_size_label')}: {width} × {depth} × {height}
          </div>
          <div style={{ fontSize: 40, fontWeight: 700, ...row(2) }}>
            {formatCrowns(PRODUCT.price, props.locale)}
          </div>
        </div>
      </div>
      <div
        style={{
          marginTop: 22,
          fontSize: 24,
          color: COLORS.accent,
          fontWeight: 500,
          ...row(3),
        }}
      >
        {t('product_found')}
      </div>
    </Card>
  )
}
