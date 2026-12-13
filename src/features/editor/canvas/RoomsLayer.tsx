import { useMemo, useState } from 'react'
import { Layer } from 'react-konva'
import { DEFAULT_PARTITION_THICKNESS } from '#/domain'
import { captionObstacles, hiddenItemIds, itemsInDrawOrder } from './roomView'
import type { PlanDocument, Viewport } from '#/domain'
import type { PlanLabel } from '../phone/planLabels'
import type {
  Calibration,
  DraftOpening,
  DraftPolygon,
  DraftRect,
  DraftWall,
} from '../state/editorStore'
import { ColumnShape } from './shapes/ColumnShape'
import { CalibrationShape } from './shapes/CalibrationShape'
import { RoomShape } from './shapes/RoomShape'
import { PhoneLabels } from './shapes/PhoneLabels'
import { RoomLabels } from './shapes/RoomLabels'
import { HighlightedEdge } from './shapes/HighlightedEdge'
import { FreeWallShape } from './shapes/FreeWallShape'
import { ItemShape } from './shapes/ItemShape'
import { HiddenItemOutline } from './shapes/HiddenItemOutline'
import { canvasTheme } from '../theme'
import { OpeningShape } from './shapes/OpeningShape'
import { DraftOpeningShape } from './shapes/DraftOpeningShape'
import { DraftWallShape } from './shapes/DraftWallShape'
import { DraftShape } from './shapes/DraftShape'
import { DraftPolygonShape } from './shapes/DraftPolygonShape'

/** For this long after the canvas opens, the furniture it draws is not new: it does not land. */
const OPENING_MS = 1000

export interface RoomsLayerProps {
  plan: PlanDocument
  viewport: Viewport
  selectedRoomId: string | null
  selectedWallId: string | null
  draftWall: DraftWall | null
  selectedOpeningId: string | null
  draftOpening: DraftOpening | null
  selectedItemId: string | null
  selectedStructureId: string | null
  /** The side of a room pointed at in the properties panel. */
  highlightedEdge: { roomId: string; pointId: string } | null
  collidingItemIds: ReadonlySet<string>
  doorBlockedItemIds: ReadonlySet<string>
  windowBlockedItemIds: ReadonlySet<string>
  draftRect: DraftRect | null
  draftPolygon: DraftPolygon | null
  calibration: Calibration | null
  /** A plan image is shown under the rooms, so their fills must let it through. */
  hasUnderlay: boolean
  locale: string
  /** A phone's labels, all placed already: the rooms and the furniture then write none themselves. */
  phoneLabels: ReadonlyArray<PlanLabel> | null
}

/** Rooms, their walls and labels, and the shape being drawn. Never receives pointer events. */
export function RoomsLayer({
  plan,
  viewport,
  selectedRoomId,
  selectedWallId,
  draftWall,
  selectedOpeningId,
  draftOpening,
  selectedItemId,
  selectedStructureId,
  highlightedEdge,
  collidingItemIds,
  doorBlockedItemIds,
  windowBlockedItemIds,
  draftRect,
  draftPolygon,
  calibration,
  hasUnderlay,
  locale,
  phoneLabels,
}: RoomsLayerProps) {
  const obstacles = useMemo(() => captionObstacles(plan.items), [plan.items])
  const hidden = useMemo(() => hiddenItemIds(plan.items), [plan.items])
  // What is there when the canvas opens simply appears; what arrives later lands (A3).
  const [landsAfter] = useState(() => performance.now() + OPENING_MS)
  return (
    <Layer listening={false}>
      {plan.rooms.map((room) => (
        <RoomShape
          key={room.id}
          room={room}
          plan={plan}
          viewport={viewport}
          isSelected={room.id === selectedRoomId}
          isTranslucent={hasUnderlay}
        />
      ))}
      {plan.walls.map((wall) => (
        <FreeWallShape
          key={wall.id}
          wall={wall}
          viewport={viewport}
          isSelected={wall.id === selectedWallId}
        />
      ))}
      {highlightedEdge && (
        <HighlightedEdge
          plan={plan}
          edge={highlightedEdge}
          viewport={viewport}
        />
      )}
      {plan.structures.map((structure) => (
        <ColumnShape
          key={structure.id}
          structure={structure}
          viewport={viewport}
          isSelected={structure.id === selectedStructureId}
        />
      ))}
      {plan.openings.map((opening) => (
        <OpeningShape
          key={opening.id}
          plan={plan}
          opening={opening}
          viewport={viewport}
          tone={opening.id === selectedOpeningId ? 'selected' : 'plan'}
        />
      ))}
      {/* Lower things first: a rug under the table, a lamp on it. */}
      {itemsInDrawOrder(plan.items).map((item) => (
        <ItemShape
          key={item.id}
          item={item}
          viewport={viewport}
          isSelected={item.id === selectedItemId}
          isColliding={collidingItemIds.has(item.id)}
          isBlockingDoor={
            doorBlockedItemIds.has(item.id) || windowBlockedItemIds.has(item.id)
          }
          landsAfter={landsAfter}
          isNamed={phoneLabels === null}
        />
      ))}
      {/* A piece hidden whole under a taller one is outlined over it. */}
      {plan.items
        .filter((item) => hidden.has(item.id))
        .map((item) => (
          <HiddenItemOutline
            key={item.id}
            item={item}
            viewport={viewport}
            color={
              collidingItemIds.has(item.id)
                ? canvasTheme.invalid
                : doorBlockedItemIds.has(item.id) ||
                    windowBlockedItemIds.has(item.id)
                  ? canvasTheme.warning
                  : null
            }
          />
        ))}
      {/* Labels come after the furniture: they must stay readable whatever stands in the room. */}
      {phoneLabels ? (
        <PhoneLabels labels={phoneLabels} />
      ) : (
        plan.rooms.map((room) => (
          <RoomLabels
            key={room.id}
            room={room}
            plan={plan}
            viewport={viewport}
            obstacles={obstacles}
            isSelected={room.id === selectedRoomId}
            locale={locale}
          />
        ))
      )}
      {draftOpening && (
        <DraftOpeningShape
          plan={plan}
          draft={draftOpening}
          viewport={viewport}
        />
      )}
      {draftWall && (
        <DraftWallShape
          draft={draftWall}
          thickness={DEFAULT_PARTITION_THICKNESS}
          viewport={viewport}
          locale={locale}
        />
      )}
      {draftRect && (
        <DraftShape draft={draftRect} viewport={viewport} locale={locale} />
      )}
      {draftPolygon && (
        <DraftPolygonShape
          draft={draftPolygon}
          viewport={viewport}
          locale={locale}
        />
      )}
      {calibration && (
        <CalibrationShape
          calibration={calibration}
          viewport={viewport}
          locale={locale}
        />
      )}
    </Layer>
  )
}
