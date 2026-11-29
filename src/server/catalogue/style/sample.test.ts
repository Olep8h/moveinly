import { describe, expect, it } from 'vitest'
import { KIND_GROUP, drawRandom, drawSample } from './sample'
import type { Candidate } from './sample'

const KINDS_BY_GROUP: Record<string, string[]> = {
  sofas: ['sofa', 'sofa_corner'],
  beds: ['bed'],
  tables: ['table', 'coffee_table'],
  chairs: ['chair', 'armchair'],
  storage: ['wardrobe', 'dresser'],
  lighting: ['floor_lamp'],
  rugs: ['rug'],
  other: ['mirror'],
}
const SHOPS = ['bonami-cz', 'kondela-cz', 'nejlevnejsinabytek-cz']

function candidates(perGroup: number, rugs = perGroup): Candidate[] {
  return Object.entries(KINDS_BY_GROUP).flatMap(([group, kinds]) =>
    Array.from({ length: group === 'rugs' ? rugs : perGroup }, (_, index) => ({
      id: `${group}-${index}`,
      // Variants: two products share a group.
      groupId: `${group}-g${Math.floor(index / 2)}`,
      shop: SHOPS[index % SHOPS.length],
      kind: kinds[index % kinds.length],
      name: `${group} ${index}`,
      imageUrl: `https://example.cz/${group}-${index}.jpg`,
      colour: null,
      materials: [],
      palette: null,
    })),
  )
}
const groupOf = (candidate: Candidate) => KIND_GROUP[candidate.kind]

describe('drawSample', () => {
  it('25 per kind group, one per group of variants', () => {
    const sample = drawSample(candidates(200), 200, 1)
    expect(sample).toHaveLength(200)
    for (const group of Object.keys(KINDS_BY_GROUP))
      expect(sample.filter((item) => groupOf(item) === group)).toHaveLength(25)
    const groups = sample.map((item) => item.groupId)
    expect(new Set(groups).size).toBe(groups.length)
  })

  it('the same seed draws the same products in the same order; another seed others', () => {
    const all = candidates(200)
    const ids = (seed: number) =>
      drawSample(all, 200, seed).map((item) => item.id)
    expect(ids(7)).toEqual(ids(7))
    expect(ids(8)).not.toEqual(ids(7))
  })

  it('a short kind group gives all it has, the others fill up', () => {
    const sample = drawSample(candidates(200, 10), 200, 1)
    expect(sample).toHaveLength(200)
    // 10 rugs make 5 groups of variants.
    expect(sample.filter((item) => groupOf(item) === 'rugs')).toHaveLength(5)
  })

  it('comes mixed, not group by group', () => {
    const first = drawSample(candidates(200), 200, 1).slice(0, 25)
    expect(new Set(first.map(groupOf)).size).toBeGreaterThanOrEqual(4)
  })
  it('the same picture is one product, even across shops (Bonami.cz and .sk, Kondela CZ and SK)', () => {
    const twins: Candidate[] = Array.from({ length: 40 }, (_, index) => ({
      id: `${index % 2 ? 'bonami-sk' : 'bonami-cz'}:${Math.floor(index / 2)}`,
      groupId: null,
      shop: index % 2 ? 'bonami-sk' : 'bonami-cz',
      kind: 'sofa',
      name: 'sofa',
      imageUrl: `https://1.bonami.${index % 2 ? 'sk' : 'cz'}/images/${Math.floor(index / 2)}.jpeg`,
      colour: null,
      materials: [],
      palette: null,
    }))
    const sample = drawSample(twins, 200, 1)
    expect(sample).toHaveLength(20)
    expect(drawRandom(twins, 200, 1)).toHaveLength(20)
  })
})

describe('drawRandom', () => {
  it('one per group of variants, as many as asked', () => {
    const sample = drawRandom(candidates(200), 300, 3)
    expect(sample).toHaveLength(300)
    expect(new Set(sample.map((item) => item.groupId)).size).toBe(300)
  })
})
