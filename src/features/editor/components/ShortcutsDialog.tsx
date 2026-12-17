import { useEffect, useRef, useState } from 'react'
import { Keyboard } from 'lucide-react'
import { Button } from '#/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '#/components/ui/dialog'
import { m } from '#/paraglide/messages'
import { useEditor } from '../state/EditorStoreProvider'
import { BuildLabel } from './BuildLabel'

/** Keys of one shortcut; alternatives are separate entries ("Q" and "E"), a chord is one entry ("Ctrl+Z"). */
type Keys = ReadonlyArray<string>

const GROUPS: ReadonlyArray<{
  title: () => string
  rows: ReadonlyArray<{ keys: Keys; label: () => string }>
}> = [
  {
    title: m.shortcuts_group_tools,
    rows: [
      { keys: ['V'], label: m.editor_tool_select },
      { keys: ['R'], label: m.editor_tool_rect },
      { keys: ['P'], label: m.editor_tool_polygon },
      { keys: ['W'], label: m.editor_tool_wall },
      { keys: ['C'], label: m.editor_tool_column },
      { keys: ['D'], label: m.editor_tool_door },
      { keys: ['O'], label: m.editor_tool_window },
      { keys: ['0–9'], label: m.shortcuts_length },
      { keys: ['M'], label: m.shortcuts_tape },
      { keys: ['Enter'], label: m.shortcuts_confirm },
      { keys: ['Esc'], label: m.shortcuts_cancel },
    ],
  },
  {
    title: m.shortcuts_group_edit,
    rows: [
      { keys: ['Ctrl+Z'], label: m.shortcuts_undo },
      { keys: ['Ctrl+Shift+Z'], label: m.shortcuts_redo },
      { keys: ['Delete'], label: m.shortcuts_delete },
      { keys: ['←', '↑', '→', '↓'], label: m.shortcuts_move },
      { keys: [m.shortcuts_key_drag()], label: m.shortcuts_move_wall },
      { keys: ['Q', 'E'], label: m.shortcuts_rotate },
      { keys: ['Ctrl+D'], label: m.shortcuts_duplicate },
      { keys: ['H', 'F'], label: m.shortcuts_door },
      { keys: ['X', 'Y'], label: m.shortcuts_centre },
      { keys: ['L'], label: m.shortcuts_lock },
      { keys: ['Shift+L'], label: m.shortcuts_lock_structure },
      { keys: ['B'], label: m.shortcuts_product },
      { keys: ['Shift+B'], label: m.shortcuts_shopping },
      { keys: ['K'], label: m.shortcuts_catalogue },
      { keys: ['K'], label: m.shortcuts_room_budget },
      { keys: ['N', 'Shift+N'], label: m.shortcuts_next },
      { keys: ['Shift+F10'], label: m.shortcuts_menu },
      { keys: ['Alt'], label: m.shortcuts_click_through },
      { keys: ['Alt'], label: m.shortcuts_no_snap },
    ],
  },
  {
    title: m.shortcuts_group_view,
    rows: [
      { keys: ['+', '−'], label: m.shortcuts_zoom },
      { keys: ['0'], label: m.shortcuts_fit },
      { keys: ['Space'], label: m.shortcuts_pan },
      { keys: ['2', '3'], label: m.shortcuts_views },
      { keys: ['?'], label: m.shortcuts_this },
    ],
  },
]

/** True when a key press belongs to a text field or an open menu, not to the editor. */
function isElsewhere(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) ||
      target.closest('[role="menu"]') !== null)
  )
}

/**
 * The list of keyboard shortcuts, behind a button next to the zoom controls and the "?" key.
 * On a Mac, Ctrl in the list means the Command key; both work.
 */
export function ShortcutsDialog() {
  const [isOpen, setIsOpen] = useState(false)
  /** The dialog closes for the tour, which opens once it is gone. */
  const isTourNext = useRef(false)
  const setTourStep = useEditor((state) => state.setTourStep)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== '?' || event.ctrlKey || event.metaKey || event.altKey)
        return
      if (isElsewhere(event.target)) return
      event.preventDefault()
      setIsOpen(true)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={m.shortcuts_open()}
          data-tour="help"
          aria-keyshortcuts="?"
          title={`${m.shortcuts_open()} (?)`}
        >
          <Keyboard />
        </Button>
      </DialogTrigger>
      <DialogContent
        closeLabel={m.shortcuts_close()}
        onCloseAutoFocus={(event) => {
          if (!isTourNext.current) return
          // The tour takes the focus: given back to the button, it would close the tour again.
          isTourNext.current = false
          event.preventDefault()
          setTourStep(0)
        }}
        aria-describedby={undefined}
      >
        <DialogTitle>{m.shortcuts_title()}</DialogTitle>
        <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
          {GROUPS.map((group) => (
            <section key={group.title()} className="break-inside-avoid">
              <h3 className="text-muted-foreground mb-2 text-xs font-medium">
                {group.title()}
              </h3>
              <dl className="flex flex-col gap-1.5">
                {group.rows.map((row) => (
                  <div
                    key={row.label()}
                    className="flex items-baseline justify-between gap-4 text-sm"
                  >
                    <dt className="text-pretty">{row.label()}</dt>
                    <dd className="flex shrink-0 gap-1">
                      {row.keys.map((key) => (
                        <kbd
                          key={key}
                          className="bg-muted rounded-sm border px-1.5 py-0.5 font-sans text-xs whitespace-nowrap"
                        >
                          {key}
                        </kbd>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
        <Button
          variant="secondary"
          size="sm"
          className="w-fit"
          onClick={() => {
            isTourNext.current = true
            setIsOpen(false)
          }}
        >
          {m.tour_again()}
        </Button>
        <BuildLabel />
      </DialogContent>
    </Dialog>
  )
}
