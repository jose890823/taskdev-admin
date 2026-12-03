import { ref } from 'vue'
import { useRuntimeConfig } from '#app'
import { useAuth } from '~/modules/auth/composables/useAuth'

/** A terminal (for example the herdr TaskBoard panel) asking to sign in. */
export interface DeviceRequest {
  userCode: string
  clientName: string | null
  requestIp: string | null
  requestUserAgent: string | null
  createdAt: string
  expiresAt: string
}

export type DeviceOutcome = 'approved' | 'denied'

interface ApiEnvelope<T> {
  success: boolean
  data: T
}

const getApiUrl = () => useRuntimeConfig().public.apiUrl as string

const errorMessage = (error: any): string => {
  if (error?.statusCode === 429) {
    return 'Demasiados codigos incorrectos. Espera unos minutos e intentalo de nuevo.'
  }
  return error?.data?.error?.message || 'No se pudo completar la solicitud.'
}

/**
 * Device login approval (OAuth 2.0 Device Authorization Grant): the user
 * types the code shown in the terminal, checks which device asks for access,
 * then approves or denies it.
 */
export const useDeviceLogin = () => {
  const { accessToken, refreshAccessToken, logout } = useAuth()
  const request = ref<DeviceRequest | null>(null)
  const outcome = ref<DeviceOutcome | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)

  /** Uppercase, without spaces, dashed as XXXX-XXXX once complete. */
  const normalizeCode = (input: string): string => {
    const compact = input.toUpperCase().replace(/[\s-]/g, '')
    return compact.length === 8 ? `${compact.slice(0, 4)}-${compact.slice(4)}` : compact
  }

  const fetchWithAuth = async <T>(
    url: string,
    options: Parameters<typeof $fetch>[1] = {},
    retryOnUnauthorized = true,
  ): Promise<T> => {
    try {
      return await $fetch<T>(url, {
        ...options,
        headers: { ...options.headers, Authorization: `Bearer ${accessToken.value}` },
      })
    } catch (requestError: any) {
      if (requestError?.statusCode === 401 && retryOnUnauthorized) {
        let refreshed = false
        try {
          refreshed = await refreshAccessToken()
        } catch {
          refreshed = false
        }
        if (refreshed) return fetchWithAuth<T>(url, options, false)
        await logout()
      }
      throw requestError
    }
  }

  const run = async <T>(operation: () => Promise<T>): Promise<T | null> => {
    loading.value = true
    error.value = null
    try {
      return await operation()
    } catch (requestError: any) {
      error.value = errorMessage(requestError)
      return null
    } finally {
      loading.value = false
    }
  }

  const lookup = (code: string) =>
    run(async () => {
      request.value = null
      outcome.value = null
      const userCode = encodeURIComponent(normalizeCode(code))
      const response = await fetchWithAuth<ApiEnvelope<DeviceRequest>>(
        `${getApiUrl()}/auth/device/requests/${userCode}`,
        { method: 'GET' },
      )
      request.value = response.data
      return response.data
    })

  const decide = (action: 'approve' | 'deny', code: string) =>
    run(async () => {
      const response = await fetchWithAuth<ApiEnvelope<DeviceRequest>>(
        `${getApiUrl()}/auth/device/${action}`,
        { method: 'POST', body: { userCode: normalizeCode(code) } },
      )
      outcome.value = action === 'approve' ? 'approved' : 'denied'
      return response.data
    })

  return {
    request,
    outcome,
    loading,
    error,
    normalizeCode,
    lookup,
    approve: (code: string) => decide('approve', code),
    deny: (code: string) => decide('deny', code),
  }
}
