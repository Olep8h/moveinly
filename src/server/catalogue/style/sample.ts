// The products of the style measurement: a labelled sample spread evenly over kinds of furniture
// and, within a kind, over shops in proportion; and a random sample for the per-style statistics.
// One product per group of variants; a fixed seed draws the same again. The labelled sample comes
// shuffled, so the owner does not label one kind after another (owner, 2026-11-27).
import { seededRandom, shuffled } from './random'

export type KindGroup =
  | 'sofas'
  | 'beds'
  | 'tables'
  | 'chairs'
  | 'storage'
  | 'lighting'
  | 'rugs'
  | 'other'

const GROUPS: readonly KindGroup[] = [
  'sofas',
  'beds',
  'tables',
  'chairs',
  'storage',
  'lighting',
  'rugs',
  'other',
]

export const KIND_GROUP: Record<string, KindGroup> = {
  sofa: 'sofas',
  sofa_small: 'sofas',
  sofa_bed: 'sofas',
  sofa_corner: 'sofas',
  sofa_u: 'sofas',
  bed: 'beds',
  bed_single: 'beds',
  table: 'tables',
  table_round: 'tables',
  coffee_table: 'tables',
  desk: 'tables',
  chair: 'chairs',
  armchair: 'chairs',
  bar_stool: 'chairs',
  office_chair: 'chairs',
  pouf: 'chairs',
  bench: 'chairs',
  wardrobe: 'storage',
  dresser: 'storage',
  sideboard: 'storage',
  bookshelf: 'storage',
  shelf: 'storage',
  tv_stand: 'storage',
  shoe_cabinet: 'storage',
  bathroom_cabinet: 'storage',
  nightstand: 'storage',
  pendant_lamp: 'lighting',
  ceiling_lamp: 'lighting',
  floor_lamp: 'lighting',
  table_lamp: 'lighting',
  rug: 'rugs',
  mirror: 'other',
}

export interface Candidate {
  id: string
  groupId: string | null
  shop: string
  kind: string
  name: string
  imageUrl: string
  colour: string | null
  materials: string[]
  palette: string | null
}

const kindGroupOf = (candidate: Candidate): KindGroup =>
  KIND_GROUP[candidate.kind] ?? 'other'

/** A picture's path without its host: Bonami.cz and .sk serve the same picture from two hosts. */
export function pictureKey(imageUrl: string): string {
  try {
    return new URL(imageUrl).pathname
  } catch {
    return imageUrl
  }
}

/**
 * One product per group of variants and per picture, picked at random: the same product sold in
 * two shops (Bonami.cz and .sk, Kondela CZ and SK) is one product to label.
 */
function onePerGroup(
  candidates: Candidate[],
  random: () => number,
): Candidate[] {
  const seen = new Set<string>()
  return shuffled(candidates, random).filter((candidate) => {
    const keys = [
      candidate.groupId ?? `id:${candidate.id}`,
      `picture:${pictureKey(candidate.imageUrl)}`,
    ]
    if (keys.some((key) => seen.has(key))) return false
    for (const key of keys) seen.add(key)
    return true
  })
}

/** Shares of `total` in proportion to `counts`, by largest remainder. */
function proportional(counts: number[], total: number): number[] {
  const sum = counts.reduce((a, b) => a + b, 0)
  if (sum === 0) return counts.map(() => 0)
  const exact = counts.map((count) => (count * total) / sum)
  const shares = exact.map(Math.floor)
  let left = total - shares.reduce((a, b) => a + b, 0)
  const byRemainder = exact
    .map((value, index) => ({ index, rest: value - Math.floor(value) }))
    .sort((a, b) => b.rest - a.rest)
  for (const { index } of byRemainder) {
    if (left === 0) break
    shares[index]++
    left--
  }
  return shares
}

/** How many of each kind group: even, a short group gives all it has and the others fill up. */
function quotas(available: number[], size: number): number[] {
  const taken = available.map(() => 0)
  let left = Math.min(
    size,
    available.reduce((a, b) => a + b, 0),
  )
  while (left > 0) {
    const open = taken
      .map((count, index) => index)
      .filter((index) => taken[index] < available[index])
    const each = Math.max(1, Math.floor(left / open.length))
    for (const index of open) {
      const add = Math.min(each, available[index] - taken[index], left)
      taken[index] += add
      left -= add
      if (left === 0) break
    }
  }
  return taken
}

export function drawSample(
  candidates: Candidate[],
  size: number,
  seed: number,
): Candidate[] {
  const random = seededRandom(seed)
  const pool = onePerGroup(candidates, random)
  const byGroup = GROUPS.map((group) =>
    pool.filter((candidate) => kindGroupOf(candidate) === group),
  )
  const counts = quotas(
    byGroup.map((items) => items.length),
    size,
  )
  const chosen = byGroup.flatMap((items, index) => {
    const shops = [...new Set(items.map((item) => item.shop))].sort()
    const perShop = shops.map((shop) =>
      items.filter((item) => item.shop === shop),
    )
    const shares = proportional(
      perShop.map((list) => list.length),
      counts[index],
    )
    return perShop.flatMap((list, shop) => list.slice(0, shares[shop]))
  })
  return shuffled(chosen, random)
}

export function drawRandom(
  candidates: Candidate[],
  size: number,
  seed: number,
): Candidate[] {
  return onePerGroup(candidates, seededRandom(seed)).slice(0, size)
}
