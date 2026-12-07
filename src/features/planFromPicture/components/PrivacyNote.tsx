import { Link } from '@tanstack/react-router'
import { ShieldCheck } from 'lucide-react'
import { m } from '#/paraglide/messages'

/** What happens to the picture, right beside the one button that sends it. */
export function PrivacyNote(props: { id: string }) {
  return (
    <p
      id={props.id}
      className="text-muted-foreground flex items-start gap-2 text-xs text-pretty"
    >
      <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <span>
        {m.picture_privacy_note()}{' '}
        <Link
          to="/privacy"
          className="text-primary underline-offset-2 hover:underline"
        >
          {m.picture_privacy_link()}
        </Link>
      </span>
    </p>
  )
}
