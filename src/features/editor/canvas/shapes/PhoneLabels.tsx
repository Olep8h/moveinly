import { Group, Rect } from 'react-konva'
import { canvasTheme } from '../../theme'
import { LABEL_LINE_PX } from '../../phone/planLabels'
import { CenteredText } from './CenteredText'
import type { PlanLabel } from '../../phone/planLabels'

/** The labels of a phone's plan, where `planLabels` put them: none over another, none cut off. */
export function PhoneLabels(props: { labels: ReadonlyArray<PlanLabel> }) {
  return props.labels.map((label) => (
    <Group key={label.id} x={label.x} y={label.y}>
      {label.hasBacking && (
        <Rect
          x={-label.width / 2}
          y={-label.height / 2}
          width={label.width}
          height={label.height}
          cornerRadius={4}
          fill={canvasTheme.captionBacking}
        />
      )}
      {label.lines.map((line, index) => (
        <CenteredText
          key={index}
          x={0}
          y={(index - (label.lines.length - 1) / 2) * LABEL_LINE_PX}
          text={line.text}
          color={
            line.tone === 'detail' ? canvasTheme.label : canvasTheme.labelStrong
          }
          bold={line.tone === 'name'}
        />
      ))}
    </Group>
  ))
}
