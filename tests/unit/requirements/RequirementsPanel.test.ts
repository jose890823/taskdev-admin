import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
import RequirementsPanel from '~/modules/requirements/components/RequirementsPanel.vue'
import { progress, req, uiStubs } from './fixtures'

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))
vi.mock('~/composables/useToast', () => ({ useToast: () => toast }))

const api = vi.hoisted(() => ({
  fetchList: vi.fn(),
  fetchSummary: vi.fn(),
  create: vi.fn(),
  importMarkdown: vi.fn(),
  reorder: vi.fn(),
}))
const state = {
  requirements: ref<any[]>([]),
  summary: ref<any>(null),
  loading: ref(false),
  error: ref<string | null>(null),
}
vi.mock('~/modules/requirements/composables/useRequirements', async (importOriginal) => {
  const actual = await importOriginal<typeof import('~/modules/requirements/composables/useRequirements')>()
  return { ...actual, useRequirements: () => ({ ...state, ...api }) }
})

const modules = [{ id: 'm1', name: 'Auth' }]

const mountPanel = async () => {
  const wrapper = mount(RequirementsPanel, {
    props: { projectId: 'p1', projectSlug: 'mi-proyecto', modules },
    global: { stubs: uiStubs },
  })
  await flushPromises()
  return wrapper
}

beforeEach(() => {
  vi.clearAllMocks()
  state.requirements.value = [
    req({ id: 'r1', code: 'RF-01', title: 'Iniciar sesión', progress: progress(3, 2) }),
    req({ id: 'r2', code: 'RF-02', title: 'Recuperar clave', progress: progress(0, 0) }),
    req({ id: 'r3', code: 'RNF-01', type: 'non_functional', title: 'Tiempo de respuesta', status: 'done', progress: progress(1, 1) }),
  ]
  state.summary.value = { total: 60, done: 18, percentDone: 30, discarded: 0, withoutTasks: 4 }
  state.error.value = null
})

