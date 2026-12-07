import { describe, expect, it } from 'vitest'
import { outcomeOf } from './outcome'

const body = (type: string, message: string) =>
  JSON.stringify({ type: 'error', error: { type, message } })

describe('outcomeOf', () => {
  it.each([
    [429, body('rate_limit_error', 'Slow down'), 'rate-limited'],
    [529, body('overloaded_error', 'Overloaded'), 'overloaded'],
    [500, body('api_error', 'Internal'), 'server'],
    [503, 'Service Unavailable', 'server'],
    [401, body('authentication_error', 'invalid x-api-key'), 'auth'],
    [403, body('permission_error', 'No'), 'auth'],
    [
      400,
      body(
        'invalid_request_error',
        'You have reached your specified workspace API usage limits.',
      ),
      'spend-limit',
    ],
    [
      400,
      body('invalid_request_error', 'Your credit balance is too low.'),
      'spend-limit',
    ],
    [400, body('invalid_request_error', 'image too large'), 'invalid-request'],
    [413, 'too large', 'invalid-request'],
    [418, '', 'http-418'],
  ])('gives back %i (%s) as unavailable: %s', (status, text, error) => {
    expect(outcomeOf(status, text)).toEqual({
      counted: false,
      reason: 'unavailable',
      error,
    })
  })
})
