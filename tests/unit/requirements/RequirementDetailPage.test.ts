import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import DetailPage from '~/pages/projects/[slug]/requirements/[id].vue'
import { progress, req, uiStubs } from './fixtures'

const { navigateToMock } = vi.hoisted(() => ({ navigateToMock: vi.fn() }))
mockNuxtImport('navigateTo', () => navigateToMock)
mockNuxtImport('useRoute', () => () => ({ params: { slug: 'mi-proyecto', id: 'r1' }, query: {} }))

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))
vi.mock('~/composables/useToast', () => ({ useToast: () => toast }))

const project = { id: 'p1', name: 'Mi proyecto', slug: 'mi-proyecto' }
const projects = {
  currentProject: ref<any>(null),
  projectModules: ref<any[]>([{ id: 'm1', name: 'Auth' }]),
  fetchBySlug: vi.fn(async () => { projects.currentProject.value = project }),
  fetchModules: vi.fn(),
}
vi.mock('~/modules/projects/composables/useProjects', () => ({ useProjects: () => projects }))

const tasks = {
  tasks: ref<any[]>([]),
  fetchAll: vi.fn(),
}
vi.mock('~/modules/tasks/composables/useTasks', () => ({ useTasks: () => tasks }))

vi.mock('~/modules/requirements/components/NotesPanel.vue', () => ({
  default: { props: ['parent'], template: '<div data-test="notes" :data-parent="JSON.stringify(parent)" />' },
}))

const detail = () => ({
  ...req({ id: 'r1', code: 'RF-01', title: 'Iniciar sesión', description: 'Con email', progress: progress(2, 1) }),
  notesCount: 0,
  tasks: [
    { id: 't1', systemCode: 'TSK-1', title: 'Formulario', status: { id: 's1', name: 'Completado', color: '#0f0', isCompleted: true } },
    { id: 't2', systemCode: 'TSK-2', title: 'API', status: { id: 's2', name: 'En progreso', color: '#00f', isCompleted: false } },
  ],
})

const reqApi = {
  current: ref<any>(null),
  loading: ref(false),
  error: ref<string | null>(null),
  fetchById: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  linkTasks: vi.fn(),
  unlinkTask: vi.fn(),
}
vi.mock('~/modules/requirements/composables/useRequirements', async (importOriginal) => {
  const actual = await importOriginal<typeof import('~/modules/requirements/composables/useRequirements')>()
  return { ...actual, useRequirements: () => reqApi }
})

const stubs = {
  ...uiStubs,
  AlertDialog: { template: '<div><slot /></div>' },
  AlertDialogTrigger: { template: '<div><slot /></div>' },
  AlertDialogContent: { template: '<div><slot /></div>' },
  AlertDialogHeader: { template: '<div><slot /></div>' },
  AlertDialogTitle: { template: '<h3><slot /></h3>' },
  AlertDialogDescription: { template: '<p><slot /></p>' },
  AlertDialogFooter: { template: '<div><slot /></div>' },
  AlertDialogCancel: { template: '<button><slot /></button>' },
  AlertDialogAction: { inheritAttrs: false, template: '<button v-bind="$attrs"><slot /></button>' },
}

const mountPage = async () => {
  const wrapper = mount(DetailPage, { global: { stubs } })
  await flushPromises()
  return wrapper
}

beforeEach(() => {
  vi.clearAllMocks()
  reqApi.error.value = null
  reqApi.fetchById.mockImplementation(async () => { reqApi.current.value = detail() })
  reqApi.update.mockResolvedValue({ id: 'r1' })
  reqApi.linkTasks.mockResolvedValue(true)
  reqApi.unlinkTask.mockResolvedValue(true)
  tasks.tasks.value = [
    { id: 't1', systemCode: 'TSK-1', title: 'Formulario' },
    { id: 't2', systemCode: 'TSK-2', title: 'API' },
    { id: 't3', systemCode: 'TSK-3', title: 'Pruebas e2e' },
  ]
})

