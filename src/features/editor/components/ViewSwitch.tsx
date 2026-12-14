import { m } from '#/paraglide/messages'
import type { EditorView } from '../hooks/useEditorView'

/**
 * The switch between the plan and its 3D model, in the middle column of the header's grid. The keys
 * 2 and 3 do the same.
 */
export function ViewSwitch(props: {
  view: EditorView
  onChange: (view: EditorView) => void
  /** A phone's bar: narrower buttons. */
  compact?: boolean
}) {
  return (
    <div
      role="group"
      aria-label={m.view_switch_label()}
      className="bg-muted col-start-2 row-start-1 grid grid-cols-2 gap-0.5 rounded-md p-0.5"
    >
      {(
        [
          ['plan', m.view_2d(), '2'],
          ['model', m.view_3d(), '3'],
        ] as const
      ).map(([view, label, key]) => (
        <button
          key={view}
          type="button"
          aria-pressed={props.view === view}
          aria-keyshortcuts={key}
          title={`${label} (${key})`}
          className={`aria-pressed:bg-card focus-visible:ring-ring text-muted-foreground aria-pressed:text-foreground rounded-sm py-1 text-sm font-medium outline-none focus-visible:ring-2 aria-pressed:shadow-xs ${props.compact ? 'px-2' : 'px-3'}`}
          onClick={() => props.onChange(view)}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
