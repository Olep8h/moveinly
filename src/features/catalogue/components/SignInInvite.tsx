import { useEffect } from 'react'
import { Link } from '@tanstack/react-router'
import { noteStep } from '#/features/events/track'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'

/** The catalogue needs an account: what it gives, and the way to sign in and come back here. */
export function SignInInvite(props: {
  next: string
  /** What signing in gives here; the panel's sentence when absent. */
  text?: string
}) {
  useEffect(() => noteStep('welcome_viewed', 'catalog'), [])
  return (
    <section className="flex flex-col items-start gap-3 px-2 py-4">
      <p className="text-muted-foreground text-sm text-pretty">
        {props.text ?? m.catalogue_sign_in_text()}
      </p>
      <Button asChild size="sm">
        <Link to="/account" search={{ next: props.next }}>
          {m.catalogue_sign_in()}
        </Link>
      </Button>
    </section>
  )
}
