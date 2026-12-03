import { ref } from 'vue'
import { useRequirementsApi } from './api'
import type { Note, NoteParent } from '../types'

const parentPath = (parent: NoteParent) =>
  'requirementId' in parent ? `/requirements/${parent.requirementId}/notes` : `/tasks/${parent.taskId}/notes`

/** Notes of a requirement or a task: free-length annotations, separate from comments. */
export const useNotes = () => {
  const { call, messageOf } = useRequirementsApi()
  const notes = ref<Note[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)

  const attempt = async (fn: () => Promise<void>, fallback: string): Promise<boolean> => {
    error.value = null
    try {
      await fn()
      return true
    } catch (e) {
      error.value = messageOf(e, fallback)
      return false
    }
  }

  const fetchNotes = async (parent: NoteParent) => {
    loading.value = true
    await attempt(async () => {
      notes.value = await call<Note[]>(parentPath(parent))
    }, 'Error cargando notas')
    loading.value = false
  }

  const addNote = (parent: NoteParent, content: string) =>
    attempt(async () => {
      const note = await call<Note>(parentPath(parent), { method: 'POST', body: { content } })
      notes.value = [...notes.value, note]
    }, 'Error agregando la nota')

  const editNote = (id: string, content: string) =>
    attempt(async () => {
      const note = await call<Note>(`/notes/${id}`, { method: 'PATCH', body: { content } })
      notes.value = notes.value.map(n => (n.id === id ? note : n))
    }, 'Error editando la nota')

  const deleteNote = (id: string) =>
    attempt(async () => {
      await call(`/notes/${id}`, { method: 'DELETE' })
      notes.value = notes.value.filter(n => n.id !== id)
    }, 'Error eliminando la nota')

  return { notes, loading, error, fetchNotes, addNote, editNote, deleteNote }
}
