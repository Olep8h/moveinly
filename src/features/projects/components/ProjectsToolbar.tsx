import { useRef } from 'react'
import { Plus, Upload } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import type { Ref } from 'react'

/** The title of the projects page with its two ways to get a project: from a file, or a new one. */
export function ProjectsToolbar(props: {
  isBusy: boolean
  newButtonRef: Ref<HTMLButtonElement>
  onImport: (file: File) => void
  onCreate: () => void
}) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">
          {m.projects_title()}
        </h1>
        <p className="text-muted-foreground mt-1 text-pretty">
          {m.projects_subtitle()}
        </p>
      </div>
      {/* On a phone the two share the width; large text puts them one under the other. */}
      <div className="flex flex-wrap gap-2 max-sm:w-full max-sm:[&>button]:grow max-sm:[&>button]:px-3">
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          data-testid="project-file-input"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0]
            // Reset, so picking the same file again still fires a change.
            event.currentTarget.value = ''
            if (file) props.onImport(file)
          }}
        />
        <Button
          variant="secondary"
          disabled={props.isBusy}
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload />
          {m.projects_import()}
        </Button>
        <Button ref={props.newButtonRef} onClick={props.onCreate}>
          <Plus />
          {m.projects_new()}
        </Button>
      </div>
    </div>
  )
}
