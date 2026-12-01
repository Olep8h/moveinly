import { useRef } from 'react'
import { Button } from '#/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '#/components/ui/dialog'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { timeAgo } from '../timeAgo'
import { ProjectSummary } from './ProjectSummary'
import type { MoveProjects } from '../useMoveProjects'

/**
 * "Move these projects into your account?": projects made in this browser without an account,
 * each with its plan, its last change and a tick (all ticked at first). "Move" has the first focus.
 */
export function MoveProjectsDialog({ move }: { move: MoveProjects }) {
  const moveRef = useRef<HTMLButtonElement>(null)
  const locale = getLocale()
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
      <DialogContent
        closeLabel={m.projects_move_not_now()}
        className="sm:max-w-[480px]"
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          moveRef.current?.focus()
        }}
      >
        <DialogTitle className="pr-6">{m.projects_move_title()}</DialogTitle>
        <p className="text-muted-foreground text-sm text-pretty">
          {m.projects_move_text()}
        </p>
        <ul className="flex max-h-72 flex-col gap-2 overflow-y-auto">
          {move.projects.map((project) => (
            <li key={project.id}>
              <label className="has-checked:border-primary/35 hover:bg-accent/50 flex cursor-pointer items-center gap-3 rounded-lg border p-2.5">
                <input
                  type="checkbox"
                  className="accent-primary size-5 flex-none"
                  checked={move.isTicked(project.id)}
                  onChange={() => move.toggle(project.id)}
                />
                <ProjectSummary
                  project={project}
                  note={m.projects_move_changed({
                    when: timeAgo(project.updatedAt, move.readAt, locale),
                  })}
                />
              </label>
            </li>
          ))}
        </ul>
        <div className="mt-1 flex flex-wrap justify-end gap-2">
          <Button
            variant="outline"
            className="bg-card h-11 px-4.5 text-[15px] shadow-none"
            disabled={move.isBusy}
            onClick={move.notNow}
          >
            {m.projects_move_not_now()}
          </Button>
          <Button
            ref={moveRef}
            className="h-11 px-4.5 text-[15px] font-semibold"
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
