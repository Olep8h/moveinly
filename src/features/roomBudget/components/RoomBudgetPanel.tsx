import { useId } from 'react'
// Motion's `m` (the strict, lazy one), named apart from the messages' `m`.
import { m as animated } from 'motion/react'
import { CatalogueMotion } from '#/features/catalogue/CatalogueMotion'
import { Sofa } from 'lucide-react'
import { EmptyState } from '#/components/states/EmptyState'
import { ErrorState } from '#/components/states/ErrorState'
import { errorMessageOf } from '#/features/catalogue/catalogueErrors'
import { QuizNote } from '#/features/catalogue/components/QuizNote'
import { SignInInvite } from '#/features/catalogue/components/SignInInvite'
import { MOTION } from '#/features/catalogue/motion'
import { m } from '#/paraglide/messages'
import { useRoomBudgetPanel } from '../useRoomBudgetPanel'
import { BudgetField } from './BudgetField'
import { BudgetHeader } from './BudgetHeader'
import { BudgetMeter } from './BudgetMeter'
import { BudgetNote } from './BudgetNote'
import { FixedRows } from './FixedRows'
import { ProposalFooter } from './ProposalFooter'
import { ProposalList } from './ProposalList'
import { ProposalSkeleton } from './ProposalSkeleton'

/**
 * "Furnish within a budget" for one room (mockup A): the budget for what is not chosen yet, the
 * meter, a product for every place that fits it and the sum, swaps, and "Apply all" as one undo
 * step. It stands at the right edge over the plan, as "Find in catalogue" does; Escape closes
 * the open alternatives first, then the panel. Loaded on first use.
 */
export function RoomBudgetPanel(props: {
  roomId: string
  onClose: () => void
  /** The set was applied: the panel is to close. */
  onApplied: () => void
}) {
  const panel = useRoomBudgetPanel(props)
  const titleId = useId()
  const { room, view } = panel
  if (!room) return null
  const isSignedIn = panel.panelView !== 'signed-out'
  return (
    <CatalogueMotion>
      <animated.section
        ref={panel.panelRef}
        role="dialog"
        aria-modal="false"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={panel.onKeyDown}
        initial={{ x: 24, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ duration: MOTION.base, ease: MOTION.enter }}
        className="bg-card absolute inset-y-0 right-0 z-30 flex w-[min(28rem,100%)] flex-col border-l shadow-lg outline-none"
      >
        <div className="flex flex-col gap-3 border-b px-5 py-4">
          <BudgetHeader
            titleId={titleId}
            room={room}
            hasProfile={panel.hasProfile}
            market={isSignedIn ? panel.market : null}
            here={panel.here}
            onClose={props.onClose}
          />
          {isSignedIn && (
            <>
              {!panel.hasProfile && <QuizNote next={panel.here} />}
              {panel.otherCurrency !== null && (
                <p className="bg-secondary rounded-lg px-3 py-2.5 text-xs text-pretty">
                  {m.room_budget_currency_note({
                    stored: panel.otherCurrency,
                    market: panel.currency,
                  })}
                </p>
              )}
              <BudgetField panel={panel} />
              {view.meter && (
                <BudgetMeter meter={view.meter} currency={panel.currency} />
              )}
            </>
          )}
        </div>
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          {panel.panelView === 'signed-out' ? (
            <div className="px-3">
              <SignInInvite next={panel.here} />
            </div>
          ) : panel.panelView === 'loading' ? (
            <ProposalSkeleton rows={view.rows.length} />
          ) : panel.panelView === 'error' ? (
            <ErrorState
              className="px-5 py-4"
              message={errorMessageOf('unavailable')}
              onRetry={panel.retry}
            />
          ) : (
            <>
              {view.note && (
                <div className="px-5 pt-3">
                  <BudgetNote
                    note={view.note}
                    currency={panel.currency}
                    spent={view.meter?.spent ?? 0}
                    onRaise={panel.commitBudget}
                    onLeaveOut={panel.leaveOut}
                    onRebalance={panel.rebalance}
                  />
                </div>
              )}
              {view.isEmpty ? (
                <EmptyState
                  icon={Sofa}
                  text={m.room_budget_nothing_to_furnish()}
                />
              ) : (
                <>
                  {panel.shownBudget === null && (
                    <p className="text-muted-foreground px-5 pt-4 text-sm text-pretty">
                      {m.room_budget_no_budget()}
                    </p>
                  )}
                  <ProposalList panel={panel} />
                </>
              )}
              <FixedRows rows={view.fixed} />
            </>
          )}
        </div>
        {isSignedIn && (
          <ProposalFooter
            view={view}
            onApply={panel.apply}
            onCancel={props.onClose}
          />
        )}
        <p aria-live="polite" className="sr-only">
          {panel.announcement}
        </p>
      </animated.section>
    </CatalogueMotion>
  )
}
