import { FolderOpen, Plus } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'

/** The projects page with no project yet: what this is, and the way to start. */
export function ProjectsEmpty(props: { onCreate: () => void }) {
  return (
    <div className="bg-card flex flex-col items-center gap-3 rounded-xl border px-6 py-16 text-center">
      <FolderOpen className="text-muted-foreground size-8" aria-hidden="true" />
      <h2 className="text-lg font-semibold">{m.projects_empty_title()}</h2>
      <p className="text-muted-foreground max-w-md text-pretty">
        {m.projects_empty_text()}
      </p>
      <Button className="mt-2" onClick={props.onCreate}>
        <Plus />
        {m.projects_new()}
      </Button>
    </div>
  )
}
