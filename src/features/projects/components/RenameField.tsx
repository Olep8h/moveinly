import { useState } from 'react'
import { m } from '#/paraglide/messages'
import { MAX_PROJECT_NAME_LENGTH } from '../repository'

/** The name of a project being renamed in place: Enter or leaving the field applies, Escape cancels. */
export function RenameField(props: {
  name: string
  onDone: (name: string) => void
}) {
  const [text, setText] = useState(props.name)
  return (
    <input
      // The field replaces the title the user asked to rename.
      autoFocus
      type="text"
      value={text}
      maxLength={MAX_PROJECT_NAME_LENGTH}
      aria-label={m.projects_name_label()}
      className="border-input focus-visible:ring-ring relative z-10 h-7 min-w-0 flex-1 rounded-md border px-1.5 text-sm font-semibold outline-none focus-visible:ring-2"
      onFocus={(event) => event.currentTarget.select()}
      onChange={(event) => setText(event.currentTarget.value)}
      onBlur={() => props.onDone(text)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur()
        else if (event.key === 'Escape') props.onDone(props.name)
      }}
    />
  )
}