describe('requirement detail page', () => {
  it('shows description, criteria, progress and the linked tasks with their status', async () => {
    const wrapper = await mountPage()
    expect(wrapper.get('[data-test="title"]').text()).toBe('Iniciar sesión')
    expect((wrapper.get('[data-test="description"]').element as HTMLTextAreaElement).value).toBe('Con email')
    expect(wrapper.text()).toContain('1/2 · 50 %')
    const linked = wrapper.findAll('[data-test="linked-task"]')
    expect(linked.map(l => l.get('[data-test="task-status"]').text())).toEqual(['Completado', 'En progreso'])
    expect(wrapper.get('[data-test="notes"]').attributes('data-parent')).toBe('{"requirementId":"r1"}')
    expect(tasks.fetchAll).toHaveBeenCalledWith({ projectId: 'p1', limit: 500 })
  })

  it('offers only tasks that are not linked yet and links the chosen one', async () => {
    const wrapper = await mountPage()
    const options = wrapper.get('[data-test="task-select"]').findAll('option').map(o => o.text())
    expect(options).toEqual(['Elegir tarea para vincular...', 'TSK-3 · Pruebas e2e'])
    await wrapper.get('[data-test="task-select"]').setValue('t3')
    await wrapper.get('[data-test="link"]').trigger('click')
    await flushPromises()
    expect(reqApi.linkTasks).toHaveBeenCalledWith('r1', ['t3'])
    expect(reqApi.fetchById).toHaveBeenCalledTimes(2)
  })

  it('unlinks a task whatever its status', async () => {
    const wrapper = await mountPage()
    await wrapper.findAll('[data-test="unlink"]')[0].trigger('click')
    await flushPromises()
    expect(reqApi.unlinkTask).toHaveBeenCalledWith('r1', 't1')
    expect(reqApi.fetchById).toHaveBeenCalledTimes(2)
  })

  it('saves status and module changes', async () => {
    const wrapper = await mountPage()
    await wrapper.get('[data-test="status"]').setValue('done')
    await wrapper.get('[data-test="module"]').setValue('')
    await flushPromises()
    expect(reqApi.update).toHaveBeenCalledWith('r1', { status: 'done' })
    expect(reqApi.update).toHaveBeenCalledWith('r1', { moduleId: null })
  })

  it('saves description and criteria, clearing empty ones to null', async () => {
    const wrapper = await mountPage()
    await wrapper.get('[data-test="description"]').setValue('  ')
    await wrapper.get('[data-test="criteria"]').setValue('Dado un email válido...')
    await wrapper.get('[data-test="save-texts"]').trigger('click')
    await flushPromises()
    expect(reqApi.update).toHaveBeenCalledWith('r1', { description: null, acceptanceCriteria: 'Dado un email válido...' })
  })

  it('deletes and returns to the requirements tab', async () => {
    reqApi.remove.mockResolvedValueOnce(true)
    const wrapper = await mountPage()
    await wrapper.get('[data-test="delete-confirm"]').trigger('click')
    await flushPromises()
    expect(reqApi.remove).toHaveBeenCalledWith('r1')
    expect(navigateToMock).toHaveBeenCalledWith('/projects/mi-proyecto?tab=requirements')
  })

  it('shows the backend message when deleting is refused and stays', async () => {
    reqApi.remove.mockImplementationOnce(async () => {
      reqApi.error.value = 'Solo el propietario o un administrador puede eliminar requisitos'
      return false
    })
    const wrapper = await mountPage()
    await wrapper.get('[data-test="delete-confirm"]').trigger('click')
    await flushPromises()
    expect(toast.error).toHaveBeenCalledWith('No se pudo eliminar el requisito', 'Solo el propietario o un administrador puede eliminar requisitos')
    expect(navigateToMock).not.toHaveBeenCalled()
  })

  it('reports a requirement that does not exist', async () => {
    reqApi.fetchById.mockImplementationOnce(async () => {
      reqApi.current.value = null
      reqApi.error.value = 'Requisito no encontrado'
    })
    const wrapper = await mountPage()
    expect(wrapper.get('[data-test="not-found"]').text()).toBe('Requisito no encontrado')
  })
})
