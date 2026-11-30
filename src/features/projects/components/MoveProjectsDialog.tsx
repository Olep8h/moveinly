import { Button } from '#/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '#/components/ui/dialog'
import { m } from '#/paraglide/messages'
import { PlanThumbnail } from './PlanThumbnail'
import type { MoveProjects } from '../useMoveProjects'

/**
 * "Move these projects into your account?": projects made in this browser without an account,
 * each with a tick (all ticked at first). Plain for now; part 2 of the design gives it its look.
 */
export function MoveProjectsDialog({ move }: { move: MoveProjects }) {
  const ticked = move.projects
    .map((project) => project.id)
    .filter((id) => move.isTicked(id))
  return (
    <Dialog
      open={move.isOpen}
      onOpenChange={(isOpen) => {
        if (!isOpen) move.notNow()
      }}
    >
      <DialogContent closeLabel={m.projects_move_not_now()}>
        <DialogTitle>{m.projects_move_title()}</DialogTitle>
        <p className="text-muted-foreground text-sm text-pretty">
          {m.projects_move_text()}
        </p>
        <ul className="flex max-h-72 flex-col gap-1 overflow-y-auto">
          {move.projects.map((project) => (
            <li key={project.id}>
              <label className="hover:bg-accent flex items-center gap-3 rounded-lg px-2 py-1.5 text-sm">
                <input
                  type="checkbox"
                  checked={move.isTicked(project.id)}
                  onChange={() => move.toggle(project.id)}
                />
                {project.plan && (
                  <PlanThumbnail plan={project.plan} className="size-10" />
                )}
                <span className="flex-1 truncate">{project.name}</span>
              </label>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            variant="secondary"
            disabled={move.isBusy}
            onClick={move.notNow}
          >
            {m.projects_move_not_now()}
          </Button>
          <Button
            disabled={move.isBusy || ticked.length === 0}
            onClick={() => void move.move(ticked)}
          >
            {m.projects_move_confirm({ count: ticked.length })}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
