// The icon of each room of the furniture list, in the editor and on `/catalog` (lucide, decorative).
import {
  Armchair,
  Bath,
  BedDouble,
  CookingPot,
  DoorOpen,
  Lamp,
  Laptop,
  Shapes,
  UtensilsCrossed,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { ItemCategory } from './catalogue'

export const CATEGORY_ICONS: Record<ItemCategory, LucideIcon> = {
  living: Armchair,
  bedroom: BedDouble,
  kitchen: CookingPot,
  dining: UtensilsCrossed,
  work: Laptop,
  hall: DoorOpen,
  bathroom: Bath,
  lighting: Lamp,
  other: Shapes,
}
