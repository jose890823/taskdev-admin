import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
import TaskRequirements from '~/modules/requirements/components/TaskRequirements.vue'
import { progress, req, uiStubs } from './fixtures'

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))
vi.mock('~/composables/useToast', () => ({ useToast: () => toast }))

const api = {
  requirements: ref<any[]>([]),
  taskRequirements: ref<any[]>([]),
  error: ref<string | null>(null),
  fetchList: vi.fn(),
  fetchTaskRequirements: vi.fn(),
  linkToTask: vi.fn(),
  unlinkFromTask: vi.fn(),
}
vi.mock('~/modules/requirements/composables/useRequirements', async (importOriginal) => {
  const actual = await importOriginal<typeof import('~/modules/requirements/composables/useRequirements')>()
  return { ...actual, useRequirements: () => api }
})

const r1 = req({ id: 'r1', code: 'RF-01', title: 'Iniciar sesión', progress: progress(2, 1) })
const r2 = req({ id: 'r2', code: 'RF-02', title: 'Recuperar clave' })

const mountCard = async (projectSlug: string | null = 'mi-proyecto') => {
  const wrapper = mount(TaskRequirements, {
    props: { taskId: 't1', projectId: 'p1', projectSlug },
    global: { stubs: uiStubs },
  })
  await flushPromises()
  return wrapper
}

beforeEach(() => {
  vi.clearAllMocks()
  api.error.value = null
  api.taskRequirements.value = [r1]
  api.requirements.value = [r1, r2]
  api.linkToTask.mockResolvedValue(true)
  api.unlinkFromTask.mockResolvedValue(true)
})

describe('TaskRequirements', () => {
  it('shows the requirements of the task with progress and a link to each one', async () => {
    const wrapper = await mountCard()
    expect(api.fetchTaskRequirements).toHaveBeenCalledWith('t1')
    expect(api.fetchList).toHaveBeenCalledWith('p1')
    const row = wrapper.get('[data-test="task-requirement"]')
    expect(row.text()).toContain('RF-01')
    expect(row.text()).toContain('1/2 · 50 %')
    expect(row.get('a').attributes('href')).toBe('/projects/mi-proyecto/requirements/r1')
  })

  it('shows the code as text when the project slug is unknown', async () => {
    const wrapper = await mountCard(null)
    expect(wrapper.get('[data-test="task-requirement"]').find('a').exists()).toBe(false)
  })

  it('offers only requirements not linked yet and links the chosen one', async () => {
    const wrapper = await mountCard()
    const options = wrapper.get('[data-test="requirement-select"]').findAll('option').map(o => o.text())
    expect(options).toEqual(['Vincular a un requisito...', 'RF-02 · Recuperar clave'])
    await wrapper.get('[data-test="requirement-select"]').setValue('r2')
    await wrapper.get('[data-test="requirement-link"]').trigger('click')
    await flushPromises()
    expect(api.linkToTask).toHaveBeenCalledWith('t1', ['r2'])
    expect(api.fetchTaskRequirements).toHaveBeenCalledTimes(2)
  })

  it('unlinks a requirement', async () => {
    const wrapper = await mountCard()
    await wrapper.get('[data-test="requirement-unlink"]').trigger('click')
    await flushPromises()
    expect(api.unlinkFromTask).toHaveBeenCalledWith('t1', 'r1')
    expect(api.fetchTaskRequirements).toHaveBeenCalledTimes(2)
  })

  it('says so when the task has no requirements', async () => {
    api.taskRequirements.value = []
    const wrapper = await mountCard()
    expect(wrapper.text()).toContain('Esta tarea no está vinculada a ningún requisito')
  })

  it('shows the backend message when linking is refused', async () => {
    api.linkToTask.mockImplementationOnce(async () => {
      api.error.value = 'No tienes permiso para modificar requisitos'
      return false
    })
    const wrapper = await mountCard()
    await wrapper.get('[data-test="requirement-select"]').setValue('r2')
    await wrapper.get('[data-test="requirement-link"]').trigger('click')
    await flushPromises()
    expect(toast.error).toHaveBeenCalledWith('No se pudo vincular el requisito', 'No tienes permiso para modificar requisitos')
  })
})
