import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useRequirements, progressLabel, requirementTypeLabel } from '~/modules/requirements/composables/useRequirements'
import { useNotes } from '~/modules/requirements/composables/useNotes'

const fetchMock = vi.hoisted(() => vi.fn())
const accessToken = vi.hoisted(() => ({ value: 'jwt-1' }))

vi.mock('~/modules/auth/composables/useAuth', () => ({
  useAuth: () => ({ accessToken }),
}))
vi.mock('#app', () => ({
  useRuntimeConfig: () => ({ public: { apiUrl: 'https://api.test/api' } }),
}))

const API = 'https://api.test/api'
const auth = { Authorization: 'Bearer jwt-1' }
const ok = (data: unknown) => ({ success: true, data })
const httpError = (message: string) => Object.assign(new Error('http'), { data: { error: { message } } })

const progress = (total: number, done: number) => ({
  totalTasks: total,
  completedTasks: done,
  percent: total ? Math.floor((done / total) * 100) : null,
  hasTasks: total > 0,
  isFullyCompleted: total > 0 && done === total,
})

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubGlobal('$fetch', fetchMock)
})

describe('progress labels', () => {
  it('shows "sin tareas" instead of 0 % when nothing is linked', () => {
    expect(progressLabel(progress(0, 0))).toBe('sin tareas')
    expect(progressLabel(progress(3, 2))).toBe('2/3 · 66 %')
    expect(progressLabel(progress(4, 0))).toBe('0/4 · 0 %')
  })

  it('labels RF and RNF', () => {
    expect(requirementTypeLabel('functional')).toBe('RF')
    expect(requirementTypeLabel('non_functional')).toBe('RNF')
  })
})

describe('useRequirements', () => {
  it('lists requirements with the filters as query params, dropping empty ones', async () => {
    fetchMock.mockResolvedValueOnce(ok([{ id: 'r1', code: 'RF-01' }]))
    const { requirements, fetchList } = useRequirements()

    await fetchList('p1', { type: 'functional', status: '', moduleId: 'none', minProgress: 50, maxProgress: undefined })

    expect(fetchMock).toHaveBeenCalledWith(`${API}/projects/p1/requirements`, {
      headers: auth,
      params: { type: 'functional', moduleId: 'none', minProgress: 50 },
    })
    expect(requirements.value).toEqual([{ id: 'r1', code: 'RF-01' }])
  })

  it('loads the project summary', async () => {
    fetchMock.mockResolvedValueOnce(ok({ total: 60, done: 18 }))
    const { summary, fetchSummary } = useRequirements()
    await fetchSummary('p1')
    expect(fetchMock).toHaveBeenCalledWith(`${API}/projects/p1/requirements/summary`, { headers: auth })
    expect(summary.value).toEqual({ total: 60, done: 18 })
  })

  it('creates, updates and deletes a requirement', async () => {
    const { create, update, remove } = useRequirements()
    fetchMock.mockResolvedValueOnce(ok({ id: 'r1' }))
    expect(await create('p1', { type: 'functional', title: 'Login' })).toEqual({ id: 'r1' })
    expect(fetchMock).toHaveBeenLastCalledWith(`${API}/projects/p1/requirements`, {
      method: 'POST', headers: auth, body: { type: 'functional', title: 'Login' },
    })

    fetchMock.mockResolvedValueOnce(ok({ id: 'r1', status: 'done' }))
    expect(await update('r1', { status: 'done', moduleId: null })).toEqual({ id: 'r1', status: 'done' })
    expect(fetchMock).toHaveBeenLastCalledWith(`${API}/requirements/r1`, {
      method: 'PATCH', headers: auth, body: { status: 'done', moduleId: null },
    })

    fetchMock.mockResolvedValueOnce(ok(null))
    expect(await remove('r1')).toBe(true)
    expect(fetchMock).toHaveBeenLastCalledWith(`${API}/requirements/r1`, { method: 'DELETE', headers: auth })
  })

  it('keeps the backend message when an action is refused', async () => {
    fetchMock.mockRejectedValueOnce(httpError('No tienes permiso para eliminar requisitos'))
    const { remove, error } = useRequirements()
    expect(await remove('r1')).toBe(false)
    expect(error.value).toBe('No tienes permiso para eliminar requisitos')
  })

  it('sends the whole new order to reorder', async () => {
    fetchMock.mockResolvedValueOnce(ok(null))
    const { reorder } = useRequirements()
    expect(await reorder('p1', ['r2', 'r1'])).toBe(true)
    expect(fetchMock).toHaveBeenCalledWith(`${API}/projects/p1/requirements/reorder`, {
      method: 'PATCH', headers: auth, body: { ids: ['r2', 'r1'] },
    })
  })

  it('imports markdown and returns created and skipped', async () => {
    const result = { totalFound: 2, created: [{ id: 'r1', code: 'RF-01' }], skipped: [{ code: 'RF-02', line: 3, reason: 'already_exists' }] }
    fetchMock.mockResolvedValueOnce(ok(result))
    const { importMarkdown } = useRequirements()
    expect(await importMarkdown('p1', '- RF-01 Login')).toEqual(result)
    expect(fetchMock).toHaveBeenCalledWith(`${API}/projects/p1/requirements/import`, {
      method: 'POST', headers: auth, body: { markdown: '- RF-01 Login' },
    })
  })

  it('loads the detail and links and unlinks tasks from the requirement', async () => {
    const { current, fetchById, linkTasks, unlinkTask } = useRequirements()
    fetchMock.mockResolvedValueOnce(ok({ id: 'r1', tasks: [] }))
    await fetchById('r1')
    expect(fetchMock).toHaveBeenLastCalledWith(`${API}/requirements/r1`, { headers: auth })
    expect(current.value).toEqual({ id: 'r1', tasks: [] })

    fetchMock.mockResolvedValueOnce(ok({ linkedTaskIds: ['t1'], alreadyLinkedTaskIds: [], progress: progress(1, 0) }))
    expect(await linkTasks('r1', ['t1'])).toBe(true)
    expect(fetchMock).toHaveBeenLastCalledWith(`${API}/requirements/r1/tasks`, {
      method: 'POST', headers: auth, body: { taskIds: ['t1'] },
    })

    fetchMock.mockResolvedValueOnce(ok({ unlinked: true, progress: progress(0, 0) }))
    expect(await unlinkTask('r1', 't1')).toBe(true)
    expect(fetchMock).toHaveBeenLastCalledWith(`${API}/requirements/r1/tasks/t1`, { method: 'DELETE', headers: auth })
  })

  it('reads, links and unlinks the requirements of a task', async () => {
    const { taskRequirements, fetchTaskRequirements, linkToTask, unlinkFromTask } = useRequirements()
    fetchMock.mockResolvedValueOnce(ok([{ id: 'r1' }]))
    await fetchTaskRequirements('t1')
    expect(fetchMock).toHaveBeenLastCalledWith(`${API}/tasks/t1/requirements`, { headers: auth })
    expect(taskRequirements.value).toEqual([{ id: 'r1' }])

    fetchMock.mockResolvedValueOnce(ok({}))
    expect(await linkToTask('t1', ['r1', 'r2'])).toBe(true)
    expect(fetchMock).toHaveBeenLastCalledWith(`${API}/tasks/t1/requirements`, {
      method: 'POST', headers: auth, body: { requirementIds: ['r1', 'r2'] },
    })

    fetchMock.mockResolvedValueOnce(ok({}))
    expect(await unlinkFromTask('t1', 'r1')).toBe(true)
    expect(fetchMock).toHaveBeenLastCalledWith(`${API}/tasks/t1/requirements/r1`, { method: 'DELETE', headers: auth })
  })
})

