// The icon of each room group in the kinds list on `/catalog` (lucide, decorative).
import {
  Bath,
  BedDouble,
  Lamp,
  Laptop,
  Sofa,
  UtensilsCrossed,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { KindGroupId } from './kindGroups'

export const KIND_GROUP_ICONS: Record<KindGroupId, LucideIcon> = {
  living: Sofa,
  bedroom: BedDouble,
  dining: UtensilsCrossed,
  study: Laptop,
  'hall-bath': Bath,
  lighting: Lamp,
}
