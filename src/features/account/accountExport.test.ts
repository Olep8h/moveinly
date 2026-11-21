import { describe, expect, it } from 'vitest'
import { accountExportOf } from './accountExport'

describe('accountExportOf', () => {
  it('lists the account and its projects, with dates a person can read', () => {
    const plan = { schemaVersion: 5 }
    expect(
      accountExportOf(
        { email: 'ann@example.com', name: 'Ann' },
        [
          {
            id: 'p1',
            name: 'Flat',
            createdAt: Date.UTC(2026, 10, 1),
            updatedAt: Date.UTC(2026, 10, 2, 12),
            plan,
          },
        ],
        new Date(Date.UTC(2026, 10, 21)),
      ),
    ).toEqual({
      format: 'moveinly-account-export',
      exportedAt: '2026-11-21T00:00:00.000Z',
      account: { email: 'ann@example.com', name: 'Ann' },
      projects: [
        {
          id: 'p1',
          name: 'Flat',
          createdAt: '2026-11-01T00:00:00.000Z',
          updatedAt: '2026-11-02T12:00:00.000Z',
          plan,
        },
      ],
    })
  })
})
