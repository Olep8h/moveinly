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
        null,
        null,
        null,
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
      tasteProfile: null,
      catalogueMarket: null,
      gettingStarted: null,
      aiAccess: null,
    })
  })

  it('carries the taste profile, with its date as text', () => {
    const taste = {
      answers: { quizVersion: 1 as const, picks: {} as never },
      profile: {
        quizVersion: 1,
        styles: {} as never,
        palettes: {} as never,
        materials: {},
      },
      updatedAt: Date.UTC(2026, 10, 24, 9),
    }
    const exported = accountExportOf(
      { email: 'ann@example.com', name: 'Ann' },
      [],
      taste,
      null,
      null,
      new Date(Date.UTC(2026, 10, 25)),
    )
    expect(exported.tasteProfile).toEqual({
      answers: taste.answers,
      profile: taste.profile,
      updatedAt: '2026-11-24T09:00:00.000Z',
    })
  })

  it("carries the catalogue's market the person chose", () => {
    expect(
      accountExportOf(
        { email: 'ann@example.com', name: 'Ann' },
        [],
        null,
        'sk',
        null,
        new Date(Date.UTC(2026, 10, 30)),
      ).catalogueMarket,
    ).toBe('sk')
  })

  it('carries the getting-started flags', () => {
    expect(
      accountExportOf(
        { email: 'ann@example.com', name: 'Ann' },
        [],
        null,
        null,
        { dismissed: true, choseFromCatalogue: false },
        new Date(Date.UTC(2026, 10, 30)),
      ).gettingStarted,
    ).toEqual({ dismissed: true, choseFromCatalogue: false })
  })

  it('carries the AI access record as the server gave it', () => {
    const record = { email: 'ann@example.com', attempts: [] }
    const exported = accountExportOf(
      { email: 'ann@example.com', name: 'Ann' },
      [],
      null,
      null,
      null,
      new Date(Date.UTC(2026, 11, 7)),
      record,
    )
    expect(exported.aiAccess).toEqual(record)
  })
})
