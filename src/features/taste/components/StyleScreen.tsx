import { SiteHeader } from '#/components/layout/SiteHeader'
import { ProjectsLink } from '#/components/layout/ProjectsLink'
import { LocaleSwitcher } from '#/components/layout/LocaleSwitcher'
import { FeedbackButton } from '#/features/feedback/components/FeedbackButton'
import { Button } from '#/components/ui/button'
import { AccountLink } from '#/features/account/components/AccountLink'
import { m } from '#/paraglide/messages'
import { useStyleScreen } from '../useStyleScreen'
import { ErrorState } from '#/components/states/ErrorState'
import { QuizIntro } from './QuizIntro'
import { QuizResult } from './QuizResult'
import { QuizStepScreen } from './QuizStepScreen'
import { StyleSkeleton } from './StyleSkeleton'

/**
 * The style quiz, open to everyone: the intro, a step, or the profile. Browser only (it reads the session).
 * `next` is where the person goes on to afterwards (already checked by `safeNextPath`).
 */
export function StyleScreen(props: {
  next: string | null
  /** The first round's picks made on a guide page: the quiz opens on the second round. */
  firstRound?: string[] | null
}) {
  const screen = useStyleScreen(props.firstRound ?? null)
  const { view, quiz } = screen
  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col px-6">
      <SiteHeader
        nav={<ProjectsLink />}
        tools={
          <>
            <AccountLink />
            <FeedbackButton />
            <LocaleSwitcher />
          </>
        }
      />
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
        {view.kind === 'loading' && <StyleSkeleton />}
        {view.kind === 'error' &&
          (view.reason === 'other-user' ? (
            <ErrorState message={m.style_other_user()}>
              <Button variant="secondary" size="sm" onClick={screen.reload}>
                {m.style_reload()}
              </Button>
            </ErrorState>
          ) : (
            <ErrorState
              message={m.style_load_failed()}
              onRetry={screen.refetch}
            />
          ))}
        {view.kind === 'intro' && <QuizIntro onStart={screen.start} />}
        {view.kind === 'round' && (
          <QuizStepScreen
            run={quiz.run}
            refusedPick={quiz.refusedPick}
            isSaving={screen.isSaving}
            onToggle={quiz.toggle}
            onBack={quiz.back}
            onNext={quiz.next}
            onNone={quiz.none}
          />
        )}
        {view.kind === 'result' && (
          <QuizResult
            result={view.result}
            next={props.next}
            onRetry={screen.retrySave}
            onRetake={screen.retake}
            onReload={screen.reload}
            onCorrect={screen.correct}
          />
        )}
      </main>
    </div>
  )
}
