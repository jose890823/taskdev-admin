<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { Button } from '~/components/ui/button'
import { Badge } from '~/components/ui/badge'
import { Card, CardContent } from '~/components/ui/card'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { Textarea } from '~/components/ui/textarea'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
  AlertDialogTrigger,
} from '~/components/ui/alert-dialog'
import { useToast } from '~/composables/useToast'
import { useProjects } from '~/modules/projects/composables/useProjects'
import { useTasks } from '~/modules/tasks/composables/useTasks'
import NotesPanel from '~/modules/requirements/components/NotesPanel.vue'
import RequirementProgress from '~/modules/requirements/components/RequirementProgress.vue'
import {
  requirementStatusLabels, requirementTypeLabel, useRequirements,
} from '~/modules/requirements/composables/useRequirements'
import type {
  RequirementPriority, RequirementStatus, UpdateRequirementDto,
} from '~/modules/requirements/types'

definePageMeta({
  middleware: ['auth', 'module-access'],
  layout: 'sidebar-vertical',
})

const route = useRoute()
const slug = route.params.slug as string
const requirementId = route.params.id as string
const toast = useToast()

const { currentProject, projectModules, fetchBySlug, fetchModules } = useProjects()
const { tasks: projectTasks, fetchAll: fetchTasks } = useTasks()
const { current: requirement, loading, error, fetchById, update, remove, linkTasks, unlinkTask } = useRequirements()

const backPath = `/projects/${slug}?tab=requirements`
const notFound = ref(false)

// Editable fields
const editTitle = ref('')
const editDescription = ref('')
const editCriteria = ref('')
const editingTitle = ref(false)
const saving = ref(false)

const syncEdits = () => {
  if (!requirement.value) return
  editTitle.value = requirement.value.title
  editDescription.value = requirement.value.description ?? ''
  editCriteria.value = requirement.value.acceptanceCriteria ?? ''
}

const reload = async () => {
  await fetchById(requirementId)
  notFound.value = !requirement.value
  syncEdits()
}

onMounted(async () => {
  await Promise.all([reload(), fetchBySlug(slug)])
  if (currentProject.value) {
    await Promise.all([
      fetchModules(currentProject.value.id),
      fetchTasks({ projectId: currentProject.value.id, limit: 500 }),
    ])
  }
})

const save = async (dto: UpdateRequirementDto, message = 'Requisito actualizado') => {
  saving.value = true
  const result = await update(requirementId, dto)
  saving.value = false
  if (!result) {
    toast.error('No se pudo guardar', error.value ?? undefined)
    syncEdits()
    return false
  }
  toast.success(message)
  await reload()
  return true
}

const saveTitle = async () => {
  if (!editTitle.value.trim() || editTitle.value.trim() === requirement.value?.title) {
    editingTitle.value = false
    return
  }
  if (await save({ title: editTitle.value.trim() })) editingTitle.value = false
}

const saveTexts = () =>
  save({
    description: editDescription.value.trim() || null,
    acceptanceCriteria: editCriteria.value.trim() || null,
  })

const textsChanged = computed(() =>
  !!requirement.value
  && (editDescription.value.trim() !== (requirement.value.description ?? '')
    || editCriteria.value.trim() !== (requirement.value.acceptanceCriteria ?? '')))

const onStatus = (e: Event) => save({ status: (e.target as HTMLSelectElement).value as RequirementStatus })
const onPriority = (e: Event) => save({ priority: (e.target as HTMLSelectElement).value as RequirementPriority })
const onModule = (e: Event) => save({ moduleId: (e.target as HTMLSelectElement).value || null })

// Linking (RF-R04 / RF-R13: unconditional, any status)
const taskSearch = ref('')
const selectedTaskId = ref('')
const linking = ref(false)

