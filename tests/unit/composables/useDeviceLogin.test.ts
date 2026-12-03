import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useDeviceLogin } from '~/modules/auth/composables/useDeviceLogin'

const fetchMock = vi.hoisted(() => vi.fn())
const refreshAccessToken = vi.hoisted(() => vi.fn())
const logout = vi.hoisted(() => vi.fn())
const accessToken = vi.hoisted(() => ({ value: 'jwt-1' }))

vi.mock('~/modules/auth/composables/useAuth', () => ({
  useAuth: () => ({ accessToken, refreshAccessToken, logout }),
}))

vi.mock('#app', () => ({
  useRuntimeConfig: () => ({ public: { apiUrl: 'https://api.test/api' } }),
}))

const request = {
  userCode: 'WDJB-MJHT',
  clientName: 'TaskBoard @ laptop',
  requestIp: '127.0.0.1',
  requestUserAgent: 'taskboard-tui/1.0',
  createdAt: '2026-12-03T10:00:00.000Z',
  expiresAt: '2026-12-03T10:10:00.000Z',
}

const httpError = (statusCode: number, message?: string) =>
  Object.assign(new Error('http'), {
    statusCode,
    data: message ? { error: { message } } : undefined,
  })

beforeEach(() => {
  vi.clearAllMocks()
  accessToken.value = 'jwt-1'
  vi.stubGlobal('$fetch', fetchMock)
})

describe('useDeviceLogin', () => {
  it('normalizes what the user types into XXXX-XXXX', () => {
    const { normalizeCode } = useDeviceLogin()
    expect(normalizeCode('wdjbmjht')).toBe('WDJB-MJHT')
    expect(normalizeCode(' wdjb mjht ')).toBe('WDJB-MJHT')
    expect(normalizeCode('WDJB-MJHT')).toBe('WDJB-MJHT')
    expect(normalizeCode('WDJ')).toBe('WDJ')
  })

  it('looks up the device request with the user JWT', async () => {
    fetchMock.mockResolvedValueOnce({ success: true, data: request })
    const device = useDeviceLogin()

    const result = await device.lookup('wdjb mjht')

    expect(result).toEqual(request)
    expect(device.request.value).toEqual(request)
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.test/api/auth/device/requests/WDJB-MJHT',
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({ Authorization: 'Bearer jwt-1' }),
      }),
    )
  })

  it.each([
    ['approve', 'approved'],
    ['deny', 'denied'],
  ] as const)('%s posts the code and records the outcome', async (action, outcome) => {
    fetchMock.mockResolvedValueOnce({ success: true, data: request })
    const device = useDeviceLogin()

    await device[action]('WDJB-MJHT')

    expect(fetchMock).toHaveBeenCalledWith(
      `https://api.test/api/auth/device/${action}`,
      expect.objectContaining({ method: 'POST', body: { userCode: 'WDJB-MJHT' } }),
    )
    expect(device.outcome.value).toBe(outcome)
  })

  it('shows the backend message for unknown or expired codes', async () => {
    fetchMock.mockRejectedValueOnce(httpError(404, 'Codigo no valido o vencido'))
    const device = useDeviceLogin()

    await expect(device.lookup('BCDF-GHJK')).resolves.toBeNull()
    expect(device.error.value).toBe('Codigo no valido o vencido')
    expect(device.request.value).toBeNull()
  })

  it('explains the attempt limit', async () => {
    fetchMock.mockRejectedValueOnce(httpError(429))
    const device = useDeviceLogin()

    await device.lookup('BCDF-GHJK')
    expect(device.error.value).toContain('Demasiados')
  })

  it('refreshes the session once on 401 and retries', async () => {
    fetchMock
      .mockRejectedValueOnce(httpError(401))
      .mockResolvedValueOnce({ success: true, data: request })
    refreshAccessToken.mockImplementationOnce(async () => {
      accessToken.value = 'jwt-2'
      return true
    })
    const device = useDeviceLogin()

    await device.lookup('WDJB-MJHT')

    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.any(String),
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'Bearer jwt-2' }),
      }),
    )
    expect(device.request.value).toEqual(request)
  })

  it('logs out when the session cannot be refreshed', async () => {
    fetchMock.mockRejectedValueOnce(httpError(401))
    refreshAccessToken.mockResolvedValueOnce(false)
    const device = useDeviceLogin()

    await device.approve('WDJB-MJHT')

    expect(logout).toHaveBeenCalled()
    expect(device.outcome.value).toBeNull()
  })
})
