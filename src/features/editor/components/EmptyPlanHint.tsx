import { m } from '#/paraglide/messages'
import type { LeftPanelState } from './useLeftPanel'

/**
 * The empty plan's hint: where a plan image is added, by what is in sight on the left. The tabs:
 * "under Project"; the folded panel: its button, "Show furniture" (then Project) or "Show
 * project". Until the person folds or opens the panel, CSS decides (open from 1024 px), so the
 * hint carries both and CSS shows the one that matches.
 */
export function EmptyPlanHint({
  leftPanel,
}: {
  leftPanel: Pick<LeftPanelState, 'tab' | 'openChoice'>
}) {
  const open = m.editor_hint_empty()
  const folded =
    leftPanel.tab === 'project'
      ? m.editor_hint_empty_folded_project()
      : m.editor_hint_empty_folded_furniture()
  if (leftPanel.openChoice === true) return open
  if (leftPanel.openChoice === false) return folded
  return (
    <>
      <span className="lg:hidden">{folded}</span>
      <span className="hidden lg:inline">{open}</span>
    </>
  )
}
