import { Link, useRouterState } from '@tanstack/react-router'
import { LocaleSwitcher } from '#/components/layout/LocaleSwitcher'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { WelcomeSteps } from './WelcomeSteps'

/**
 * What `/projects`, a project's page and `/editor` show to nobody: projects live in an account,
 * and the six steps in small. Every way out comes back here (`next`).
 */
export function SignedOutWelcome() {
  const here = useRouterState({ select: (state) => state.location.href })
  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col px-6">
      <header className="flex items-center justify-between gap-4 py-5">
        <Link
          to="/"
          className="focus-visible:ring-ring rounded-sm text-lg font-semibold tracking-tight outline-none focus-visible:ring-2"
        >
          {m.app_name()}
        </Link>
        <div className="flex items-center gap-3">
          <Link
            to="/catalog"
            className="text-muted-foreground hover:text-foreground focus-visible:ring-ring rounded-sm text-sm outline-none focus-visible:ring-2"
          >
            {m.catalog_link()}
          </Link>
          <LocaleSwitcher />
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-[760px] flex-1 flex-col items-center gap-8 pt-12 pb-20 text-center">
        <div className="flex flex-col items-center gap-3">
          <h1 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
            {m.welcome_title()}
          </h1>
          <p className="text-muted-foreground text-pretty">
            {m.welcome_text()}
          </p>
        </div>
        <WelcomeSteps />
        <div className="flex w-full max-w-[360px] flex-col gap-3">
          <Button asChild size="lg" className="h-12 text-base">
            <Link to="/account" search={{ next: here, mode: 'sign-up' }}>
              {m.welcome_create_account()}
            </Link>
          </Button>
          <Button
            asChild
            size="lg"
            variant="secondary"
            className="text-foreground h-12 text-base"
          >
            <Link to="/account" search={{ next: here }}>
              {m.welcome_sign_in()}
            </Link>
          </Button>
          <Button asChild variant="link">
            <Link to="/style" search={{ next: here }}>
              {m.welcome_quiz()}
            </Link>
          </Button>
        </div>
      </main>
    </div>
  )
}
