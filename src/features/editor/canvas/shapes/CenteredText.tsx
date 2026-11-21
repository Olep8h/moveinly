import { Text } from 'react-konva'
import { canvasTheme } from '../../theme'
import { LABEL_FONT_SIZE, LABEL_BOX_WIDTH } from './metrics'

/** Text centred on a point. */
export function CenteredText(props: {
  x: number
  y: number
  text: string
  color: string
  bold?: boolean
  /** Longer text is cut off with an ellipsis. */
  maxWidth?: number
}) {
  const width = props.maxWidth ?? LABEL_BOX_WIDTH
  return (
    <Text
      x={props.x}
      y={props.y}
      width={width}
      offsetX={width / 2}
      wrap="none"
      ellipsis={props.maxWidth !== undefined}
      offsetY={LABEL_FONT_SIZE / 2}
      align="center"
      text={props.text}
      fontSize={LABEL_FONT_SIZE}
      fontFamily={canvasTheme.fontFamily}
      fontStyle={props.bold ? '500' : 'normal'}
      fill={props.color}
    />
  )
}