const linkedIds = computed(() => new Set(requirement.value?.tasks.map(t => t.id) ?? []))
const linkableTasks = computed(() => {
  const q = taskSearch.value.trim().toLowerCase()
  return projectTasks.value
    .filter(t => !linkedIds.value.has(t.id))
    .filter(t => !q || t.title.toLowerCase().includes(q) || (t.systemCode ?? '').toLowerCase().includes(q))
    .slice(0, 100)
})

const handleLink = async () => {
  if (!selectedTaskId.value) return
  linking.value = true
  const ok = await linkTasks(requirementId, [selectedTaskId.value])
  linking.value = false
  if (!ok) {
    toast.error('No se pudo vincular la tarea', error.value ?? undefined)
    return
  }
  selectedTaskId.value = ''
  await reload()
}

const handleUnlink = async (taskId: string) => {
  if (!(await unlinkTask(requirementId, taskId))) {
    toast.error('No se pudo desvincular la tarea', error.value ?? undefined)
    return
  }
  await reload()
}

const handleDelete = async () => {
  if (!(await remove(requirementId))) {
    toast.error('No se pudo eliminar el requisito', error.value ?? undefined)
    return
  }
  toast.success('Requisito eliminado')
  await navigateTo(backPath)
}

const selectClass = 'h-8 rounded-md border border-input bg-background px-2 text-sm'
</script>

