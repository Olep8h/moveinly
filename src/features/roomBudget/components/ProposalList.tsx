import { useId } from 'react'
import { m } from '#/paraglide/messages'
import { Alternatives } from './Alternatives'
import { ProposalRow } from './ProposalRow'
import type { RoomBudgetPanelState } from '../useRoomBudgetPanel'

/** "Proposed: N" with the switch for sizes not stated (O3), then a row per place. */
export function ProposalList({ panel }: { panel: RoomBudgetPanelState }) {
  const { view } = panel
  const prefix = useId()
  const picks = {
    picks: Object.fromEntries(
      view.choices.map((choice) => [choice.itemId, choice.card.id]),
    ),
    total: view.choices.reduce((sum, choice) => sum + choice.card.price, 0),
  }
  return (
    <section className="flex flex-col px-3">
      <div className="flex items-center justify-between gap-2 px-2 pt-3 pb-1 text-xs">
        <h3 className="text-muted-foreground font-semibold">
          {m.room_budget_proposed({ count: view.choices.length })}
        </h3>
        <label className="flex items-center gap-1.5">
          <input
            type="checkbox"
            className="accent-primary size-4"
            checked={panel.withUnknown}
            onChange={(event) =>
              panel.setWithUnknown(event.currentTarget.checked)
            }
          />
          {m.room_budget_with_unknown()}
        </label>
      </div>
      <ul className="flex flex-col">
        {view.rows.map((row, index) => {
          const isOpen = panel.openAlternatives === row.itemId
          const alternativesId = `${prefix}-${index}`
          const place = panel.places.find(
            (entry) => entry.itemId === row.itemId,
          )
          const box =
            row.state.kind === 'pick'
              ? view.choices.find((choice) => choice.itemId === row.itemId)?.box
              : undefined
          return (
            <ProposalRow
              key={row.itemId}
              row={row}
              index={index}
              isIncluded={row.state.kind !== 'left-out'}
              isOpen={isOpen}
              alternativesId={alternativesId}
              onToggle={() => panel.toggleAlternatives(row.itemId)}
              onInclude={(isIncluded) =>
                panel.setIncluded(row.itemId, isIncluded)
              }
              onUnpin={() => panel.unpin(row.itemId)}
              onRetry={panel.retry}
              onHover={(isOver) =>
                panel.hover(
                  isOver && box ? { itemId: row.itemId, size: box } : null,
                )
              }
            >
              {isOpen && place && panel.shownBudget !== null && (
                <Alternatives
                  id={alternativesId}
                  placeName={row.name}
                  place={place}
                  places={panel.places}
                  cards={panel.cards}
                  picks={picks}
                  budget={panel.shownBudget}
                  currency={panel.currency}
                  onUse={(cardId) => panel.use(row.itemId, cardId)}
                  onHover={(size) =>
                    panel.hover(size ? { itemId: row.itemId, size } : null)
                  }
                />
              )}
            </ProposalRow>
          )
        })}
      </ul>
    </section>
  )
}
