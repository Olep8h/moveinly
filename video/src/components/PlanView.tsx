import { useId } from 'react'
import { FRAME, PLAN_FADE } from '../layout/frame'
import { PlanDimensions } from './PlanDimensions'
import { PlanFloors } from './PlanFloors'
import { PlanGrid } from './PlanGrid'
import { PlanItems } from './PlanItems'
import { PlanOpenings } from './PlanOpenings'
import { PlanWalls } from './PlanWalls'
import { RoomLabels } from './RoomLabels'
import type { Viewport } from '#/domain'
import type { PlanDrawing } from '../plan/drawing'
import type { PlanState } from '../plan/planState'
import type { Locale } from '../text/messages'
import type { ReactNode } from 'react'

/**
 * The plan as the editor shows it, over the whole frame: the grid, floors, walls, doors and
 * windows, furniture, then the rooms' names on top. `children` are drawn in plan millimetres over
 * the furniture (a ghost, a tag).
 */
export function PlanView(props: {
  drawing: PlanDrawing
  viewport: Viewport
  state: PlanState
  locale: Locale
  grid?: number
  children?: ReactNode
}) {
  const { viewport, drawing, state } = props
  const id = useId()
  const fade = `${id}-fade`
  const mask = `${id}-mask`
  return (
    <svg
      width={FRAME.width}
      height={FRAME.height}
      viewBox={`0 0 ${FRAME.width} ${FRAME.height}`}
      style={{ position: 'absolute', inset: 0 }}
    >
      <defs>
        <linearGradient
          id={fade}
          gradientUnits="userSpaceOnUse"
          x1={0}
          y1={PLAN_FADE.from}
          x2={0}
          y2={PLAN_FADE.to}
        >
          <stop offset={0} stopColor="#fff" stopOpacity={0} />
          <stop offset={1} stopColor="#fff" stopOpacity={1} />
        </linearGradient>
        <mask
          id={mask}
          maskUnits="userSpaceOnUse"
          x={0}
          y={0}
          width={FRAME.width}
          height={FRAME.height}
        >
          <rect
            width={FRAME.width}
            height={FRAME.height}
            fill={`url(#${fade})`}
          />
        </mask>
      </defs>
      <PlanGrid viewport={viewport} opacity={props.grid ?? 1} />
      <g mask={`url(#${mask})`}>
        <g
          transform={`translate(${viewport.offsetX} ${viewport.offsetY}) scale(${viewport.scale})`}
        >
          <PlanFloors drawing={drawing} floors={state.floors} />
          <PlanWalls drawing={drawing} walls={state.walls} />
          <PlanOpenings
            drawing={drawing}
            openings={state.openings}
            scale={viewport.scale}
          />
          <PlanItems drawing={drawing} state={state} scale={viewport.scale} />
          {props.children}
        </g>
        <PlanDimensions
          drawing={drawing}
          viewport={viewport}
          shown={state.dimensions}
          locale={props.locale}
        />
        <RoomLabels
          drawing={drawing}
          viewport={viewport}
          labels={state.labels}
          locale={props.locale}
        />
      </g>
    </svg>
  )
}
