import { Plus } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '#/components/ui/dialog'
import { m } from '#/paraglide/messages'
import { useChooseProject } from '../useChooseProject'
import type { HandedOffCard } from '../placeOnPlan'

const dateOf = (time: number) => new Date(time).toLocaleDateString()

/**
 * "Put on a plan": the projects in this browser, and a new one. The chosen project opens in the
 * editor with the product on its plan. Browser only (it reads IndexedDB).
 */
export function ChooseProjectDialog(props: {
  card: HandedOffCard | null
  onClose: () => void
}) {
  const choose = useChooseProject(props.card)
  const { projects } = choose
  return (
    <Dialog
      open={props.card !== null}
      onOpenChange={(isOpen) => {
        if (!isOpen) props.onClose()
      }}
    >
      <DialogContent closeLabel={m.catalogue_close()} className="sm:max-w-md">
        <DialogTitle>{m.catalog_put_on_plan()}</DialogTitle>
        <p className="text-muted-foreground text-sm text-pretty">
          {m.catalog_choose_project_text({ name: props.card?.name ?? '' })}
        </p>
        {choose.listFailure ? (
          <div className="flex flex-col items-start gap-2">
            <p role="alert" className="text-muted-foreground text-sm">
              {choose.listFailure === 'account'
                ? m.projects_account_unreachable()
                : m.projects_storage_error()}
            </p>
            <Button size="sm" variant="secondary" onClick={choose.retryList}>
              {m.states_try_again()}
            </Button>
          </div>
        ) : projects.data === undefined ? (
          <p
            role="status"
            aria-busy="true"
            className="text-muted-foreground text-sm"
          >
            {m.projects_loading()}
          </p>
        ) : projects.data.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            {m.catalog_choose_project_none()}
          </p>
        ) : (
          <ul className="-mx-2 flex max-h-72 flex-col overflow-y-auto">
            {projects.data.map((project) => (
              <li key={project.id}>
                <button
                  type="button"
                  disabled={project.plan === null || choose.isBusy}
                  onClick={() => void choose.open(project.id)}
                  className="hover:bg-accent focus-visible:ring-ring flex w-full items-baseline gap-3 rounded-lg px-2 py-2 text-left outline-none focus-visible:ring-2 disabled:opacity-50"
                >
                  <span className="flex-1 truncate text-sm font-medium">
                    {project.name}
                  </span>
                  <span className="text-muted-foreground text-xs">
                    {project.plan === null
                      ? m.catalog_choose_project_unreadable()
                      : dateOf(project.updatedAt)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {choose.error !== null && (
          <p role="alert" className="text-destructive text-sm">
            {choose.error}
          </p>
        )}
        <Button
          variant="secondary"
          className="justify-self-start"
          disabled={choose.isBusy}
          onClick={() => void choose.openNew()}
        >
          <Plus />
          {m.projects_new()}
        </Button>
      </DialogContent>
    </Dialog>
  )
}
