import { leadingStyles, photoById, photoPath } from '#/domain'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import { styleName } from '../names'
import type { TasteAnswers, TasteProfile } from '#/domain'

/** The leading styles as bars with their share, each with a strip of the photos picked in that style. */
export function StyleBars(props: {
  profile: TasteProfile
  answers: TasteAnswers
}) {
  const picked = Object.values(props.answers.picks)
    .flat()
    .map((id) => photoById(id))
  const isCzech = getLocale() === 'cs'
  const styles = leadingStyles(props.profile)
  // Too little was picked to tell: said, and the way to say it by hand is below.
  if (styles.length === 0)
    return <p className="text-pretty">{m.style_not_told()}</p>
  return (
    <ul aria-label={m.style_leading()} className="flex flex-col gap-5">
      {styles.map((style) => {
        const percent = Math.round((props.profile.styles[style] ?? 0) * 100)
        const photos = picked.filter((photo) => photo?.style === style)
        return (
          <li key={style} className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-medium">{styleName(style)}</span>
              <span className="text-muted-foreground text-sm tabular-nums">
                {m.style_score({ percent })}
              </span>
            </div>
            <div
              className="bg-accent h-2 overflow-hidden rounded-full"
              aria-hidden="true"
            >
              <div
                className="bg-primary h-full rounded-full"
                style={{ width: `${percent}%` }}
              />
            </div>
            {photos.length > 0 && (
              <ul aria-label={m.style_picked_photos()} className="flex gap-2">
                {photos.map(
                  (photo) =>
                    photo && (
                      <li key={photo.id}>
                        <img
                          src={photoPath(photo.id, 640)}
                          alt={isCzech ? photo.alt.cs : photo.alt.en}
                          width={96}
                          height={72}
                          loading="lazy"
                          className="aspect-[4/3] w-24 rounded-sm border object-cover"
                        />
                      </li>
                    ),
                )}
              </ul>
            )}
          </li>
        )
      })}
    </ul>
  )
}
