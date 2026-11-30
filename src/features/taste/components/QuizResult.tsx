import { Link } from '@tanstack/react-router'
import { Button } from '#/components/ui/button'
import { topMaterials, topPalettes } from '#/domain'
import { m } from '#/paraglide/messages'
import { materialName, paletteName } from '../names'
import { quizNext } from '../quizNext'
import { QuizKeepResult } from './QuizKeepResult'
import { StyleBars } from './StyleBars'
import type { ShownResult } from '../useStyleScreen'

/** The profile: leading styles, colours and materials, whether it is saved (or how to keep it), and what next. */
export function QuizResult(props: {
  result: ShownResult
  /** Where to go on to (a path of this app); the projects when null. */
  next: string | null
  onRetry: () => void
  /** The way to keep a result taken signed out was chosen. */
  onClaim: () => void
  onRetake: () => void
  onReload: () => void
}) {
  const { profile, answers, save } = props.result
  const palettes = topPalettes(profile, 2).map(paletteName).join(', ')
  const materials = topMaterials(profile, 3).map(materialName).join(', ')
  return (
    <section className="flex flex-col gap-6">
      <StyleBars profile={profile} answers={answers} />
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
        <dt className="text-muted-foreground">{m.style_palettes()}</dt>
        <dd>{palettes}</dd>
        <dt className="text-muted-foreground">{m.style_materials()}</dt>
        <dd>{materials}</dd>
      </dl>
      <p className="text-muted-foreground text-sm">{m.style_result_note()}</p>

      {save === 'saving' && (
        <p role="status" className="text-muted-foreground text-sm">
          {m.style_saving()}
        </p>
      )}
      {save === 'failed' && (
        <div role="alert" className="flex items-center gap-3 text-sm">
          <span className="text-destructive">{m.style_not_saved()}</span>
          <Button variant="secondary" size="sm" onClick={props.onRetry}>
            {m.style_try_again()}
          </Button>
        </div>
      )}
      {save === 'other-user' && (
        <div role="alert" className="flex flex-col items-start gap-3 text-sm">
          <span className="text-destructive">{m.style_other_user()}</span>
          <Button variant="secondary" size="sm" onClick={props.onReload}>
            {m.style_reload()}
          </Button>
        </div>
      )}

      {save === 'signed-out' && (
        <QuizKeepResult next={props.next} onClaim={props.onClaim} />
      )}

      <div className="flex flex-wrap items-center gap-3">
        {/* Signed out, what follows needs an account: the way to it is above. */}
        {save !== 'signed-out' && (
          <Button asChild>
            {props.next === null ? (
              <Link to="/projects">{m.style_to_projects()}</Link>
            ) : (
              // `next` is a whole path with its search: the router takes `href` over `to` (which typing needs).
              <Link to="." href={quizNext({ next: props.next })}>
                {m.style_continue()}
              </Link>
            )}
          </Button>
        )}
        <Button variant="ghost" onClick={props.onRetake}>
          {m.style_retake()}
        </Button>
      </div>
    </section>
  )
}
