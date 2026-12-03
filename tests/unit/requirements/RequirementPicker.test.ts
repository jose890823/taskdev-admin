import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
import RequirementPicker from '~/modules/requirements/components/RequirementPicker.vue'
import { req, uiStubs } from './fixtures'

const api = {
  requirements: ref<any[]>([]),
  loading: ref(false),
  error: ref<string | null>(null),
  fetchList: vi.fn(),
}
vi.mock('~/modules/requirements/composables/useRequirements', async (importOriginal) => {
  const actual = await importOriginal<typeof import('~/modules/requirements/composables/useRequirements')>()
  return { ...actual, useRequirements: () => api }
})

const mountPicker = async (modelValue: string[] = [], projectId = 'p1') => {
  const wrapper = mount(RequirementPicker, {
    props: { projectId, modelValue, 'onUpdate:modelValue': (v: string[]) => wrapper.setProps({ modelValue: v }) },
    global: { stubs: uiStubs },
  })
  await flushPromises()
  return wrapper
}

beforeEach(() => {
  vi.clearAllMocks()
  api.requirements.value = [
    req({ id: 'r1', code: 'RF-01', title: 'Iniciar sesión' }),
    req({ id: 'r2', code: 'RF-02', title: 'Recuperar clave' }),
    req({ id: 'r3', code: 'RNF-01', type: 'non_functional', title: 'Rendimiento', status: 'discarded' }),
  ]
})

describe('RequirementPicker', () => {
  it('loads the requirements of the project and lists the live ones', async () => {
    const wrapper = await mountPicker()
    expect(api.fetchList).toHaveBeenCalledWith('p1')
    const labels = wrapper.findAll('[data-test="picker-option"]').map(o => `${o.get('.font-mono').text()} ${o.get('.truncate').text()}`)
    expect(labels).toEqual(['RF-01 Iniciar sesión', 'RF-02 Recuperar clave'])
  })

  it('reloads when the project changes', async () => {
    const wrapper = await mountPicker()
    await wrapper.setProps({ projectId: 'p2' })
    await flushPromises()
    expect(api.fetchList).toHaveBeenLastCalledWith('p2')
  })

  it('emits the checked requirement ids', async () => {
    const wrapper = await mountPicker()
    const boxes = wrapper.findAll('[data-test="picker-option"] input')
    await boxes[1].setValue(true)
    await boxes[0].setValue(true)
    expect(wrapper.props('modelValue')).toEqual(['r2', 'r1'])
    await boxes[1].setValue(false)
    expect(wrapper.props('modelValue')).toEqual(['r1'])
  })

  it('filters by code or title', async () => {
    const wrapper = await mountPicker()
    await wrapper.get('[data-test="picker-search"]').setValue('clave')
    expect(wrapper.findAll('[data-test="picker-option"]').map(o => `${o.get('.font-mono').text()} ${o.get('.truncate').text()}`)).toEqual(['RF-02 Recuperar clave'])
  })

  it('says so when the project has no requirements', async () => {
    api.requirements.value = []
    const wrapper = await mountPicker()
    expect(wrapper.text()).toContain('Este proyecto no tiene requisitos')
  })
})
