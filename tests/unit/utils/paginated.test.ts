import { describe, expect, it } from 'vitest'
import { readPage } from '~/utils/paginated'

describe('readPage', () => {
  const items = [{ id: 'a' }, { id: 'b' }]

  it('reads a flat list with the pagination beside it', () => {
    const response = { success: true, data: items, pagination: { total: 12, page: 2, limit: 2, totalPages: 6 } }
    expect(readPage(response)).toEqual({ items, total: 12, page: 2, limit: 2, extra: {} })
  })

  it('reads a list wrapped once more, with what comes beside it (unreadCount)', () => {
    const response = { success: true, data: { data: items, unreadCount: 3, pagination: { total: 9, page: 1, limit: 20 } } }
    expect(readPage(response)).toEqual({ items, total: 9, page: 1, limit: 20, extra: { unreadCount: 3 } })
  })

  it('without pagination: the list length, page 1, and the given limit', () => {
    expect(readPage({ success: true, data: items }, 10)).toEqual({ items, total: 2, page: 1, limit: 10, extra: {} })
  })

  it('an empty or failed response is an empty page', () => {
    expect(readPage({ success: false })).toEqual({ items: [], total: 0, page: 1, limit: 10, extra: {} })
    expect(readPage(null)).toEqual({ items: [], total: 0, page: 1, limit: 10, extra: {} })
  })
})
