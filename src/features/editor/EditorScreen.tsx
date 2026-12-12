import { LocaleSwitcher } from '#/components/layout/LocaleSwitcher'
import { FeedbackButton } from '#/features/feedback/components/FeedbackButton'
import { ProductDialog } from '#/features/products/components/ProductDialog'
import { ShoppingListDialog } from '#/features/products/components/ShoppingListDialog'
import { LogoLink } from '#/features/account/components/LogoLink'
import { useForgetOwedFocusOnLeave } from './canvas/useOwedFocus'
import { EditorEvents } from './components/EditorEvents'
import { ModelWorkspace } from './components/ModelWorkspace'
import { PlanWorkspace } from './components/PlanWorkspace'
import { PhonePlanWorkspace } from './phone/PhonePlanWorkspace'
import { ViewSwitch } from './components/ViewSwitch'
import { useEditorView } from './hooks/useEditorView'
import { PhoneLayoutProvider } from './phone/EditorLayoutContext'
import { usePhoneLayout } from './phone/usePhoneLayout'
import { EditorStoreProvider } from './state/EditorStoreProvider'
import type { ReactNode } from 'react'
import type { EditorStore } from './state/editorStore'

/**
 * The plan editor: a header and the workspace under it.
 * With a `store` it edits that store's plan (an opened project); without one it starts
 * from an empty plan that lives as long as the page. `header` replaces the default header content.
 */
export function EditorScreen(props: {
  store?: EditorStore
  header?: ReactNode
  /** A notice shown across the top, under the header. */
  banner?: ReactNode
}) {
  const { view, setView } = useEditorView()
  useForgetOwedFocusOnLeave()
  // One answer for the whole screen (see `phoneLayout.ts`), passed down.
  const isPhone = usePhoneLayout()
  return (
    <PhoneLayoutProvider value={isPhone}>
      <EditorStoreProvider store={props.store}>
        <EditorEvents view={view} />
        {/* Every field of the editor is 16 px on a touch screen: iOS Safari zooms the page into a
            smaller one when it is focused (finding 9 of the mobile audit). */}
        <div className="motion-safe:animate-screen-in flex h-dvh flex-col pointer-coarse:[&_:is(input,select,textarea)]:text-base">
          {/* Three columns (the header's content is two children: its start and its end). The switch
            sits in the middle while both halves have room; the end never gives way (a failed save
            and its "Try again" must stay whole), so the start does: the project's name shrinks. */}
          {/* On a phone the end gives way too (finding 1 of the mobile audit): its parts are icons,
            the rest is under "⋯", and the name takes what is left. */}
          <header
            className={
              isPhone
                ? 'bg-card grid h-12 shrink-0 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-1 border-b px-2'
                : 'bg-card grid h-12 shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(max-content,1fr)] items-center gap-3 border-b px-4'
            }
          >
            {props.header ?? (
              <>
                <LogoLink variant="compact" className="justify-self-start" />
                <div className="flex items-center gap-2 justify-self-end">
                  <FeedbackButton size="small" />
                  <LocaleSwitcher />
                </div>
              </>
            )}
            <ViewSwitch view={view} onChange={setView} compact={isPhone} />
          </header>
          {props.banner}
          {view === 'model' ? (
            <ModelWorkspace onBack={() => setView('plan')} />
          ) : isPhone ? (
            <PhonePlanWorkspace />
          ) : (
            <PlanWorkspace />
          )}
          {/* For both views: the header's shopping button opens the list in 3D too. */}
          <ShoppingListDialog />
          <ProductDialog />
        </div>
      </EditorStoreProvider>
    </PhoneLayoutProvider>
  )
}
