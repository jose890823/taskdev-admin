import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import DevicePage from '~/pages/device.vue'

const { navigateToMock, routeQuery } = vi.hoisted(() => ({
  navigateToMock: vi.fn(),
  routeQuery: { value: {} as Record<string, string | string[]> },
}))

mockNuxtImport('navigateTo', () => navigateToMock)
mockNuxtImport('useRoute', () => () => ({ query: routeQuery.value }))

const auth = {
  isAuthenticated: ref(true),
  user: ref<{ email: string } | null>({ email: 'ana@test.dev' }),
}

const device = {
  request: ref<any>(null),
  outcome: ref<'approved' | 'denied' | null>(null),
  loading: ref(false),
  error: ref<string | null>(null),
  normalizeCode: (input: string) => {
    const compact = input.toUpperCase().replace(/[\s-]/g, '')
    return compact.length === 8 ? `${compact.slice(0, 4)}-${compact.slice(4)}` : compact
  },
  lookup: vi.fn(),
  approve: vi.fn(),
  deny: vi.fn(),
}

vi.mock('~/modules/auth/composables/useAuth', () => ({ useAuth: () => auth }))
vi.mock('~/modules/auth/composables/useDeviceLogin', () => ({ useDeviceLogin: () => device }))

const stubs = {
  Button: { inheritAttrs: false, template: '<button v-bind="$attrs"><slot /></button>' },
  Input: {
    props: ['modelValue'],
    emits: ['update:modelValue'],
    template: '<input v-bind="$attrs" :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />',
  },
  Label: { template: '<label><slot /></label>' },
  Card: { template: '<section><slot /></section>' },
  CardHeader: { template: '<div><slot /></div>' },
  CardContent: { template: '<div><slot /></div>' },
  CardTitle: { template: '<h2><slot /></h2>' },
  CardDescription: { template: '<p><slot /></p>' },
}

const pendingRequest = {
  userCode: 'WDJB-MJHT',
  clientName: 'TaskBoard @ laptop',
  requestIp: '10.0.0.7',
  requestUserAgent: 'taskboard-tui/1.0',
  createdAt: '2026-12-03T10:00:00.000Z',
  expiresAt: '2026-12-03T10:10:00.000Z',
}

const mountPage = async () => {
  const wrapper = mount(DevicePage, { global: { stubs } })
  await flushPromises()
  return wrapper
}

beforeEach(() => {
  vi.clearAllMocks()
  auth.isAuthenticated.value = true
  routeQuery.value = {}
  device.request.value = null
  device.outcome.value = null
  device.error.value = null
  device.lookup.mockImplementation(async () => {
    device.request.value = pendingRequest
    return pendingRequest
  })
  device.approve.mockImplementation(async () => {
    device.outcome.value = 'approved'
  })
  device.deny.mockImplementation(async () => {
    device.outcome.value = 'denied'
  })
})

describe('device approval page', () => {
  it('sends signed-out users to login and back here with the code', async () => {
    auth.isAuthenticated.value = false
    routeQuery.value = { code: 'wdjbmjht' }

    await mountPage()

    expect(navigateToMock).toHaveBeenCalledWith(
      `/login?redirect=${encodeURIComponent('/device?code=WDJB-MJHT')}`,
    )
    expect(device.lookup).not.toHaveBeenCalled()
  })

  it('keeps the code intact through the login redirect', async () => {
    auth.isAuthenticated.value = false
    routeQuery.value = { code: 'ab&next=/x' }

    await mountPage()

    expect(navigateToMock).toHaveBeenCalledWith(
      `/login?redirect=${encodeURIComponent(`/device?code=${encodeURIComponent('AB&NEXT=/X')}`)}`,
    )
  })

  it('uses the first code when the link repeats it', async () => {
    routeQuery.value = { code: ['WDJB-MJHT', 'BCDF-GHJK'] }

    await mountPage()

    expect(device.lookup).toHaveBeenCalledWith('WDJB-MJHT')
  })

  it('looks the code up right away when it comes in the link', async () => {
    routeQuery.value = { code: 'WDJB-MJHT' }

    const wrapper = await mountPage()

    expect(device.lookup).toHaveBeenCalledWith('WDJB-MJHT')
    const details = wrapper.get('[data-test="device-request"]').text()
    expect(details).toContain('TaskBoard @ laptop')
    expect(details).toContain('taskboard-tui/1.0')
    expect(details).toContain('10.0.0.7')
  })

  it('waits for a complete code typed by the user', async () => {
    const wrapper = await mountPage()
    expect(device.lookup).not.toHaveBeenCalled()
    const submit = wrapper.get('button[type="submit"]')
    expect(submit.attributes('disabled')).toBeDefined()

    await wrapper.get('#device-code').setValue('wdjb mjht')
    expect(submit.attributes('disabled')).toBeUndefined()
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(device.lookup).toHaveBeenCalledWith('WDJB-MJHT')
  })

  it.each([
    ['Aprobar', 'approve', 'Acceso aprobado'],
    ['Rechazar', 'deny', 'Acceso rechazado'],
  ] as const)('%s decides the request and confirms it', async (label, action, message) => {
    routeQuery.value = { code: 'WDJB-MJHT' }
    const wrapper = await mountPage()

    const button = wrapper.findAll('button').find((b) => b.text() === label)!
    await button.trigger('click')
    await flushPromises()

    expect(device[action]).toHaveBeenCalledWith('WDJB-MJHT')
    expect(wrapper.get('[data-test="device-outcome"]').text()).toContain(message)
  })

  it('shows the error from the backend', async () => {
    routeQuery.value = { code: 'BCDF-GHJK' }
    device.lookup.mockImplementation(async () => {
      device.error.value = 'Codigo no valido o vencido'
      return null
    })

    const wrapper = await mountPage()

    expect(wrapper.get('[role="alert"]').text()).toBe('Codigo no valido o vencido')
    expect(wrapper.find('[data-test="device-request"]').exists()).toBe(false)
  })
})
