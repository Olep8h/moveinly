import { Layers, PanelLeftClose, Sofa } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '#/components/ui/tabs'
import { m } from '#/paraglide/messages'
import { CataloguePanel } from './CataloguePanel'
import { ProjectTab } from './ProjectTab'
import type { LeftPanelState, LeftTab } from './useLeftPanel'

/**
 * The left panel, under the toolbar (in the same column, so it moves down when the toolbar takes
 * two rows): the tabs "Furniture" (the catalogue) and "Project" (rooms, the lock of the building,
 * the furniture on the plan, the plan image). Both tabs stay mounted, so a search typed in the
 * catalogue and a plan image being picked survive a switch. It can be folded away to give the
 * plan more room; until the person decides, it is open on wide screens and folded on narrow ones
 * (a tablet held upright), where it would cover too much of the plan.
 */
export function LeftPanel({ panel }: { panel: LeftPanelState }) {
  const isProject = panel.tab === 'project'
  const showButtonClass =
    panel.openChoice === null ? 'lg:hidden' : panel.openChoice ? 'hidden' : ''
  const panelClass =
    panel.openChoice === null
      ? 'hidden lg:flex'
      : panel.openChoice
        ? 'flex'
        : 'hidden'
  const hideLabel = isProject
    ? m.editor_project_hide()
    : m.editor_catalogue_hide()

  return (
    <>
      <Button
        ref={panel.showRef}
        variant="outline"
        size="sm"
        className={`bg-card pointer-events-auto shadow-sm ${showButtonClass}`}
        aria-expanded={false}
        aria-controls="editor-left-panel"
        data-tour="furniture"
        onClick={panel.show}
      >
        {isProject ? <Layers /> : <Sofa />}
        {isProject ? m.editor_project_show() : m.editor_catalogue_show()}
      </Button>
      <Tabs
        id="editor-left-panel"
        data-tour="furniture"
        value={panel.tab}
        onValueChange={(value) => panel.setTab(value as LeftTab)}
        className={`bg-card pointer-events-auto min-h-0 w-60 flex-1 rounded-xl border p-2 shadow-sm ${panelClass}`}
      >
        <div className="flex items-center gap-1">
          <TabsList aria-label={m.editor_left_tabs_label()} className="flex-1">
            <TabsTrigger
              value="furniture"
              ref={isProject ? undefined : panel.selectedTabRef}
            >
              {m.editor_items_title()}
            </TabsTrigger>
            <TabsTrigger
              value="project"
              ref={isProject ? panel.selectedTabRef : undefined}
            >
              {m.editor_tab_project()}
            </TabsTrigger>
          </TabsList>
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={hideLabel}
            title={hideLabel}
            aria-expanded
            aria-controls="editor-left-panel"
            onClick={panel.hide}
          >
            <PanelLeftClose />
          </Button>
        </div>
        <TabsContent
          value="furniture"
          forceMount
          className="flex min-h-0 flex-1 flex-col data-[state=inactive]:hidden"
        >
          <CataloguePanel />
        </TabsContent>
        <TabsContent
          value="project"
          forceMount
          data-wheel-scroll
          className="min-h-0 flex-1 overflow-y-auto data-[state=inactive]:hidden"
        >
          <ProjectTab />
        </TabsContent>
      </Tabs>
    </>
  )
}
