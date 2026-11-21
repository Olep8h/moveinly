import { Label } from '#/components/ui/label'
import { m } from '#/paraglide/messages'
import { useId } from 'react'
import { useNameField } from './useNameField'

/** The name of the selected thing; applied on Enter or when the field is left. */
export function NameField(props: {
  name: string
  testId: string
  onRename: (name: string) => void
}) {
  const inputId = useId()
  const { text, setText, rename } = useNameField(props.name, props.onRename)
  return (
    <div className="flex items-center justify-between gap-2">
      <Label htmlFor={inputId} className="text-xs font-normal">
        {m.editor_field_name()}
      </Label>
      <input
        id={inputId}
        type="text"
        data-testid={props.testId}
        value={text}
        maxLength={80}
        className="border-input focus-visible:ring-ring h-7 w-28 min-w-0 rounded-md border px-1.5 text-xs outline-none focus-visible:ring-2"
        onChange={(event) => setText(event.currentTarget.value)}
        onBlur={rename}
        onKeyDown={(event) => {
          if (event.key === 'Enter') rename()
        }}
      />
    </div>
  )
}
