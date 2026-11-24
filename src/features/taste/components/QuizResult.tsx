import { Link } from '@tanstack/react-router'
import { Button } from '#/components/ui/button'
import { topMaterials, topPalettes } from '#/domain'
import { m } from '#/paraglide/messages'
import { materialName, paletteName } from '../names'
import { StyleBars } from './StyleBars'
import type { ShownResult } from '../useStyleScreen'

/** The profile: leading styles, colours and materials, whether it is saved, and what next. */
export function QuizResult(props: {
  result: ShownResult
  onRetry: () => void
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

      <div className="flex flex-wrap items-center gap-3">
        <Button asChild>
          <Link to="/projects">{m.style_to_projects()}</Link>
        </Button>
        <Button variant="ghost" onClick={props.onRetake}>
          {m.style_retake()}
        </Button>
      </div>
    </section>
  )
}
