import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
import NotesPanel from '~/modules/requirements/components/NotesPanel.vue'
import { uiStubs } from './fixtures'

const user = ref<any>({ id: 'u1', roles: ['user'] })
vi.mock('~/modules/auth/composables/useAuth', () => ({ useAuth: () => ({ user }) }))

const notesApi = vi.hoisted(() => ({
  fetchNotes: vi.fn(), addNote: vi.fn(), editNote: vi.fn(), deleteNote: vi.fn(),
}))
const notes = ref<any[]>([])
const error = ref<string | null>(null)
vi.mock('~/modules/requirements/composables/useNotes', () => ({
  useNotes: () => ({ notes, loading: ref(false), error, ...notesApi }),
}))

const note = (id: string, authorId: string, content: string, isEdited = false) => ({
  id, content, isEdited, requirementId: 'r1', taskId: null,
  createdAt: '2026-12-03T10:00:00.000Z', updatedAt: '2026-12-03T10:00:00.000Z',
  author: { id: authorId, firstName: 'Ana', lastName: 'Diaz', email: 'ana@test.dev' },
})

const mountPanel = async (parent: any = { requirementId: 'r1' }) => {
  const wrapper = mount(NotesPanel, { props: { parent }, global: { stubs: uiStubs } })
  await flushPromises()
  return wrapper
}

beforeEach(() => {
  vi.clearAllMocks()
  user.value = { id: 'u1', roles: ['user'] }
  error.value = null
  notes.value = [note('n1', 'u1', 'Primera línea\nsegunda línea'), note('n2', 'u2', 'De otra persona', true)]
})

describe('NotesPanel', () => {
  it('loads the notes of its parent', async () => {
    await mountPanel({ taskId: 't1' })
    expect(notesApi.fetchNotes).toHaveBeenCalledWith({ taskId: 't1' })
  })

  it('shows every note with its author and keeps line breaks', async () => {
    const wrapper = await mountPanel()
    const items = wrapper.findAll('[data-test="note"]')
    expect(items).toHaveLength(2)
    expect(items[0].get('[data-test="note-content"]').text()).toBe('Primera línea\nsegunda línea')
    expect(items[1].text()).toContain('(editada)')
  })

  it('adds a note and clears the box', async () => {
    notesApi.addNote.mockResolvedValueOnce(true)
    const wrapper = await mountPanel()
    await wrapper.get('[data-test="note-input"]').setValue('Nota nueva')
    await wrapper.get('[data-test="note-add"]').trigger('click')
    await flushPromises()
    expect(notesApi.addNote).toHaveBeenCalledWith({ requirementId: 'r1' }, 'Nota nueva')
    expect((wrapper.get('[data-test="note-input"]').element as HTMLTextAreaElement).value).toBe('')
  })

  it('lets only the author edit or delete a note', async () => {
    const wrapper = await mountPanel()
    const [mine, theirs] = wrapper.findAll('[data-test="note"]')
    expect(mine.find('[data-test="note-edit"]').exists()).toBe(true)
    expect(theirs.find('[data-test="note-edit"]').exists()).toBe(false)
    expect(theirs.find('[data-test="note-delete"]').exists()).toBe(false)
  })

  it('lets a super admin manage any note', async () => {
    user.value = { id: 'admin', roles: ['super_admin'] }
    const wrapper = await mountPanel()
    expect(wrapper.findAll('[data-test="note-edit"]')).toHaveLength(2)
  })

  it('edits and deletes a note', async () => {
    notesApi.editNote.mockResolvedValueOnce(true)
    const wrapper = await mountPanel()
    await wrapper.get('[data-test="note-edit"]').trigger('click')
    await wrapper.get('[data-test="note-edit-input"]').setValue('Corregida')
    await wrapper.get('[data-test="note-edit-save"]').trigger('click')
    await flushPromises()
    expect(notesApi.editNote).toHaveBeenCalledWith('n1', 'Corregida')

    await wrapper.get('[data-test="note-delete"]').trigger('click')
    expect(notesApi.deleteNote).toHaveBeenCalledWith('n1')
  })

  it('shows the backend error', async () => {
    const wrapper = await mountPanel()
    error.value = 'Solo el autor puede editar la nota'
    await flushPromises()
    expect(wrapper.get('[data-test="notes-error"]').text()).toBe('Solo el autor puede editar la nota')
  })
})
