import { Link } from '@tanstack/react-router'
import { Button } from '#/components/ui/button'
import type { ReactNode, Ref } from 'react'

/** A guide's one invitation to sign up, what it says the page's own. */
export function SignUpInvitation(props: {
  ref?: Ref<HTMLDivElement>
  heading: string
  children: ReactNode
}) {
  return (
    <div
      ref={props.ref}
      className="bg-accent flex flex-col items-start gap-3 rounded-xl p-6"
    >
      <h2 className="text-2xl font-semibold tracking-tight">{props.heading}</h2>
      <p>{props.children}</p>
      <Button asChild>
        <Link to="/account" search={{ mode: 'sign-up', next: '/projects/new' }}>
          Založit účet zdarma
        </Link>
      </Button>
      <p className="text-sm">
        Nejdřív se chcete podívat?{' '}
        <Link
          to="/"
          className="text-primary focus-visible:ring-ring rounded-sm underline underline-offset-4 outline-none focus-visible:ring-2"
        >
          Jak moveinly funguje
        </Link>
      </p>
    </div>
  )
}
