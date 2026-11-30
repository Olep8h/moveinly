import { describe, expect, it } from 'vitest'

import cs from '../../../messages/cs.json'
import en from '../../../messages/en.json'

describe('message catalogs', () => {
  it('cs has exactly the same keys as en', () => {
    expect(Object.keys(cs).sort()).toEqual(Object.keys(en).sort())
  })

  it('says projects live in the account, not in one browser', () => {
    expect(en.projects_not_found_text).not.toMatch(/browser/)
    expect(en.projects_not_found_text).toMatch(/account/)
    expect(en.catalog_choose_project_none).not.toMatch(/browser/)
    expect(en.projects_delete_text).toMatch(/your account/)
    expect(cs.projects_not_found_text).not.toMatch(/prohlížeč/)
    expect(cs.projects_not_found_text).toMatch(/účtu/)
    expect(cs.catalog_choose_project_none).not.toMatch(/prohlížeč/)
    expect(cs.projects_delete_text).toMatch(/vašeho účtu/)
  })

  it('has no empty translations', () => {
    for (const catalog of [en, cs]) {
      for (const [key, value] of Object.entries(catalog)) {
        expect(value.trim(), key).not.toBe('')
      }
    }
  })
})
