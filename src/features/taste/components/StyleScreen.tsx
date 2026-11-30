import { Link } from '@tanstack/react-router'
import { LocaleSwitcher } from '#/components/layout/LocaleSwitcher'
import { Button } from '#/components/ui/button'
import { AccountLink } from '#/features/account/components/AccountLink'
import { m } from '#/paraglide/messages'
import { useStyleScreen } from '../useStyleScreen'
import { QuizIntro } from './QuizIntro'
import { QuizResult } from './QuizResult'
import { QuizRound } from './QuizRound'

/**
 * The style quiz, open to everyone: the intro, a round, or the profile. Browser only (it reads the session).
 * `next` is where the person goes on to afterwards (already checked by `safeNextPath`).
 */
export function StyleScreen(props: { next: string | null }) {
  const screen = useStyleScreen()
  const { view, quiz } = screen
  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col px-6">
      <header className="flex items-center justify-between py-5">
        <Link
          to="/"
          className="focus-visible:ring-ring rounded-sm text-lg font-semibold tracking-tight outline-none focus-visible:ring-2"
        >
          {m.app_name()}
        </Link>
        <div className="flex items-center gap-3">
          <AccountLink />
          <LocaleSwitcher />
        </div>
      </header>
      <main className="flex flex-1 flex-col gap-6 pt-6 pb-16">
        <h1
          ref={screen.headingRef}
          tabIndex={-1}
          className="text-3xl font-semibold tracking-tight outline-none"
        >
          {m.style_title()}
        </h1>
        {screen.isKeptTasteWaiting && (
          <p role="status" className="text-muted-foreground text-sm">
            {m.style_kept_not_saved()}
          </p>
        )}
        {view.kind === 'loading' && (
          <p role="status" className="text-muted-foreground text-sm">
            {m.style_loading()}
          </p>
        )}
        {view.kind === 'error' && (
          <div role="alert" className="flex flex-col items-start gap-3">
            <p className="text-destructive text-sm">
              {view.reason === 'other-user'
                ? m.style_other_user()
                : m.style_load_failed()}
            </p>
            {view.reason === 'other-user' ? (
              <Button variant="secondary" onClick={screen.reload}>
                {m.style_reload()}
              </Button>
            ) : (
              <Button variant="secondary" onClick={screen.refetch}>
                {m.style_try_again()}
              </Button>
            )}
          </div>
        )}
        {view.kind === 'intro' && <QuizIntro onStart={screen.start} />}
        {view.kind === 'round' && (
          <QuizRound
            run={quiz.run}
            refusedPick={quiz.refusedPick}
            isSaving={screen.isSaving}
            onToggle={quiz.toggle}
            onBack={quiz.back}
            onNext={quiz.next}
            onFinish={screen.finish}
          />
        )}
        {view.kind === 'result' && (
          <QuizResult
            result={view.result}
            next={props.next}
            onRetry={screen.retrySave}
            onRetake={screen.retake}
            onReload={screen.reload}
          />
        )}
      </main>
    </div>
  )
}
