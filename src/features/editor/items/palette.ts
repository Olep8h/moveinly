import { m } from '#/paraglide/messages'

/**
 * Colours a furniture item can have: light tints of the accent palette in docs/DESIGN.md.
 * A fixed set rather than a free colour picker keeps the plan readable, and the colours will carry over to 3D.
 */
export const ITEM_COLORS: ReadonlyArray<{
  value: string
  label: () => string
}> = [
  { value: '#cfe6fa', label: m.editor_color_blue },
  { value: '#fbc1b8', label: m.editor_color_coral },
  { value: '#e0cdbf', label: m.editor_color_brown },
  { value: '#ffe0a0', label: m.editor_color_yellow },
  { value: '#f3d691', label: m.editor_color_ochre },
  { value: '#e5e3e0', label: m.editor_color_grey },
  { value: '#d3d4e8', label: m.editor_color_violet },
  { value: '#ffffff', label: m.editor_color_white },
]
