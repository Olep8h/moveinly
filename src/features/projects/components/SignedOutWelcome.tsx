import { Link, useRouterState } from '@tanstack/react-router'
import { LocaleSwitcher } from '#/components/layout/LocaleSwitcher'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'

/**
 * What `/projects`, a project's page and `/editor` show to nobody: projects live in an account.
 * Every way out comes back here (`next`). Plain for now; part 2 of the design gives it its look.
 */
export function SignedOutWelcome() {
  const here = useRouterState({ select: (state) => state.location.href })
  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col px-6">
      <header className="flex items-center justify-between py-5">
        <Link
          to="/"
          className="focus-visible:ring-ring rounded-sm text-lg font-semibold tracking-tight outline-none focus-visible:ring-2"
        >
          {m.app_name()}
        </Link>
        <LocaleSwitcher />
      </header>
      <main className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center gap-4 pb-16 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">
          {m.welcome_title()}
        </h1>
        <p className="text-muted-foreground text-pretty">{m.welcome_text()}</p>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          <Button asChild>
            <Link to="/account" search={{ next: here }}>
              {m.welcome_create_account()}
            </Link>
          </Button>
          <Button asChild variant="secondary">
            <Link to="/account" search={{ next: here }}>
              {m.welcome_sign_in()}
            </Link>
          </Button>
        </div>
        <Button asChild variant="link">
          <Link to="/style" search={{ next: here }}>
            {m.welcome_quiz()}
          </Link>
        </Button>
      </main>
    </div>
  )
}