<template>
  <div class="container mx-auto py-6 space-y-4 max-w-5xl">
    <NuxtLink :to="backPath" class="text-xs text-muted-foreground hover:text-foreground">
      ← Requisitos{{ currentProject ? ` de ${currentProject.name}` : '' }}
    </NuxtLink>

    <div v-if="loading && !requirement" class="text-sm text-muted-foreground">Cargando...</div>
    <div v-else-if="notFound" class="text-sm text-destructive" data-test="not-found">
      {{ error || 'Requisito no encontrado' }}
    </div>

    <template v-else-if="requirement">
      <!-- Header -->
      <div class="flex items-start justify-between gap-4">
        <div class="space-y-1 flex-1 min-w-0">
          <div class="flex items-center gap-2">
            <span class="font-mono text-sm">{{ requirement.code }}</span>
            <Badge variant="outline" class="text-[10px]">{{ requirementTypeLabel(requirement.type) }}</Badge>
          </div>
          <div v-if="editingTitle" class="flex gap-2">
            <Input v-model="editTitle" class="h-9 text-lg" data-test="title-input" @keyup.enter="saveTitle" @keyup.esc="editingTitle = false" />
            <Button size="sm" :disabled="saving" @click="saveTitle">Guardar</Button>
          </div>
          <h1 v-else class="text-2xl font-bold tracking-tight cursor-text" data-test="title" @click="editingTitle = true">
            {{ requirement.title }}
          </h1>
        </div>
        <AlertDialog>
          <AlertDialogTrigger as-child>
            <Button size="sm" variant="outline" class="text-destructive" data-test="delete">Eliminar</Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>¿Eliminar {{ requirement.code }}?</AlertDialogTitle>
              <AlertDialogDescription>
                Se quitan sus vínculos con tareas. Las tareas no se eliminan. Solo el propietario o un administrador del proyecto puede hacerlo.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction data-test="delete-confirm" @click="handleDelete">Eliminar</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>

      <div class="grid gap-4 lg:grid-cols-3">
        <div class="lg:col-span-2 space-y-4">
          <!-- Description and acceptance criteria -->
          <Card>
            <CardContent class="p-4 space-y-3">
              <div class="space-y-1">
                <Label for="req-description">Descripción</Label>
                <Textarea id="req-description" v-model="editDescription" rows="4" data-test="description" />
              </div>
              <div class="space-y-1">
                <Label for="req-criteria">Criterios de aceptación</Label>
                <Textarea id="req-criteria" v-model="editCriteria" rows="4" data-test="criteria" />
              </div>
              <div class="flex justify-end">
                <Button size="sm" class="h-7 text-xs" :disabled="!textsChanged || saving" data-test="save-texts" @click="saveTexts">
                  Guardar cambios
                </Button>
              </div>
            </CardContent>
          </Card>

          <!-- Linked tasks -->
          <Card>
            <CardContent class="p-4 space-y-3">
              <p class="text-sm font-semibold">Tareas vinculadas ({{ requirement.tasks.length }})</p>
              <p v-if="!requirement.tasks.length" class="text-xs text-muted-foreground">Sin tareas vinculadas</p>
              <div
                v-for="task in requirement.tasks"
                :key="task.id"
                class="flex items-center gap-3 rounded-md border px-3 py-2"
                data-test="linked-task"
              >
                <span class="font-mono text-[11px] text-muted-foreground w-28 shrink-0">{{ task.systemCode }}</span>
                <NuxtLink :to="`/tasks/${task.id}`" class="flex-1 text-sm truncate hover:underline">{{ task.title }}</NuxtLink>
                <span v-if="task.status" class="flex items-center gap-1.5 text-xs" data-test="task-status">
                  <span class="w-2 h-2 rounded-full" :style="{ backgroundColor: task.status.color || 'currentColor' }" />
                  {{ task.status.name }}
                </span>
                <span v-else class="text-xs text-muted-foreground">Sin estado</span>
                <button
                  type="button"
                  class="text-xs text-muted-foreground hover:text-destructive"
                  data-test="unlink"
                  @click="handleUnlink(task.id)"
                >
                  Desvincular
                </button>
              </div>

              <div class="flex items-center gap-2 pt-2 border-t">
                <Input v-model="taskSearch" placeholder="Filtrar tareas del proyecto..." class="h-8 max-w-[200px]" />
                <select v-model="selectedTaskId" :class="[selectClass, 'flex-1 min-w-0']" data-test="task-select" aria-label="Tarea a vincular">
                  <option value="">Elegir tarea para vincular...</option>
                  <option v-for="t in linkableTasks" :key="t.id" :value="t.id">
                    {{ t.systemCode ? `${t.systemCode} · ` : '' }}{{ t.title }}
                  </option>
                </select>
                <Button size="sm" class="h-8" :disabled="!selectedTaskId || linking" data-test="link" @click="handleLink">
                  Vincular
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent class="p-4">
              <NotesPanel :parent="{ requirementId }" />
            </CardContent>
          </Card>
        </div>

        <!-- Side: progress and properties -->
        <Card class="h-fit">
          <CardContent class="p-4 space-y-4">
            <div class="space-y-1">
              <p class="text-xs text-muted-foreground">Progreso</p>
              <RequirementProgress :progress="requirement.progress" />
              <p class="text-[11px] text-muted-foreground">
                El estado "Hecho" se marca a mano: llegar al 100 % no lo cambia.
              </p>
            </div>
            <div class="space-y-1">
              <Label for="req-status">Estado</Label>
              <select id="req-status" :value="requirement.status" :class="[selectClass, 'w-full']" data-test="status" @change="onStatus">
                <option v-for="(label, value) in requirementStatusLabels" :key="value" :value="value">{{ label }}</option>
              </select>
            </div>
            <div class="space-y-1">
              <Label for="req-priority">Prioridad</Label>
              <select id="req-priority" :value="requirement.priority" :class="[selectClass, 'w-full']" @change="onPriority">
                <option value="low">Baja</option>
                <option value="medium">Media</option>
                <option value="high">Alta</option>
                <option value="urgent">Urgente</option>
              </select>
            </div>
            <div class="space-y-1">
              <Label for="req-module">Módulo</Label>
              <select id="req-module" :value="requirement.moduleId ?? ''" :class="[selectClass, 'w-full']" data-test="module" @change="onModule">
                <option value="">Sin módulo</option>
                <option v-for="m in projectModules" :key="m.id" :value="m.id">{{ m.name }}</option>
              </select>
            </div>
          </CardContent>
        </Card>
      </div>
    </template>
  </div>
</template>
