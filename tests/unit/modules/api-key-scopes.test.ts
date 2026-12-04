import { describe, expect, it } from 'vitest'
import { API_KEY_SCOPES, MAX_API_KEY_SCOPES } from '~/modules/api-keys/types'

// Must match API_KEY_SCOPES in the backend (src/modules/api-keys/api-key.constants.ts).
describe('API key scopes offered by the admin', () => {
  it('include the requirement and note scopes the backend accepts', () => {
    for (const scope of ['requirements:read', 'requirements:write', 'notes:read', 'notes:write']) {
      expect(API_KEY_SCOPES).toContain(scope)
    }
    expect(API_KEY_SCOPES).toHaveLength(23)
    expect(MAX_API_KEY_SCOPES).toBe(23)
    expect(new Set(API_KEY_SCOPES).size).toBe(API_KEY_SCOPES.length)
  })
})
