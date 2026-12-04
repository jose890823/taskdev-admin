import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import TaskQuickAssign from '~/components/shared/TaskQuickAssign.vue'

const ana = { id: 'u-ana', firstName: 'Ana', lastName: 'Ruiz', email: 'ana@x.com' }
const luis = { id: 'u-luis', firstName: 'Luis', lastName: 'Paredes', email: 'luis@x.com' }

const projectMembers = ref<unknown[]>([])
const projects = {
  projectMembers,
  fetchMembers: vi.fn(async () => {
    projectMembers.value = [
      { id: 'm1', userId: ana.id, user: ana, role: 'member' },
      { id: 'm2', userId: luis.id, user: luis, role: 'qa' },
    ]
  }),
}
const tasks = { update: vi.fn(), error: ref<string | null>(null) }
const toast = { success: vi.fn(), error: vi.fn() }

vi.mock('~/modules/projects/composables/useProjects', () => ({ useProjects: () => projects }))
vi.mock('~/modules/tasks/composables/useTasks', () => ({ useTasks: () => tasks }))
vi.mock('~/composables/useToast', () => ({ useToast: () => toast }))

const stubs = {
  Popover: { emits: ['update:open'], template: '<div><slot /></div>' },
  PopoverTrigger: { template: '<div><slot /></div>' },
  PopoverContent: { template: '<div><slot /></div>' },
}

const mountIt = async (assignees = [ana]) => {
  const wrapper = mount(TaskQuickAssign, {
    props: { taskId: 't-1', projectId: 'p-1', assignees },
    global: { stubs },
  })
  await wrapper.find('[data-test="quick-assign-trigger"]').trigger('click')
  await flushPromises()
  return wrapper
}

describe('TaskQuickAssign', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    projectMembers.value = []
    tasks.error.value = null
  })

  it('opening it lists the project members, the assigned ones checked', async () => {
    const wrapper = await mountIt()
    expect(projects.fetchMembers).toHaveBeenCalledWith('p-1')
    const rows = wrapper.findAll('[data-test="quick-assign-member"]')
    expect(rows.map(r => r.text())).toEqual(['Ana Ruiz', 'Luis Paredes'])
    expect(rows.map(r => r.attributes('aria-checked'))).toEqual(['true', 'false'])
  })

  it('picking someone assigns them at once and tells the board', async () => {
    tasks.update.mockResolvedValue({ id: 't-1', assignees: [ana, luis] })
    const wrapper = await mountIt()
    await wrapper.findAll('[data-test="quick-assign-member"]')[1].trigger('click')
    await flushPromises()
    expect(tasks.update).toHaveBeenCalledWith('t-1', { assignedToIds: ['u-ana', 'u-luis'] })
    expect(wrapper.emitted('updated')?.[0]).toEqual([[ana, luis]])
    expect(toast.success).toHaveBeenCalledWith('Asignada a Luis Paredes')
  })

  it('picking an assigned person removes them', async () => {
    tasks.update.mockResolvedValue({ id: 't-1', assignees: [] })
    const wrapper = await mountIt()
    await wrapper.findAll('[data-test="quick-assign-member"]')[0].trigger('click')
    await flushPromises()
    expect(tasks.update).toHaveBeenCalledWith('t-1', { assignedToIds: [] })
    expect(toast.success).toHaveBeenCalledWith('Se quitó a Ana Ruiz')
  })

  it('a refused change keeps the card as it was and says why', async () => {
    tasks.update.mockImplementation(async () => {
      tasks.error.value = 'No tienes permisos para editar esta tarea'
      return null
    })
    const wrapper = await mountIt()
    await wrapper.findAll('[data-test="quick-assign-member"]')[1].trigger('click')
    await flushPromises()
    expect(wrapper.emitted('updated')).toBeUndefined()
    expect(toast.error).toHaveBeenCalledWith('No tienes permisos para editar esta tarea')
  })

  it('clicking it never opens the task (the card click)', async () => {
    const onCardClick = vi.fn()
    const wrapper = mount({
      components: { TaskQuickAssign },
      setup: () => ({ onCardClick, ana }),
      template: '<div @click="onCardClick"><TaskQuickAssign task-id="t-1" project-id="p-1" :assignees="[ana]" /></div>',
    }, { global: { stubs } })
    await wrapper.find('[data-test="quick-assign-trigger"]').trigger('click')
    await flushPromises()
    expect(onCardClick).not.toHaveBeenCalled()
  })
})
