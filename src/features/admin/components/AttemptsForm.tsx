import { useId, useState } from 'react'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { MAX_ATTEMPTS_PER_ACTION } from '#/server/aiAccess/limits'
import { countOf } from '../aiRequestsView'

/**
 * A number of attempts and the button that sends it (approve, add). The browser's own checks
 * keep the number whole and from 1 to 50; the label names the account, read with the field.
 */
export function AttemptsForm(props: {
  label: string
  submit: string
  initial: number
  describedBy: string
  isBusy: boolean
  onSubmit: (count: number) => void
}) {
  const id = useId()
  const [text, setText] = useState(String(props.initial))
  return (
    <form
      className="flex items-center gap-1.5"
      onSubmit={(event) => {
        event.preventDefault()
        const count = countOf(text)
        if (count !== null) props.onSubmit(count)
      }}
    >
      <label htmlFor={id} className="sr-only">
        {props.label}
      </label>
      <Input
        id={id}
        type="number"
        inputMode="numeric"
        min={1}
        max={MAX_ATTEMPTS_PER_ACTION}
        step={1}
        required
        value={text}
        onChange={(event) => setText(event.currentTarget.value)}
        className="bg-card h-8 w-16 tabular-nums"
      />
      <Button
        type="submit"
        size="sm"
        variant="secondary"
        aria-describedby={props.describedBy}
        disabled={props.isBusy}
      >
        {props.submit}
      </Button>
    </form>
  )
}
