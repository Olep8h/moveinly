import { useEffect } from 'react'
import { SiteHeader } from '#/components/layout/SiteHeader'
import { Link, useRouterState } from '@tanstack/react-router'
import { LocaleSwitcher } from '#/components/layout/LocaleSwitcher'
import { noteStep } from '#/features/events/track'
import { FeedbackButton } from '#/features/feedback/components/FeedbackButton'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { WelcomeSteps } from './WelcomeSteps'

/**
 * What `/projects`, a project's page and `/editor` show to nobody: projects live in an account,
 * and the six steps in small. Every way out comes back here (`next`). Its buttons are the app's
 * ordinary ones (36 px, as on the home page): the main one stands out by its colour, not its size.
 */
export function SignedOutWelcome() {
  const here = useRouterState({ select: (state) => state.location.href })
  const page = here.includes('/editor') ? 'editor' : 'projects'
  useEffect(() => noteStep('welcome_viewed', page), [page])
  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col px-6">
      <SiteHeader
        nav={
          <Link
            to="/catalog"
            className="text-muted-foreground hover:text-foreground focus-visible:ring-ring rounded-sm text-sm outline-none focus-visible:ring-2"
          >
            {m.catalog_link()}
          </Link>
        }
        tools={
          <>
            <FeedbackButton />
            <LocaleSwitcher />
          </>
        }
      />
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
          <Button asChild>
            <Link
              to="/account"
              search={{ next: here, mode: 'sign-up' }}
              onClick={() => noteStep('project_start_clicked', 'welcome')}
            >
              {m.welcome_create_account()}
            </Link>
          </Button>
          <Button asChild variant="secondary" className="text-foreground">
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
