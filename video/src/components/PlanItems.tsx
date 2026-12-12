import { ItemShape } from './ItemShape'
import type { PlanDrawing } from '../plan/drawing'
import type { PlanState } from '../plan/planState'

/** The furniture that is on the plan, from the lowest up (plan millimetres). */
export function PlanItems(props: {
  drawing: PlanDrawing
  state: Pick<PlanState, 'items' | 'marks'>
  scale: number
}) {
  const shown = props.drawing.items
    .filter((item) => item.id in props.state.items)
    .sort(
      (a, b) =>
        a.item.elevation + a.item.height - (b.item.elevation + b.item.height),
    )
  return shown.map((item) => (
    <ItemShape
      key={item.id}
      drawing={item}
      landed={props.state.items[item.id] ?? 0}
      mark={props.state.marks[item.id]}
      scale={props.scale}
    />
  ))
}
