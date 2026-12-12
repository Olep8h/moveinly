import { pickGridSteps } from '../canvas/grid'
import { useEditor } from '../state/EditorStoreProvider'

const ARROWS: Record<string, [number, number] | undefined> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}

/**
 * The length of one wall of the selected room, as a button on the plan: a click opens the field
 * for typing the exact length; with the focus on it, the arrow keys move that wall.
 */
export function DimensionButton(props: {
  roomId: string
  pointId: string
  /** The name of this edge for giving the focus back (see `useEdgeEditing`). */
  edgeKey: string
  /** What a screen reader says: which wall, and how long it is. */
  name: string
  text: string
  onOpen: () => void
}) {
  const scale = useEditor((state) => state.viewport.scale)
  const moveRoomEdge = useEditor((state) => state.moveRoomEdge)
  return (
    <button
      type="button"
      data-testid="dimension-button"
      data-edge-key={props.edgeKey}
      aria-label={props.name}
      title={props.name}
      className="touch-area bg-card text-primary hover:bg-secondary focus-visible:ring-ring rounded-sm border px-1.5 py-0.5 text-xs leading-none font-medium whitespace-nowrap tabular-nums outline-none focus-visible:ring-2"
      onClick={props.onOpen}
      onKeyDown={(event) => {
        if (event.ctrlKey || event.metaKey || event.altKey) return
        const arrow = ARROWS[event.key]
        if (!arrow) return
        // The arrow that points across the wall moves it, and the walls of the
        // neighbouring rooms that face it; an arrow along the wall does nothing.
        const step = pickGridSteps(scale).minor * (event.shiftKey ? 10 : 1)
        moveRoomEdge(props.roomId, props.pointId, {
          x: arrow[0] * step,
          y: arrow[1] * step,
        })
        // Handled here: the editor-wide arrows must not also move the room.
        event.preventDefault()
        event.stopPropagation()
      }}
    >
      {props.text} cm
    </button>
  )
}