describe('RequirementsPanel', () => {
  it('loads the list and the project summary on mount', async () => {
    await mountPanel()
    expect(api.fetchList).toHaveBeenCalledWith('p1', { type: '', status: '', moduleId: '', search: '' })
    expect(api.fetchSummary).toHaveBeenCalledWith('p1')
  })

  it('shows the global progress as "18 de 60 requisitos completos"', async () => {
    const wrapper = await mountPanel()
    expect(wrapper.get('[data-test="requirements-summary"]').text()).toContain('18 de 60 requisitos completos (30 %)')
    expect(wrapper.get('[data-test="requirements-summary"]').text()).toContain('4 sin tareas')
  })

  it('groups by type and shows code, status, task count and progress per requirement', async () => {
    const wrapper = await mountPanel()
    const groups = wrapper.findAll('[data-test="requirement-group"]')
    expect(groups.map(g => g.find('p').text())).toEqual(['Funcionales (RF)', 'No funcionales (RNF)'])

    const rows = wrapper.findAll('[data-test="requirement-row"]')
    expect(rows[0].text()).toContain('RF-01')
    expect(rows[0].text()).toContain('Activo')
    expect(rows[0].text()).toContain('3 tareas')
    expect(rows[0].text()).toContain('2/3 · 66 %')
    expect(rows[0].attributes('href')).toBe('/projects/mi-proyecto/requirements/r1')
    expect(rows[2].text()).toContain('Hecho')
  })

  it('shows "sin tareas" instead of 0 % for a requirement without tasks', async () => {
    const wrapper = await mountPanel()
    const row = wrapper.findAll('[data-test="requirement-row"]')[1]
    expect(row.text()).toContain('sin tareas')
    expect(row.text()).not.toContain('0 %')
  })

  it('refetches with the type, status, module and progress filters', async () => {
    const wrapper = await mountPanel()
    await wrapper.get('[data-test="filter-type"]').setValue('non_functional')
    await wrapper.get('[data-test="filter-status"]').setValue('done')
    await wrapper.get('[data-test="filter-module"]').setValue('none')
    await wrapper.get('[data-test="filter-progress"]').setValue('50-99')
    await flushPromises()
    expect(api.fetchList).toHaveBeenLastCalledWith('p1', {
      type: 'non_functional', status: 'done', moduleId: 'none', search: '', minProgress: 50, maxProgress: 99,
    })
  })

  it('searches by code or title on Enter', async () => {
    const wrapper = await mountPanel()
    const search = wrapper.get('[data-test="filter-search"]')
    await search.setValue('  RF-0 ')
    await search.trigger('keyup.enter')
    expect(api.fetchList).toHaveBeenLastCalledWith('p1', expect.objectContaining({ search: 'RF-0' }))
  })

  it('groups by module when asked', async () => {
    state.requirements.value = [req({ id: 'r1', moduleId: 'm1' }), req({ id: 'r2', moduleId: null })]
    const wrapper = await mountPanel()
    await wrapper.get('[data-test="group-by-module"]').setValue(true)
    expect(wrapper.findAll('[data-test="requirement-group"]').map(g => g.find('p').text())).toEqual([
      'Funcionales (RF) · Auth',
      'Funcionales (RF) · Sin módulo',
    ])
  })

  it('creates a requirement with only the filled fields and reloads', async () => {
    api.create.mockResolvedValueOnce({ id: 'r9', code: 'RF-03' })
    const wrapper = await mountPanel()
    await wrapper.get('[data-test="open-create"]').trigger('click')
    await wrapper.get('[data-test="create-title"]').setValue(' Cerrar sesión ')
    await wrapper.get('[data-test="create-module"]').setValue('m1')
    await wrapper.get('[data-test="create-form"]').trigger('submit')
    await flushPromises()
    expect(api.create).toHaveBeenCalledWith('p1', {
      type: 'functional', title: 'Cerrar sesión', priority: 'medium', status: 'draft', moduleId: 'm1',
    })
    expect(toast.success).toHaveBeenCalledWith('Requisito RF-03 creado')
    expect(api.fetchList).toHaveBeenCalledTimes(2)
  })

  it('shows the backend message when creating is refused', async () => {
    api.create.mockImplementationOnce(async () => {
      state.error.value = 'Ya existe un requisito con el código RF-01'
      return null
    })
    const wrapper = await mountPanel()
    await wrapper.get('[data-test="open-create"]').trigger('click')
    await wrapper.get('[data-test="create-title"]').setValue('Duplicado')
    await wrapper.get('[data-test="create-form"]').trigger('submit')
    await flushPromises()
    expect(toast.error).toHaveBeenCalledWith('No se pudo crear el requisito', 'Ya existe un requisito con el código RF-01')
    expect(wrapper.get('[data-test="create-form"]').text()).toContain('Ya existe un requisito con el código RF-01')
  })

  it('imports markdown and lists what was skipped and why', async () => {
    api.importMarkdown.mockResolvedValueOnce({
      totalFound: 3,
      created: [{ id: 'r7', code: 'RF-07', type: 'functional', title: 'X' }],
      skipped: [
        { code: 'RF-01', line: 2, reason: 'already_exists' },
        { code: 'RF-07', line: 3, reason: 'duplicate_in_document' },
      ],
    })
    const wrapper = await mountPanel()
    await wrapper.get('[data-test="open-import"]').trigger('click')
    await wrapper.get('[data-test="import-markdown"]').setValue('- RF-07 X\n- RF-01 Y')
    await wrapper.get('[data-test="import-submit"]').trigger('click')
    await flushPromises()
    expect(api.importMarkdown).toHaveBeenCalledWith('p1', '- RF-07 X\n- RF-01 Y')
    const result = wrapper.get('[data-test="import-result"]').text()
    expect(result).toContain('1 creados de 3 encontrados')
    expect(result).toContain('RF-01 (línea 2): ya existe')
    expect(result).toContain('RF-07 (línea 3): repetido en el documento')
    expect(api.fetchList).toHaveBeenCalledTimes(2)
  })
  it('moves a requirement down within its group and saves the full order', async () => {
    api.reorder.mockResolvedValueOnce(true)
    const wrapper = await mountPanel()
    await wrapper.findAll('[data-test="move-down"]')[0].trigger('click')
    await flushPromises()
    expect(api.reorder).toHaveBeenCalledWith('p1', ['r2', 'r1', 'r3'])
    expect(wrapper.findAll('[data-test="requirement-row"]').map(r => r.text().slice(0, 5))).toEqual(['RF-02', 'RF-01', 'RNF-0'])
  })

  it('disables moving at the edges of a group', async () => {
    const wrapper = await mountPanel()
    const up = wrapper.findAll('[data-test="move-up"]')
    const down = wrapper.findAll('[data-test="move-down"]')
    expect(up[0].attributes('disabled')).toBeDefined()
    expect(down[1].attributes('disabled')).toBeDefined()
    expect(up[2].attributes('disabled')).toBeDefined()
  })

  it('hides reordering while a filter is active, since only the full list can be reordered', async () => {
    const wrapper = await mountPanel()
    expect(wrapper.find('[data-test="move-up"]').exists()).toBe(true)
    await wrapper.get('[data-test="filter-type"]').setValue('functional')
    await flushPromises()
    expect(wrapper.find('[data-test="move-up"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('Quita los filtros para reordenar')
  })

  it('restores the order and reports the error when saving it fails', async () => {
    api.reorder.mockImplementationOnce(async () => {
      state.error.value = 'No tienes permiso para modificar requisitos'
      return false
    })
    const wrapper = await mountPanel()
    await wrapper.findAll('[data-test="move-down"]')[0].trigger('click')
    await flushPromises()
    expect(toast.error).toHaveBeenCalledWith('No se pudo reordenar', 'No tienes permiso para modificar requisitos')
    expect(api.fetchList).toHaveBeenCalledTimes(2)
  })
})
