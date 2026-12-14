import { describe, expect, it } from 'vitest'
import {
  ageVersion,
  atLeast,
  clientMajor,
  isPostQuantumRecipient,
  serverMajor,
} from './versions'

describe('versions', () => {
  it('reads pg_dump', () => {
    expect(
      clientMajor('pg_dump (PostgreSQL) 18.1 (Debian 18.1-1.pgdg13+2)\n'),
    ).toBe(18)
    expect(clientMajor('pg_dump (PostgreSQL) 19devel')).toBe(19)
    expect(clientMajor('something else')).toBeNull()
  })

  it('reads the server', () => {
    expect(serverMajor('180007\n')).toBe(18)
    expect(serverMajor('170004')).toBe(17)
    expect(serverMajor('')).toBeNull()
    expect(serverMajor('90624')).toBeNull()
  })

  it('reads age and compares', () => {
    expect(ageVersion('v1.4.0\n')).toEqual([1, 4, 0])
    expect(ageVersion('1.3.1')).toEqual([1, 3, 1])
    expect(ageVersion('(devel)')).toBeNull()
    expect(atLeast([1, 4, 0], [1, 3, 0])).toBe(true)
    expect(atLeast([1, 3, 0], [1, 3, 0])).toBe(true)
    expect(atLeast([1, 2, 9], [1, 3, 0])).toBe(false)
    expect(atLeast([2, 0, 0], [1, 3, 0])).toBe(true)
  })

  it('knows a post-quantum recipient', () => {
    expect(isPostQuantumRecipient(`age1pq1${'q'.repeat(1952)}\n`)).toBe(true)
    expect(
      isPostQuantumRecipient(
        'age1ql3z7hjy54pw3hyww5ayyfg7zqgvc7w3j2elw8zmrj2kg5sfn9aqmcac8p',
      ),
    ).toBe(false)
    expect(isPostQuantumRecipient('AGE-SECRET-KEY-PQ-1ABC')).toBe(false)
    expect(isPostQuantumRecipient('')).toBe(false)
  })
})
