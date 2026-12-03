<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { Button } from '~/components/ui/button'
import { Textarea } from '~/components/ui/textarea'
import { useAuth } from '~/modules/auth/composables/useAuth'
import { formatDateTimeShort } from '~/utils/date'
import { userHasRole } from '~/modules/auth/types'
import { useNotes } from '../composables/useNotes'
import type { Note, NoteParent } from '../types'

const props = defineProps<{ parent: NoteParent }>()

const { user } = useAuth()
const { notes, loading, error, fetchNotes, addNote, editNote, deleteNote } = useNotes()

const draft = ref('')
const adding = ref(false)
const editingId = ref<string | null>(null)
const editDraft = ref('')

const load = () => fetchNotes(props.parent)
onMounted(load)
watch(() => props.parent, load, { deep: true })

/** Only the author edits or deletes a note; the backend also lets a super admin. */
const canManage = (note: Note) =>
  !!user.value && (note.author?.id === user.value.id || userHasRole(user.value, 'super_admin'))

const authorName = (note: Note) => {
  if (!note.author) return 'Usuario eliminado'
  const name = `${note.author.firstName ?? ''} ${note.author.lastName ?? ''}`.trim()
  return name || note.author.email
}

const handleAdd = async () => {
  if (!draft.value.trim()) return
  adding.value = true
  if (await addNote(props.parent, draft.value)) draft.value = ''
  adding.value = false
}

const startEdit = (note: Note) => {
  editingId.value = note.id
  editDraft.value = note.content
}

const saveEdit = async () => {
  if (!editingId.value || !editDraft.value.trim()) return
  if (await editNote(editingId.value, editDraft.value)) editingId.value = null
}

const remove = async (note: Note) => {
  await deleteNote(note.id)
}
</script>

<template>
  <div class="space-y-3" data-test="notes-panel">
    <p class="text-sm font-semibold">Notas ({{ notes.length }})</p>

    <div v-if="loading && !notes.length" class="text-xs text-muted-foreground">Cargando...</div>
    <p v-else-if="!notes.length" class="text-xs text-muted-foreground">Sin notas</p>

    <div v-for="note in notes" :key="note.id" class="rounded-md border p-3 space-y-2" data-test="note">
      <div class="flex items-center justify-between text-xs text-muted-foreground">
        <span>
          {{ authorName(note) }} · {{ formatDateTimeShort(note.createdAt) }}
          <span v-if="note.isEdited" class="italic">(editada)</span>
        </span>
        <div v-if="canManage(note) && editingId !== note.id" class="flex gap-2">
          <button type="button" class="hover:text-foreground" data-test="note-edit" @click="startEdit(note)">Editar</button>
          <button type="button" class="hover:text-destructive" data-test="note-delete" @click="remove(note)">Eliminar</button>
        </div>
      </div>
      <div v-if="editingId === note.id" class="space-y-2">
        <Textarea v-model="editDraft" rows="4" data-test="note-edit-input" />
        <div class="flex gap-2 justify-end">
          <Button size="sm" variant="outline" class="h-7 text-xs" @click="editingId = null">Cancelar</Button>
          <Button size="sm" class="h-7 text-xs" :disabled="!editDraft.trim()" data-test="note-edit-save" @click="saveEdit">Guardar</Button>
        </div>
      </div>
      <p v-else class="text-sm whitespace-pre-wrap break-words" data-test="note-content">{{ note.content }}</p>
    </div>

    <div class="space-y-2">
      <Textarea v-model="draft" rows="3" placeholder="Escribe una nota..." data-test="note-input" />
      <div class="flex items-center justify-between gap-2">
        <p v-if="error" class="text-xs text-destructive" data-test="notes-error">{{ error }}</p>
        <span v-else />
        <Button size="sm" class="h-7 text-xs" :disabled="!draft.trim() || adding" data-test="note-add" @click="handleAdd">
          {{ adding ? 'Guardando...' : 'Agregar nota' }}
        </Button>
      </div>
    </div>
  </div>
</template>
