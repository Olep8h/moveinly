import { PanelRight, PanelRightClose } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { useSelectedThing } from './selection/useSelectedThing'
import type { ReactNode } from 'react'
import type { RightPanelState } from './useRightPanel'

/**
 * The column on the right: the selection's card, and nothing at all while nothing is selected
 * (the lists of the plan are in the left panel's "Project" tab). Below 1024 px it would cover
 * most of the plan, so it waits behind "Show panel" there.
 */
export function RightPanel({
  panel,
  children,
}: {
  panel: RightPanelState
  children: ReactNode
}) {
  const selected = useSelectedThing()
  if (selected === null) return null
  return (
    <>
      <Button
        ref={panel.showRef}
        variant="outline"
        size="sm"
        className={`bg-card absolute top-4 right-4 shadow-sm lg:hidden ${panel.isOpen ? 'hidden' : ''}`}
        data-testid="panel-show"
        aria-expanded={false}
        aria-controls="editor-right-panel"
        onClick={panel.show}
      >
        <PanelRight />
        {m.editor_panel_show()}
      </Button>
      <aside
        id="editor-right-panel"
        aria-label={m.editor_panel_label()}
        data-wheel-scroll
        className={`absolute top-4 right-4 max-h-[calc(100%-6rem)] w-64 flex-col gap-2 lg:flex ${panel.isOpen ? 'flex' : 'hidden'}`}
      >
        {/* Above the scrolling cards, so it never scrolls away. */}
        <Button
          ref={panel.hideRef}
          variant="outline"
          size="sm"
          className="bg-card shrink-0 self-end shadow-sm lg:hidden"
          data-testid="panel-hide"
          aria-expanded
          aria-controls="editor-right-panel"
          onClick={panel.hide}
        >
          <PanelRightClose />
          {m.editor_panel_hide()}
        </Button>
        <div
          data-testid="panel-scroll"
          className="flex min-h-0 flex-col gap-2 overflow-y-auto"
        >
          {children}
        </div>
      </aside>
    </>
  )
}
