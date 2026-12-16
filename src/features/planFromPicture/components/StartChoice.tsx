import { useId } from 'react'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { MAX_PROJECT_NAME_LENGTH } from '#/features/projects/repository'
import { DrawCard } from './DrawCard'
import { StepHeading } from './StepHeading'
import type { ReactNode } from 'react'

/**
 * "How do you want to start?": the project's name, then equal ways by how little one must know: the
 * flat's size, a picture of the plan (when the feature is on), drawing by hand. Nothing is added to a project until the person
 * says so.
 */
export function StartChoice(props: {
  focus: boolean
  projectName: string
  onProjectName: (name: string) => void
  /** The empty project the page was opened for: its name is its own. */
  hasTarget: boolean
  sizeCard: ReactNode
  /** Null while it is not known whether the feature is on, or when it is off. */
  planCard: ReactNode
  draw: { isBusy: boolean; failed: boolean; open: () => void }
}) {
  const nameId = useId()
  return (
    <div className="motion-safe:animate-screen-in flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <StepHeading focus={props.focus}>{m.picture_entry_title()}</StepHeading>
        <p className="text-muted-foreground text-pretty">
          {m.picture_entry_sub()}
        </p>
      </div>
      {!props.hasTarget && (
        <div className="flex max-w-sm flex-col gap-1.5">
          <Label htmlFor={nameId}>{m.picture_project_name()}</Label>
          <Input
            id={nameId}
            value={props.projectName}
            maxLength={MAX_PROJECT_NAME_LENGTH}
            onChange={(event) => props.onProjectName(event.currentTarget.value)}
          />
        </div>
      )}
      <div
        className={cn(
          'grid gap-4 md:grid-cols-2',
          props.planCard !== null && 'lg:grid-cols-3',
        )}
      >
        {props.sizeCard}
        {props.planCard}
        <DrawCard {...props.draw} />
      </div>
    </div>
  )
}
