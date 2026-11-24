// The words the quiz screens use for its tags, in the current language.
import { m } from '#/paraglide/messages'
import type { MaterialId, PaletteId, RoomType, StyleId } from '#/domain'

const STYLE_NAMES: Record<StyleId, () => string> = {
  scandinavian: m.style_name_scandinavian,
  japandi: m.style_name_japandi,
  minimal: m.style_name_minimal,
  'mid-century': m.style_name_mid_century,
  industrial: m.style_name_industrial,
  boho: m.style_name_boho,
  classic: m.style_name_classic,
  rustic: m.style_name_rustic,
}

const PALETTE_NAMES: Record<PaletteId, () => string> = {
  light: m.style_palette_light,
  neutral: m.style_palette_neutral,
  warm: m.style_palette_warm,
  dark: m.style_palette_dark,
  colourful: m.style_palette_colourful,
}

const MATERIAL_NAMES: Record<MaterialId, () => string> = {
  'light-wood': m.style_material_light_wood,
  'dark-wood': m.style_material_dark_wood,
  wood: m.style_material_wood,
  fabric: m.style_material_fabric,
  leather: m.style_material_leather,
  metal: m.style_material_metal,
  rattan: m.style_material_rattan,
  brick: m.style_material_brick,
  stone: m.style_material_stone,
  plaster: m.style_material_plaster,
}

const ROOM_NAMES: Record<RoomType, () => string> = {
  living: m.style_room_living,
  bedroom: m.style_room_bedroom,
  kitchen: m.style_room_kitchen,
}

export const styleName = (id: StyleId) => STYLE_NAMES[id]()
export const paletteName = (id: PaletteId) => PALETTE_NAMES[id]()
export const materialName = (id: MaterialId) => MATERIAL_NAMES[id]()
export const roomName = (room: RoomType) => ROOM_NAMES[room]()
