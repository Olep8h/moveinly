import { TASTE_STYLE_IDS } from '#/domain'
import { m } from '#/paraglide/messages'
import { StyleCorrection } from './StyleCorrection'
import type { TasteAnswersV2, TasteProfile, TasteStyleId } from '#/domain'

/** Every style with "Less" and "More", so that a person can put the result right. */
export function ResultCorrections(props: {
  answers: TasteAnswersV2
  profile: TasteProfile
  onCorrect: (style: TasteStyleId, by: 1 | -1) => void
}) {
  return (
    <section
      aria-labelledby="style-correct"
      className="bg-card flex flex-col gap-3 rounded-xl border p-5"
    >
      <div className="flex flex-col gap-1">
        <h2 id="style-correct" className="font-semibold">
          {m.style_correct_heading()}
        </h2>
        <p className="text-muted-foreground text-sm">
          {m.style_correct_text()}
        </p>
      </div>
      <ul className="grid gap-x-8 gap-y-1 sm:grid-cols-2">
        {TASTE_STYLE_IDS.map((style) => (
          <StyleCorrection
            key={style}
            style={style}
            score={props.profile.styles[style] ?? 0}
            level={props.answers.adjustments[style] ?? 0}
            onCorrect={(by) => props.onCorrect(style, by)}
          />
        ))}
      </ul>
    </section>
  )
}
