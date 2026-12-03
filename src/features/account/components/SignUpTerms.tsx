import { Link } from '@tanstack/react-router'
import { m } from '#/paraglide/messages'

const LINK =
  'text-foreground focus-visible:ring-ring rounded-sm underline underline-offset-2 outline-none focus-visible:ring-2'

/**
 * "By creating an account or continuing with Google, you agree to the Terms of use…": no checkbox
 * (owner, 2026-12-03). In "Create account" it sits right above that button; in "Sign in" under
 * "Continue with Google", which creates an account for a new address too. The texts open in a
 * new tab, so the form keeps what was typed.
 */
export function SignUpTerms() {
  return (
    <p className="text-muted-foreground text-xs text-pretty">
      {m.account_legal_before()}{' '}
      <Link to="/terms" target="_blank" rel="noopener" className={LINK}>
        {m.account_legal_terms()}
        <span className="sr-only"> {m.legal_new_tab()}</span>
      </Link>{' '}
      {m.account_legal_between()}{' '}
      <Link to="/privacy" target="_blank" rel="noopener" className={LINK}>
        {m.account_legal_privacy()}
        <span className="sr-only"> {m.legal_new_tab()}</span>
      </Link>
      {m.account_legal_after()}
    </p>
  )
}
