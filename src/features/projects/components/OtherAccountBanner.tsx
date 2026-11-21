import { Link } from '@tanstack/react-router'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'

/**
 * Shown when the projects in this browser are in step with another account than the one signed
 * in: nothing is sent or fetched until the user says whose they are.
 */
export function OtherAccountBanner(props: {
  email: string
  onKeep: () => void
}) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-[#fff4d6] px-4 py-3 text-sm"
    >
      <p className="max-w-2xl text-pretty">
        {m.sync_other_account({ email: props.email })}
      </p>
      <div className="flex gap-2">
        <Button size="sm" onClick={props.onKeep}>
          {m.sync_other_account_keep()}
        </Button>
        <Button asChild size="sm" variant="outline">
          <Link to="/account">{m.sync_other_account_leave()}</Link>
        </Button>
      </div>
    </div>
  )
}
