import { useRuntimeConfig } from '#app'
import { useAuth } from '~/modules/auth/composables/useAuth'

const apiUrl = () => useRuntimeConfig().public.apiUrl as string

/** Thin $fetch wrapper: base URL, bearer token, envelope unwrapping and the backend error message. */
export const useRequirementsApi = () => {
  const { accessToken } = useAuth()

  const call = async <T>(path: string, options: { method?: string; body?: unknown; params?: Record<string, unknown> } = {}): Promise<T> => {
    const res = await $fetch<{ success: boolean; data: T }>(`${apiUrl()}${path}`, {
      ...(options.method ? { method: options.method as any } : {}),
      headers: { Authorization: `Bearer ${accessToken.value}` },
      ...(options.body !== undefined ? { body: options.body as any } : {}),
      ...(options.params ? { params: options.params } : {}),
    })
    return res.data
  }

  const messageOf = (e: any, fallback: string): string => e?.data?.error?.message || fallback

  return { call, messageOf }
}
