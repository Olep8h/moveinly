// The owner's answers on the labelling page: one or two styles, or "cannot tell", and a palette.
// Kept in data/b6/labels.json, written after every answer, so labelling can stop and go on.
import { z } from 'zod'
import { PALETTE_IDS, STYLE_IDS } from '#/domain'

export const labelSchema = z
  .strictObject({
    id: z.string().min(1).max(200),
    styles: z.array(z.enum(STYLE_IDS)).max(2),
    cannotTell: z.boolean(),
    palette: z.enum(PALETTE_IDS).nullable(),
  })
  .refine((label) => new Set(label.styles).size === label.styles.length, {
    message: 'a style twice',
  })
  .refine(
    (label) =>
      label.cannotTell ? label.styles.length === 0 : label.styles.length > 0,
    {
      message: 'one or two styles, or "cannot tell"',
    },
  )
export type Label = z.output<typeof labelSchema>

/** The labels with this answer in place of any earlier one for the same product. */
export function withAnswer(labels: Label[], answer: Label): Label[] {
  const index = labels.findIndex((label) => label.id === answer.id)
  if (index < 0) return [...labels, answer]
  return labels.map((label, at) => (at === index ? answer : label))
}

/** Where labelling goes on: the first product of the sample without an answer. */
export function firstUnlabelled(
  sample: ReadonlyArray<{ id: string }>,
  labels: Label[],
): number {
  const done = new Set(labels.map((label) => label.id))
  const index = sample.findIndex((item) => !done.has(item.id))
  return index < 0 ? sample.length : index
}
