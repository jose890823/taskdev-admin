<script setup lang="ts">
import { computed, ref } from 'vue'
import { Popover, PopoverContent, PopoverTrigger } from '~/components/ui/popover'
import type { TaskAssignee } from '~/modules/tasks/types'
import { useProjects } from '~/modules/projects/composables/useProjects'
import { useTasks } from '~/modules/tasks/composables/useTasks'
import { useToast } from '~/composables/useToast'

/**
 * Assigns or unassigns project members of a task in one click, from wherever
 * the task is shown (the board's cards). Clicks never reach the card.
 */
const props = withDefaults(defineProps<{
  taskId: string
  projectId: string
  assignees: TaskAssignee[]
  maxAvatars?: number
}>(), {
  maxAvatars: 3,
})

const emit = defineEmits<{
  updated: [assignees: TaskAssignee[]]
}>()

const { projectMembers, fetchMembers } = useProjects()
const { update, error } = useTasks()
const toast = useToast()

const open = ref(false)
const loadingMembers = ref(false)
const savingId = ref<string | null>(null)
const membersLoaded = ref(false)

const assignedIds = computed(() => props.assignees.map(a => a.id))

const nameOf = (u?: { firstName?: string, lastName?: string, email?: string } | null) =>
  `${u?.firstName ?? ''} ${u?.lastName ?? ''}`.trim() || u?.email || ''

const initialsOf = (u: TaskAssignee) =>
  ((u.firstName?.[0] ?? '') + (u.lastName?.[0] ?? '')).toUpperCase() || u.email?.[0]?.toUpperCase() || '?'

const members = computed(() =>
  projectMembers.value
    .filter(m => m.user)
    .map(m => ({ id: m.userId, name: nameOf(m.user) }))
    .sort((a, b) => a.name.localeCompare(b.name)),
)

const handleOpen = async () => {
  open.value = true
  if (membersLoaded.value) return
  loadingMembers.value = true
  try {
    await fetchMembers(props.projectId)
    membersLoaded.value = true
  } finally {
    loadingMembers.value = false
  }
}

const toggle = async (member: { id: string, name: string }) => {
  if (savingId.value) return
  const removing = assignedIds.value.includes(member.id)
  const ids = removing
    ? assignedIds.value.filter(id => id !== member.id)
    : [...assignedIds.value, member.id]
  savingId.value = member.id
  try {
    const task = await update(props.taskId, { assignedToIds: ids })
    if (!task) {
      toast.error(error.value || 'No se pudo cambiar la asignación')
      return
    }
    emit('updated', task.assignees ?? [])
    toast.success(removing ? `Se quitó a ${member.name}` : `Asignada a ${member.name}`)
  } finally {
    savingId.value = null
  }
}
</script>

<template>
  <div @click.stop @pointerdown.stop>
    <Popover v-model:open="open">
      <PopoverTrigger as-child>
        <button
          type="button"
          data-test="quick-assign-trigger"
          class="flex items-center -space-x-1.5 rounded-full p-0.5 hover:ring-2 hover:ring-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          :title="assignees.length ? 'Cambiar asignados' : 'Asignar'"
          :aria-label="assignees.length ? 'Cambiar asignados' : 'Asignar'"
          @click="handleOpen"
        >
          <template v-if="assignees.length">
            <span
              v-for="(assignee, idx) in assignees.slice(0, maxAvatars)"
              :key="assignee.id"
              class="w-6 h-6 rounded-full bg-primary/20 text-primary flex items-center justify-center text-[10px] font-semibold ring-1 ring-background"
              :title="nameOf(assignee)"
              :style="{ zIndex: maxAvatars - idx }"
            >
              {{ initialsOf(assignee) }}
            </span>
            <span
              v-if="assignees.length > maxAvatars"
              class="w-6 h-6 rounded-full bg-muted text-muted-foreground flex items-center justify-center text-[9px] font-semibold ring-1 ring-background"
            >
              +{{ assignees.length - maxAvatars }}
            </span>
          </template>
          <span
            v-else
            class="w-6 h-6 rounded-full border border-dashed border-muted-foreground/50 text-muted-foreground flex items-center justify-center"
          >
            <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M19 8v6M22 11h-6" /></svg>
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent class="w-56 p-2" align="end">
        <p class="text-xs font-medium text-muted-foreground px-1 pb-1">Asignar a</p>
        <p v-if="loadingMembers" class="text-xs text-muted-foreground px-1 py-1.5">Cargando miembros…</p>
        <p v-else-if="members.length === 0" class="text-xs text-muted-foreground px-1 py-1.5">El proyecto no tiene miembros</p>
        <div v-else class="max-h-64 overflow-y-auto space-y-0.5">
          <button
            v-for="member in members"
            :key="member.id"
            type="button"
            role="menuitemcheckbox"
            data-test="quick-assign-member"
            :aria-checked="assignedIds.includes(member.id) ? 'true' : 'false'"
            :disabled="savingId !== null"
            class="w-full flex items-center gap-2 px-1 py-1.5 rounded text-left hover:bg-muted disabled:opacity-60"
            @click="toggle(member)"
          >
            <span
              class="w-4 h-4 rounded border flex items-center justify-center shrink-0"
              :class="assignedIds.includes(member.id) ? 'bg-primary border-primary text-primary-foreground' : 'border-muted-foreground/40'"
            >
              <svg v-if="savingId === member.id" class="w-3 h-3 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M21 12a9 9 0 1 1-6.2-8.6" /></svg>
              <svg v-else-if="assignedIds.includes(member.id)" class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M20 6 9 17l-5-5" /></svg>
            </span>
            <span class="text-sm truncate">{{ member.name }}</span>
          </button>
        </div>
      </PopoverContent>
    </Popover>
  </div>
</template>