describe('useNotes', () => {
  it('lists and adds notes of a requirement or a task', async () => {
    const { notes, fetchNotes, addNote } = useNotes()
    fetchMock.mockResolvedValueOnce(ok([{ id: 'n1', content: 'hola' }]))
    await fetchNotes({ requirementId: 'r1' })
    expect(fetchMock).toHaveBeenLastCalledWith(`${API}/requirements/r1/notes`, { headers: auth })
    expect(notes.value).toEqual([{ id: 'n1', content: 'hola' }])

    fetchMock.mockResolvedValueOnce(ok({ id: 'n2', content: 'nota larga' }))
    expect(await addNote({ taskId: 't1' }, 'nota larga')).toBe(true)
    expect(fetchMock).toHaveBeenLastCalledWith(`${API}/tasks/t1/notes`, {
      method: 'POST', headers: auth, body: { content: 'nota larga' },
    })
    expect(notes.value.map(n => n.id)).toEqual(['n1', 'n2'])
  })

  it('edits and deletes a note in place', async () => {
    const { notes, fetchNotes, editNote, deleteNote } = useNotes()
    fetchMock.mockResolvedValueOnce(ok([{ id: 'n1', content: 'a' }, { id: 'n2', content: 'b' }]))
    await fetchNotes({ taskId: 't1' })

    fetchMock.mockResolvedValueOnce(ok({ id: 'n1', content: 'a2', isEdited: true }))
    expect(await editNote('n1', 'a2')).toBe(true)
    expect(fetchMock).toHaveBeenLastCalledWith(`${API}/notes/n1`, { method: 'PATCH', headers: auth, body: { content: 'a2' } })
    expect(notes.value[0]).toEqual({ id: 'n1', content: 'a2', isEdited: true })

    fetchMock.mockResolvedValueOnce(ok(null))
    expect(await deleteNote('n2')).toBe(true)
    expect(fetchMock).toHaveBeenLastCalledWith(`${API}/notes/n2`, { method: 'DELETE', headers: auth })
    expect(notes.value.map(n => n.id)).toEqual(['n1'])
  })

  it('keeps notes unchanged and reports the error when editing is refused', async () => {
    const { notes, fetchNotes, editNote, error } = useNotes()
    fetchMock.mockResolvedValueOnce(ok([{ id: 'n1', content: 'a' }]))
    await fetchNotes({ taskId: 't1' })
    fetchMock.mockRejectedValueOnce(httpError('Solo el autor puede editar la nota'))
    expect(await editNote('n1', 'x')).toBe(false)
    expect(error.value).toBe('Solo el autor puede editar la nota')
    expect(notes.value[0].content).toBe('a')
  })
})
