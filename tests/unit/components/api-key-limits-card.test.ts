import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ApiKeyLimitsCard from '~/components/api-keys/ApiKeyLimitsCard.vue'

const mocks = {
  fetchLimits: vi.fn(),
  updateLimits: vi.fn(),
}

vi.mock('~/modules/api-keys/composables/useApiKeys', () => ({ useApiKeys: () => mocks }))

const stubs = {
  Button: { inheritAttrs: false, template: '<button v-bind="$attrs"><slot /></button>' },
  Input: { props: ['modelValue'], emits: ['update:modelValue'], template: '<input v-bind="$attrs" :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />' },
  Label: { template: '<label><slot /></label>' },
  Card: { inheritAttrs: false, template: '<section v-bind="$attrs"><slot /></section>' },
  CardHeader: { template: '<div><slot /></div>' },
  CardContent: { template: '<div><slot /></div>' },
  CardTitle: { template: '<h2><slot /></h2>' },
  CardDescription: { template: '<p><slot /></p>' },
}

const defaults = { maxActivePerUser: 100, maxActivePerUserProject: 3, maxActivePerProject: 50 }

const mountCard = async () => {
  const wrapper = mount(ApiKeyLimitsCard, { global: { stubs } })
  await flushPromises()
  return wrapper
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.fetchLimits.mockResolvedValue({ ...defaults, defaults, updatedAt: null })
})

describe('ApiKeyLimitsCard', () => {
  it('shows the limits in force with their defaults', async () => {
    const wrapper = await mountCard()

    expect((wrapper.get('[data-testid="limit-maxActivePerUser"]').element as HTMLInputElement).value).toBe('100')
    expect((wrapper.get('[data-testid="limit-maxActivePerUserProject"]').element as HTMLInputElement).value).toBe('3')
    expect((wrapper.get('[data-testid="limit-maxActivePerProject"]').element as HTMLInputElement).value).toBe('50')
    expect(wrapper.text()).toContain('Por defecto: 100.')
    expect(wrapper.text()).toContain('Usando los valores por defecto.')
    expect(wrapper.get('[data-testid="save-limits"]').attributes('disabled')).toBeDefined()
  })

  it('saves the edited limits as numbers and confirms', async () => {
    mocks.updateLimits.mockResolvedValue({ ...defaults, maxActivePerUser: 200, defaults, updatedAt: '2026-12-04T15:00:00Z' })
    const wrapper = await mountCard()

    await wrapper.get('[data-testid="limit-maxActivePerUser"]').setValue('200')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(mocks.updateLimits).toHaveBeenCalledWith({ maxActivePerUser: 200, maxActivePerUserProject: 3, maxActivePerProject: 50 })
    expect(wrapper.text()).toContain('Límites guardados.')
  })

  it.each(['0', '1001', '2.5', ''])('blocks saving with an invalid value %p', async (value) => {
    const wrapper = await mountCard()

    await wrapper.get('[data-testid="limit-maxActivePerProject"]').setValue(value)
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('Escribe un número entero entre 1 y 1000.')
    expect(wrapper.get('[data-testid="save-limits"]').attributes('disabled')).toBeDefined()
    expect(mocks.updateLimits).not.toHaveBeenCalled()
  })

  it('shows the server error when saving fails', async () => {
    mocks.updateLimits.mockRejectedValue(new Error('Forbidden resource'))
    const wrapper = await mountCard()

    await wrapper.get('[data-testid="limit-maxActivePerUser"]').setValue('150')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.get('[role="alert"]').text()).toBe('Forbidden resource')
  })

  it('says so when the limits cannot be loaded', async () => {
    mocks.fetchLimits.mockRejectedValue(new Error('boom'))
    const wrapper = await mountCard()

    expect(wrapper.get('[role="alert"]').text()).toBe('No se pudieron cargar los límites.')
  })
})
