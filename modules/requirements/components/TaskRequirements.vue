<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { Button } from '~/components/ui/button'
import { useToast } from '~/composables/useToast'
import RequirementProgress from './RequirementProgress.vue'
import { useRequirements } from '../composables/useRequirements'

const props = defineProps<{
  taskId: string
  projectId: string
  /** Used to link each requirement to its detail page; without it the code is plain text. */
  projectSlug?: string | null
}>()

const toast = useToast()
const {
  requirements: projectRequirements, taskRequirements, error,
  fetchList, fetchTaskRequirements, linkToTask, unlinkFromTask,
} = useRequirements()

const selectedId = ref('')
const busy = ref(false)

onMounted(() => Promise.all([fetchTaskRequirements(props.taskId), fetchList(props.projectId)]))

const linkedIds = computed(() => new Set(taskRequirements.value.map(r => r.id)))
const candidates = computed(() => projectRequirements.value.filter(r => !linkedIds.value.has(r.id)))

const detailPath = (id: string) => (props.projectSlug ? `/projects/${props.projectSlug}/requirements/${id}` : null)

const handleLink = async () => {
  if (!selectedId.value) return
  busy.value = true
  const ok = await linkToTask(props.taskId, [selectedId.value])
  busy.value = false
  if (!ok) {
    toast.error('No se pudo vincular el requisito', error.value ?? undefined)
    return
  }
  selectedId.value = ''
  await fetchTaskRequirements(props.taskId)
}

const handleUnlink = async (requirementId: string) => {
  if (!(await unlinkFromTask(props.taskId, requirementId))) {
    toast.error('No se pudo desvincular el requisito', error.value ?? undefined)
    return
  }
  await fetchTaskRequirements(props.taskId)
}
</script>

<template>
  <div class="space-y-3" data-test="task-requirements">
    <p class="text-sm font-semibold">Requisitos ({{ taskRequirements.length }})</p>
    <p v-if="!taskRequirements.length" class="text-xs text-muted-foreground">Esta tarea no está vinculada a ningún requisito</p>

    <div
      v-for="r in taskRequirements"
      :key="r.id"
      class="flex items-center gap-3 rounded-md border px-3 py-2"
      data-test="task-requirement"
    >
      <NuxtLink v-if="detailPath(r.id)" :to="detailPath(r.id)!" class="font-mono text-xs hover:underline w-20 shrink-0">{{ r.code }}</NuxtLink>
      <span v-else class="font-mono text-xs w-20 shrink-0">{{ r.code }}</span>
      <span class="flex-1 text-sm truncate">{{ r.title }}</span>
      <RequirementProgress :progress="r.progress" compact />
      <button
        type="button"
        class="text-xs text-muted-foreground hover:text-destructive"
        data-test="requirement-unlink"
        @click="handleUnlink(r.id)"
      >
        Quitar
      </button>
    </div>

    <div v-if="candidates.length" class="flex items-center gap-2 pt-2 border-t">
      <select
        v-model="selectedId"
        class="h-8 flex-1 min-w-0 rounded-md border border-input bg-background px-2 text-sm"
        data-test="requirement-select"
        aria-label="Requisito a vincular"
      >
        <option value="">Vincular a un requisito...</option>
        <option v-for="r in candidates" :key="r.id" :value="r.id">{{ r.code }} · {{ r.title }}</option>
      </select>
      <Button size="sm" class="h-8" :disabled="!selectedId || busy" data-test="requirement-link" @click="handleLink">
        Vincular
      </Button>
    </div>
  </div>
</template>
