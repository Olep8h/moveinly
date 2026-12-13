// A variant's scenes laid one after another, and what each needs to know of its neighbours.
import { SCENES, VARIANTS } from './scenes'
import type { Scene, VariantId } from './scenes'

export interface Placed {
  scene: Scene
  /** The first frame of the scene in the video. */
  from: number
  /** The caption is already on screen (the scene before had the same one): it does not come in again. */
  captionStays: boolean
  /** The next scene has the same caption: it does not go out. */
  captionGoesOn: boolean
}

export function sceneById(id: string): Scene {
  const scene = SCENES.find((each) => each.id === id)
  if (!scene) throw new Error(`No scene "${id}"`)
  return scene
}

export function timelineOf(variant: VariantId): Placed[] {
  return placeScenes(VARIANTS[variant].map(sceneById))
}

/** Scenes laid one after another, each as long as it says. */
export function placeScenes(scenes: readonly Scene[]): Placed[] {
  let from = 0
  return scenes.map((scene, index) => {
    const caption = scene.texts.caption
    const placed: Placed = {
      scene,
      from,
      captionStays:
        caption !== undefined && scenes[index - 1]?.texts.caption === caption,
      captionGoesOn:
        caption !== undefined && scenes[index + 1]?.texts.caption === caption,
    }
    from += scene.durationInFrames
    return placed
  })
}

export function durationOf(variant: VariantId): number {
  return VARIANTS[variant]
    .map(sceneById)
    .reduce((total, scene) => total + scene.durationInFrames, 0)
}

/**
 * The frame to show a scene by in a still: late in it, once everything has come in, before
 * anything goes out.
 */
export function stillFrameOf(placed: Placed): number {
  return placed.from + Math.round(placed.scene.durationInFrames * 0.82)
}
