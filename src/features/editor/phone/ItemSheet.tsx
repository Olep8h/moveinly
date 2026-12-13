import { useState } from 'react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { useEditor } from '../state/EditorStoreProvider'
import { ItemMovePanel } from './ItemMovePanel'
import { ItemSheetActions } from './ItemSheetActions'
import { ItemSheetProduct } from './ItemSheetProduct'
import { PhoneSheet, focusPhoneSheet } from './PhoneSheet'
import { sizeLine } from './itemSheetView'
import type { Item } from '#/domain'

/**
 * A phone's sheet for the selected piece of furniture (answer 3 of the mobile plan): its name and
 * size (read only), its product or the ways to one, and Rotate, Move, Duplicate, Delete. "Move"
 * shows the move's own buttons in the same sheet. Closing it clears the selection.
 */
export function ItemSheet(props: {
  item: Item
  placement: 'bottom' | 'side'
  onSize: (size: number) => void
}) {
  const { item } = props
  const select = useEditor((state) => state.select)
  const [isMoving, setIsMoving] = useState(false)
  const stopMoving = () => {
    setIsMoving(false)
    // "Done" goes away with the move's buttons: the focus stays in the sheet.
    focusPhoneSheet()
  }
  return (
    <PhoneSheet
      testId="item-sheet"
      heading={item.name || m.editor_item_title()}
      // Not while it is moved: the sheet is then as low as it can be.
      detail={isMoving ? undefined : sizeLine(item, getLocale())}
      placement={props.placement}
      onSize={props.onSize}
      onClose={() => select(null)}
      action={
        isMoving && (
          <Button size="sm" className="-mt-0.5" onClick={stopMoving}>
            {m.editor_phone_done()}
          </Button>
        )
      }
    >
      {isMoving ? (
        <ItemMovePanel item={item} />
      ) : (
        <>
          <ItemSheetProduct item={item} />
          <ItemSheetActions item={item} onMove={() => setIsMoving(true)} />
        </>
      )}
    </PhoneSheet>
  )
}
