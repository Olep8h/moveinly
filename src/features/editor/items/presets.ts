import {
  Armchair,
  BedDouble,
  Box,
  PanelTop,
  Shirt,
  Sofa,
  Table,
} from 'lucide-react'
import { m } from '#/paraglide/messages'
import type { LucideIcon } from 'lucide-react'
import type { ItemTemplate } from '../state/editorStore'

/**
 * Starting furniture: typical sizes in millimetres, which the user then adjusts.
 * Colours are light tints of the accent palette (docs/DESIGN.md), so items read as
 * coloured paper shapes on the white rooms. A fuller catalogue comes with M5.
 */
export interface ItemPreset extends Omit<ItemTemplate, 'name'> {
  icon: LucideIcon
  label: () => string
}

export const ITEM_PRESETS: ReadonlyArray<ItemPreset> = [
  {
    kind: 'bed',
    icon: BedDouble,
    label: m.editor_item_bed,
    width: 1600,
    depth: 2000,
    height: 450,
    color: '#cfe6fa',
  },
  {
    kind: 'sofa',
    icon: Sofa,
    label: m.editor_item_sofa,
    width: 2200,
    depth: 950,
    height: 850,
    color: '#fbc1b8',
  },
  {
    kind: 'table',
    icon: Table,
    label: m.editor_item_table,
    width: 1400,
    depth: 800,
    height: 750,
    color: '#e0cdbf',
  },
  {
    kind: 'chair',
    icon: Armchair,
    label: m.editor_item_chair,
    width: 450,
    depth: 500,
    height: 850,
    color: '#e0cdbf',
  },
  {
    kind: 'wardrobe',
    icon: Shirt,
    label: m.editor_item_wardrobe,
    width: 1500,
    depth: 600,
    height: 2200,
    color: '#ffe0a0',
  },
  {
    kind: 'dresser',
    icon: PanelTop,
    label: m.editor_item_dresser,
    width: 1000,
    depth: 450,
    height: 850,
    color: '#f3d691',
  },
  {
    kind: 'generic',
    icon: Box,
    label: m.editor_item_generic,
    width: 1000,
    depth: 600,
    height: 800,
    color: '#e5e3e0',
  },
]

/** What `addItem` needs for a preset: the name is its label in the current language. */
export function templateOf(preset: ItemPreset): ItemTemplate {
  const { icon: _icon, label, ...sizes } = preset
  return { ...sizes, name: label() }
}
