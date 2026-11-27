import { describe, expect, it } from 'vitest'
import { firstUnlabelled, labelSchema, withAnswer } from './labels'
import type { Label } from './labels'

const label = (id: string, extra: Partial<Label> = {}): Label => ({
  id,
  styles: ['japandi'],
  cannotTell: false,
  palette: 'light',
  ...extra,
})
const sample = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id }))

describe('labels', () => {
  it('an answer replaces an earlier answer for the same product', () => {
    const labels = withAnswer(
      [label('a'), label('b')],
      label('a', { styles: ['boho'] }),
    )
    expect(labels).toEqual([label('a', { styles: ['boho'] }), label('b')])
  })

  it('at most two styles, and none with "cannot tell"', () => {
    expect(
      labelSchema.safeParse(label('a', { styles: ['boho', 'rustic'] })).success,
    ).toBe(true)
    expect(
      labelSchema.safeParse(
        label('a', { styles: ['boho', 'rustic', 'classic'] }),
      ).success,
    ).toBe(false)
    expect(
      labelSchema.safeParse(label('a', { styles: ['boho', 'boho'] })).success,
    ).toBe(false)
    expect(
      labelSchema.safeParse(label('a', { cannotTell: true })).success,
    ).toBe(false)
    expect(
      labelSchema.safeParse(label('a', { styles: [], cannotTell: true }))
        .success,
    ).toBe(true)
    expect(labelSchema.safeParse(label('a', { styles: [] })).success).toBe(
      false,
    )
  })

  it('opens at the first product without an answer', () => {
    expect(firstUnlabelled(sample, [label('a'), label('b')])).toBe(2)
    expect(firstUnlabelled(sample, [label('b')])).toBe(0)
    expect(
      firstUnlabelled(
        sample,
        sample.map(({ id }) => label(id)),
      ),
    ).toBe(5)
  })
})
