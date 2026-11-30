import { Link } from '@tanstack/react-router'
import { Button } from '#/components/ui/button'
import { photoPath, photosOfRound } from '#/domain'
import { m } from '#/paraglide/messages'

/**
 * The quiz needs an account (the profile is kept there): what it gives, a glimpse of a round, the way
 * to sign in. After signing in the person comes back to the quiz, still with its `next`.
 */
export function QuizSignedOut(props: { next: string | null }) {
  const back =
    props.next === null
      ? '/style'
      : `/style?${new URLSearchParams({ next: props.next }).toString()}`
  return (
    <section className="flex flex-col items-start gap-5">
      <p className="text-muted-foreground max-w-prose">
        {m.style_signed_out_text()}
      </p>
      <div
        className="grid w-full max-w-sm grid-cols-2 gap-2"
        aria-hidden="true"
      >
        {photosOfRound('L1').map((photo) => (
          <img
            key={photo.id}
            src={photoPath(photo.id, 640)}
            alt=""
            width={160}
            height={120}
            className="aspect-[4/3] w-full rounded-md border object-cover"
          />
        ))}
      </div>
      <Button asChild>
        <Link to="/account" search={{ next: back }}>
          {m.style_sign_in()}
        </Link>
      </Button>
    </section>
  )
}
