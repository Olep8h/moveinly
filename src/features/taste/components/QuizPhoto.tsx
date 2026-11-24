import { getLocale } from '#/paraglide/runtime'
import { photoById, photoPath } from '#/domain'

/** In a two-column grid no wider than the page (768px), a photo is at most about 370px wide. */
const SIZES = '(min-width: 640px) 370px, 100vw'

/** One photo of a round: a real checkbox whose label is the picture and its description. */
export function QuizPhoto(props: {
  photoId: string
  isPicked: boolean
  onToggle: () => void
}) {
  const photo = photoById(props.photoId)
  if (!photo) return null
  const alt = getLocale() === 'cs' ? photo.alt.cs : photo.alt.en
  return (
    <label className="bg-card has-[:checked]:ring-primary has-[:focus-visible]:outline-ring relative block cursor-pointer overflow-hidden rounded-xl border has-[:checked]:ring-[3px] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2">
      <img
        src={photoPath(photo.id, 640)}
        srcSet={`${photoPath(photo.id, 640)} 640w, ${photoPath(photo.id, 1280)} 1280w`}
        sizes={SIZES}
        width={640}
        height={480}
        alt={alt}
        decoding="async"
        className="aspect-[4/3] w-full object-cover"
      />
      <input
        type="checkbox"
        checked={props.isPicked}
        onChange={props.onToggle}
        className="accent-primary absolute top-3 right-3 size-5 cursor-pointer"
      />
    </label>
  )
}
