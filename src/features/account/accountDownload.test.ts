import { describe, expect, it } from 'vitest'
import { collectAccountData } from './accountDownload'
import type { AccountDataSources } from './accountDownload'

const PROJECT = {
  id: 'p1',
  name: 'Flat',
  createdAt: 1,
  updatedAt: 2,
  plan: { schemaVersion: 7 },
}

function sources(
  over: Partial<AccountDataSources<typeof PROJECT>> = {},
): AccountDataSources<typeof PROJECT> {
  return {
    pull: async () => 'done',
    list: async () => [PROJECT],
    taste: async () => null,
    market: async () => 'cz',
    gettingStarted: async () => ({
      dismissed: false,
      choseFromCatalogue: true,
    }),
    aiAccess: async () => null,
    ...over,
  }
}

describe('collectAccountData', () => {
  it('is complete when the account answered everything', async () => {
    const result = await collectAccountData(sources())
    expect(result.kind).toBe('complete')
    if (result.kind === 'failed') throw new Error('unexpected')
    expect(result.data.projects).toEqual([PROJECT])
    expect(result.data.market).toBe('cz')
  })

  it('is partial when the account could not be asked for its projects', async () => {
    const offline = await collectAccountData(
      sources({ pull: async () => 'offline' }),
    )
    expect(offline.kind).toBe('partial')
    const thrown = await collectAccountData(
      sources({
        pull: () => Promise.reject(new Error('network')),
      }),
    )
    expect(thrown.kind).toBe('partial')
    if (thrown.kind === 'failed') throw new Error('unexpected')
    expect(thrown.data.projects).toEqual([PROJECT])
  })

  it('is partial when a setting could not be read, and leaves it out', async () => {
    const result = await collectAccountData(
      sources({ taste: () => Promise.reject(new Error('503')) }),
    )
    expect(result.kind).toBe('partial')
    if (result.kind === 'failed') throw new Error('unexpected')
    expect(result.data.taste).toBeNull()
  })

  it('fails when this browser cannot list the projects: nothing is downloaded', async () => {
    const result = await collectAccountData(
      sources({ list: () => Promise.reject(new Error('IndexedDB')) }),
    )
    expect(result.kind).toBe('failed')
  })

  it('a pull that is only "not sent" is complete: every project is here', async () => {
    const result = await collectAccountData(
      sources({ pull: async () => 'not-sent' }),
    )
    expect(result.kind).toBe('complete')
  })

  it('carries the AI access record, and is partial when it could not be read', async () => {
    const record = { email: 'ann@example.com', attempts: [] }
    const complete = await collectAccountData(
      sources({ aiAccess: async () => record }),
    )
    if (complete.kind === 'failed') throw new Error('unexpected')
    expect(complete.data.aiAccess).toEqual(record)
    const failed = await collectAccountData(
      sources({ aiAccess: () => Promise.reject(new Error('503')) }),
    )
    expect(failed.kind).toBe('partial')
  })
})
