export interface Page<T> {
  items: T[]
  total: number
  page: number
  limit: number
  /** Whatever the backend sends beside the list, such as `unreadCount`. */
  extra: Record<string, unknown>
}

/**
 * Reads a paginated list from a backend response, in either of its shapes:
 * `{ data: T[], pagination }`, or wrapped once more as
 * `{ data: { data: T[], pagination, ...extra } }` (notifications, which also
 * carry `unreadCount`).
 */
export function readPage<T = unknown>(response: unknown, defaultLimit = 10): Page<T> {
  const body = (response ?? {}) as Record<string, any>
  const data = body.data
  const nested = data && !Array.isArray(data) && typeof data === 'object' && Array.isArray(data.data)
  const items: T[] = nested ? data.data : Array.isArray(data) ? data : []
  const pagination = (nested ? data.pagination : body.pagination) ?? {}
  const extra: Record<string, unknown> = {}
  if (nested) {
    for (const [key, value] of Object.entries(data)) {
      if (key !== 'data' && key !== 'pagination') extra[key] = value
    }
  }
  return {
    items,
    total: pagination.total ?? items.length,
    page: pagination.page ?? 1,
    limit: pagination.limit ?? defaultLimit,
    extra,
  }
}
