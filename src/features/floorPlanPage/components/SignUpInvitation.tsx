import { Link } from '@tanstack/react-router'
import { Button } from '#/components/ui/button'
import type { Ref } from 'react'

/** The page's one invitation to sign up. */
export function SignUpInvitation(props: { ref?: Ref<HTMLDivElement> }) {
  return (
    <div
      ref={props.ref}
      className="bg-accent flex flex-col items-start gap-3 rounded-xl p-6"
    >
      <h2 className="text-2xl font-semibold tracking-tight">
        Nakreslete si svůj byt
      </h2>
      <p>
        Stačí plocha ze smlouvy. Zbytek doplníte, až budete mít klíče
        a&nbsp;metr.
      </p>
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
