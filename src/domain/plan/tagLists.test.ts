import { describe, expect, it } from 'vitest'
import { MATERIAL_IDS, PALETTE_IDS } from '../taste/styles'
import { CURRENT_SCHEMA_VERSION } from './schema'
import { TAG_LISTS_BY_SCHEMA_VERSION } from './tagLists.fixture'

const HOW_TO =
  'change the plan schema version and add a migration (src/domain/plan/migrations.ts), ' +
  'then add the new lists here for the new version (src/domain/plan/tagLists.fixture.ts)'

/** The order of a list is not part of the schema: only which values it accepts. */
const sorted = (list: readonly string[]): string[] => [...list].sort()

describe('the B6 tag lists in the plan schema', () => {
  const frozen = TAG_LISTS_BY_SCHEMA_VERSION[CURRENT_SCHEMA_VERSION]

  it('are recorded for the current schema version', () => {
    expect(
      frozen,
      `no tag lists for schema version ${CURRENT_SCHEMA_VERSION}: add the current PALETTE_IDS and MATERIAL_IDS to src/domain/plan/tagLists.fixture.ts`,
    ).toBeDefined()
  })

  it('PALETTE_IDS has not changed without a new schema version', () => {
    expect(
      sorted(PALETTE_IDS),
      `PALETTE_IDS differs from what schema version ${CURRENT_SCHEMA_VERSION} accepts: ${HOW_TO}`,
    ).toEqual(sorted(frozen?.palette ?? []))
  })

  it('MATERIAL_IDS has not changed without a new schema version', () => {
    expect(
      sorted(MATERIAL_IDS),
      `MATERIAL_IDS differs from what schema version ${CURRENT_SCHEMA_VERSION} accepts: ${HOW_TO}`,
    ).toEqual(sorted(frozen?.materials ?? []))
  })
})
