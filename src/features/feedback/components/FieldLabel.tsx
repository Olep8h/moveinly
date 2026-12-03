import { Label } from '#/components/ui/label'
import { m } from '#/paraglide/messages'

/** A field's label with "(required)" or "(optional)" after it, in the quieter colour. */
export function FieldLabel(props: {
  htmlFor: string
  text: string
  isRequired: boolean
  id?: string
}) {
  return (
    <Label htmlFor={props.htmlFor} id={props.id} className="leading-snug">
      <span>
        {props.text}{' '}
        <span className="text-muted-foreground font-normal">
          {props.isRequired ? m.feedback_required() : m.feedback_optional()}
        </span>
      </span>
    </Label>
  )
}
