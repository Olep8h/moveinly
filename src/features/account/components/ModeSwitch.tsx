import { m } from '#/paraglide/messages'
import type { SignInMode } from '../useSignInForm'

/** The choice between signing in and creating an account. */
export function ModeSwitch(props: {
  mode: SignInMode
  onChange: (mode: SignInMode) => void
}) {
  return (
    <div
      role="group"
      aria-label={m.account_mode_label()}
      className="bg-muted grid grid-cols-2 gap-0.5 rounded-md p-0.5"
    >
      {(
        [
          ['sign-in', m.account_sign_in()],
          ['sign-up', m.account_sign_up()],
        ] as const
      ).map(([value, label]) => (
        <button
          key={value}
          type="button"
          aria-pressed={props.mode === value}
          className="aria-pressed:bg-card focus-visible:ring-ring text-muted-foreground aria-pressed:text-foreground rounded-sm px-2 py-1.5 text-sm outline-none focus-visible:ring-2 aria-pressed:shadow-xs"
          onClick={() => props.onChange(value)}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
