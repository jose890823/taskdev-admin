<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { Button } from '~/components/ui/button'
import { Badge } from '~/components/ui/badge'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { Textarea } from '~/components/ui/textarea'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '~/components/ui/dialog'
import { useToast } from '~/composables/useToast'
import RequirementProgress from './RequirementProgress.vue'
import {
  requirementStatusLabels, requirementTypeLabel, useRequirements,
} from '../composables/useRequirements'
import {
  groupRequirements, moveWithinGroup, progressRangeParams, progressRanges,
  type ModuleRef, type ProgressRange, type RequirementGroup,
} from '../utils/grouping'
import type {
  CreateRequirementDto, ImportResult, RequirementPriority, RequirementStatus, RequirementType,
} from '../types'

const props = defineProps<{
  projectId: string
  projectSlug: string
  modules: ModuleRef[]
}>()

const toast = useToast()
const {
  requirements, summary, loading, error,
  fetchList, fetchSummary, create, reorder, importMarkdown,
} = useRequirements()

const filters = reactive({
  type: '' as RequirementType | '',
  status: '' as RequirementStatus | '',
  moduleId: '',
  search: '',
  progress: 'all' as ProgressRange,
})
const byModule = ref(false)

const load = async () => {
  await Promise.all([
    fetchList(props.projectId, {
      type: filters.type,
      status: filters.status,
      moduleId: filters.moduleId,
      search: filters.search.trim(),
      ...progressRangeParams(filters.progress),
    }),
    fetchSummary(props.projectId),
  ])
}

watch(() => [filters.type, filters.status, filters.moduleId, filters.progress], load)
onMounted(load)

const hasFilters = computed(() =>
  !!(filters.type || filters.status || filters.moduleId || filters.search || filters.progress !== 'all'))

const clearFilters = () => {
  filters.type = ''
  filters.status = ''
  filters.moduleId = ''
  filters.search = ''
  filters.progress = 'all'
  load()
}

const groups = computed(() => groupRequirements(requirements.value, props.modules, byModule.value))

const summaryText = computed(() => {
  const s = summary.value
  if (!s) return ''
  const base = `${s.done} de ${s.total} requisitos completos`
  return s.percentDone === null ? base : `${base} (${s.percentDone} %)`
})

// --- Reorder (only over the full, unfiltered list: positions are list indexes) ---
const reordering = ref(false)

const move = async (group: RequirementGroup, id: string, direction: -1 | 1) => {
  const next = moveWithinGroup(requirements.value, group.items, id, direction)
  if (!next) return
  requirements.value = next
  reordering.value = true
  const ok = await reorder(props.projectId, next.map(r => r.id))
  reordering.value = false
  if (!ok) {
    toast.error('No se pudo reordenar', error.value ?? undefined)
    await load()
  }
}

const statusVariant = (status: RequirementStatus) =>
  status === 'done' ? 'default' : status === 'discarded' ? 'outline' : 'secondary'

const detailPath = (id: string) => `/projects/${props.projectSlug}/requirements/${id}`

// --- Create ---
const showCreate = ref(false)
const saving = ref(false)
const emptyForm = (): CreateRequirementDto & { moduleId: string } => ({
  type: 'functional',
  title: '',
  code: '',
  description: '',
  acceptanceCriteria: '',
  priority: 'medium',
  status: 'draft',
  moduleId: '',
})
const form = reactive(emptyForm())

const openCreate = () => {
  Object.assign(form, emptyForm())
  showCreate.value = true
}

const handleCreate = async () => {
  if (!form.title.trim()) return
  saving.value = true
  const dto: CreateRequirementDto = {
    type: form.type,
    title: form.title.trim(),
    priority: form.priority as RequirementPriority,
    status: form.status as RequirementStatus,
  }
  if (form.code?.trim()) dto.code = form.code.trim()
  if (form.description?.trim()) dto.description = form.description.trim()
  if (form.acceptanceCriteria?.trim()) dto.acceptanceCriteria = form.acceptanceCriteria.trim()
  if (form.moduleId) dto.moduleId = form.moduleId
  const created = await create(props.projectId, dto)
  saving.value = false
  if (!created) {
    toast.error('No se pudo crear el requisito', error.value ?? undefined)
    return
  }
  toast.success(`Requisito ${created.code} creado`)
  showCreate.value = false
  await load()
}

// --- Import ---
const showImport = ref(false)
const markdown = ref('')
const importing = ref(false)
const importResult = ref<ImportResult | null>(null)

const skipReasons: Record<ImportResult['skipped'][number]['reason'], string> = {
  already_exists: 'ya existe',
  duplicate_in_document: 'repetido en el documento',
  missing_title: 'sin título',
}

const openImport = () => {
  markdown.value = ''
  importResult.value = null
  showImport.value = true
}

const handleImport = async () => {
  if (!markdown.value.trim()) return
  importing.value = true
  const result = await importMarkdown(props.projectId, markdown.value)
  importing.value = false
  if (!result) {
    toast.error('No se pudo importar', error.value ?? undefined)
    return
  }
  importResult.value = result
  if (result.created.length) await load()
}

const selectClass = 'h-8 rounded-md border border-input bg-background px-2 text-sm'
</script>

<template>
  <div class="space-y-3">
    <!-- Header + global progress (RF-R07) -->
    <div class="flex items-center justify-between gap-3 flex-wrap">
      <div>
        <p class="text-sm font-semibold">Requisitos ({{ requirements.length }})</p>
        <p v-if="summary" class="text-xs text-muted-foreground" data-test="requirements-summary">
          {{ summaryText }}
          <span v-if="summary.withoutTasks"> · {{ summary.withoutTasks }} sin tareas</span>
          <span v-if="summary.discarded"> · {{ summary.discarded }} descartados</span>
        </p>
      </div>
      <div class="flex gap-2">
        <Button size="sm" variant="outline" class="h-7 text-xs" data-test="open-import" @click="openImport">
          Importar Markdown
        </Button>
        <Button size="sm" class="h-7 text-xs" data-test="open-create" @click="openCreate">
          Nuevo requisito
        </Button>
      </div>
    </div>

    <!-- Filters (RF-R08) -->
    <div class="flex items-center gap-2 flex-wrap">
      <Input
        v-model="filters.search"
        placeholder="Buscar por código o título..."
        class="h-8 max-w-xs"
        data-test="filter-search"
        @keyup.enter="load"
      />
      <select v-model="filters.type" :class="selectClass" data-test="filter-type" aria-label="Tipo">
        <option value="">RF y RNF</option>
        <option value="functional">RF</option>
        <option value="non_functional">RNF</option>
      </select>
      <select v-model="filters.status" :class="selectClass" data-test="filter-status" aria-label="Estado">
        <option value="">Todos los estados</option>
        <option v-for="(label, value) in requirementStatusLabels" :key="value" :value="value">{{ label }}</option>
      </select>
      <select v-model="filters.moduleId" :class="selectClass" data-test="filter-module" aria-label="Módulo">
        <option value="">Todos los módulos</option>
        <option value="none">Sin módulo</option>
        <option v-for="m in modules" :key="m.id" :value="m.id">{{ m.name }}</option>
      </select>
      <select v-model="filters.progress" :class="selectClass" data-test="filter-progress" aria-label="Progreso">
        <option v-for="r in progressRanges" :key="r.value" :value="r.value">{{ r.label }}</option>
      </select>
      <label class="flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer">
        <input v-model="byModule" type="checkbox" data-test="group-by-module" />
        Agrupar por módulo
      </label>
      <Button v-if="hasFilters" size="sm" variant="ghost" class="h-7 text-xs" @click="clearFilters">
        Limpiar filtros
      </Button>
    </div>

    <p v-if="hasFilters && requirements.length > 1" class="text-[11px] text-muted-foreground">
      Quita los filtros para reordenar.
    </p>
    <p v-if="error && !showCreate && !showImport" class="text-xs text-destructive">{{ error }}</p>

    <div v-if="loading && !requirements.length" class="text-xs text-muted-foreground">Cargando...</div>
    <div v-else-if="!requirements.length" class="text-xs text-muted-foreground py-6 text-center" data-test="requirements-empty">
      {{ hasFilters ? 'Ningún requisito coincide con los filtros' : 'Este proyecto aún no tiene requisitos' }}
    </div>

    <!-- Grouped list (§6) -->
    <div v-for="group in groups" :key="group.key" class="space-y-1" data-test="requirement-group">
      <p class="text-xs font-semibold text-muted-foreground uppercase tracking-wide pt-2">
        {{ group.type === 'functional' ? 'Funcionales (RF)' : 'No funcionales (RNF)' }}<span
          v-if="group.moduleName"
          class="normal-case font-normal"
        > · {{ group.moduleName }}</span>
      </p>
      <NuxtLink
        v-for="(req, index) in group.items"
        :key="req.id"
        :to="detailPath(req.id)"
        class="flex items-center gap-3 rounded-md border px-3 py-2 hover:bg-muted/50 transition-colors"
        data-test="requirement-row"
      >
        <span class="font-mono text-xs w-20 shrink-0">{{ req.code }}</span>
        <span class="flex-1 text-sm truncate" :class="req.status === 'discarded' ? 'line-through text-muted-foreground' : ''">
          {{ req.title }}
        </span>
        <Badge :variant="statusVariant(req.status)" class="text-[10px]">{{ requirementStatusLabels[req.status] }}</Badge>
        <span class="text-xs text-muted-foreground w-16 text-right" data-test="task-count">
          {{ req.progress.totalTasks }} {{ req.progress.totalTasks === 1 ? 'tarea' : 'tareas' }}
        </span>
        <RequirementProgress :progress="req.progress" compact />
        <div v-if="!hasFilters" class="flex flex-col -my-1" @click.prevent.stop>
          <button
            type="button"
            class="text-[10px] leading-none px-1 text-muted-foreground hover:text-foreground disabled:opacity-30"
            :disabled="reordering || index === 0"
            :aria-label="`Subir ${req.code}`"
            data-test="move-up"
            @click="move(group, req.id, -1)"
          >▲</button>
          <button
            type="button"
            class="text-[10px] leading-none px-1 text-muted-foreground hover:text-foreground disabled:opacity-30"
            :disabled="reordering || index === group.items.length - 1"
            :aria-label="`Bajar ${req.code}`"
            data-test="move-down"
            @click="move(group, req.id, 1)"
          >▼</button>
        </div>
      </NuxtLink>
    </div>

    <!-- Create dialog (RF-R01..R03) -->
    <Dialog v-model:open="showCreate">
      <DialogContent class="max-w-lg">
        <DialogHeader>
          <DialogTitle>Nuevo requisito</DialogTitle>
          <DialogDescription>Sin código se genera el siguiente RF-NN / RNF-NN.</DialogDescription>
        </DialogHeader>
        <form class="space-y-3" data-test="create-form" @submit.prevent="handleCreate">
          <div class="grid grid-cols-2 gap-3">
            <div class="space-y-1">
              <Label for="req-type">Tipo</Label>
              <select id="req-type" v-model="form.type" :class="[selectClass, 'w-full']" data-test="create-type">
                <option value="functional">Funcional (RF)</option>
                <option value="non_functional">No funcional (RNF)</option>
              </select>
            </div>
            <div class="space-y-1">
              <Label for="req-code">Código (opcional)</Label>
              <Input id="req-code" v-model="form.code" placeholder="RF-01" class="h-8" data-test="create-code" />
            </div>
          </div>
          <div class="space-y-1">
            <Label for="req-title">Título</Label>
            <Input id="req-title" v-model="form.title" class="h-8" data-test="create-title" />
          </div>
          <div class="grid grid-cols-3 gap-3">
            <div class="space-y-1">
              <Label for="req-status">Estado</Label>
              <select id="req-status" v-model="form.status" :class="[selectClass, 'w-full']">
                <option v-for="(label, value) in requirementStatusLabels" :key="value" :value="value">{{ label }}</option>
              </select>
            </div>
            <div class="space-y-1">
              <Label for="req-priority">Prioridad</Label>
              <select id="req-priority" v-model="form.priority" :class="[selectClass, 'w-full']">
                <option value="low">Baja</option>
                <option value="medium">Media</option>
                <option value="high">Alta</option>
                <option value="urgent">Urgente</option>
              </select>
            </div>
            <div class="space-y-1">
              <Label for="req-module">Módulo</Label>
              <select id="req-module" v-model="form.moduleId" :class="[selectClass, 'w-full']" data-test="create-module">
                <option value="">Sin módulo</option>
                <option v-for="m in modules" :key="m.id" :value="m.id">{{ m.name }}</option>
              </select>
            </div>
          </div>
          <div class="space-y-1">
            <Label for="req-description">Descripción</Label>
            <Textarea id="req-description" v-model="form.description" rows="3" />
          </div>
          <div class="space-y-1">
            <Label for="req-criteria">Criterios de aceptación</Label>
            <Textarea id="req-criteria" v-model="form.acceptanceCriteria" rows="3" />
          </div>
          <p v-if="error" class="text-xs text-destructive">{{ error }}</p>
          <DialogFooter>
            <Button type="button" variant="outline" @click="showCreate = false">Cancelar</Button>
            <Button type="submit" :disabled="!form.title.trim() || saving" data-test="create-submit">
              {{ saving ? 'Creando...' : 'Crear' }}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>

    <!-- Import dialog (RF-R11) -->
    <Dialog v-model:open="showImport">
      <DialogContent class="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Importar requisitos desde Markdown</DialogTitle>
          <DialogDescription>
            Una línea por requisito que empiece con su código: "RF-01 Iniciar sesión", "- RNF-02: Tiempo de respuesta". Sirven listas, títulos y tablas.
          </DialogDescription>
        </DialogHeader>
        <Textarea v-model="markdown" rows="10" class="font-mono text-xs" placeholder="- RF-01 Iniciar sesión con email" data-test="import-markdown" />
        <div v-if="importResult" class="text-xs space-y-1" data-test="import-result">
          <p>
            {{ importResult.created.length }} creados de {{ importResult.totalFound }} encontrados.
          </p>
          <ul v-if="importResult.skipped.length" class="text-muted-foreground list-disc pl-4">
            <li v-for="s in importResult.skipped" :key="`${s.code}-${s.line}`">
              {{ s.code }} (línea {{ s.line }}): {{ skipReasons[s.reason] }}
            </li>
          </ul>
        </div>
        <p v-if="error" class="text-xs text-destructive">{{ error }}</p>
        <DialogFooter>
          <Button variant="outline" @click="showImport = false">Cerrar</Button>
          <Button :disabled="!markdown.trim() || importing" data-test="import-submit" @click="handleImport">
            {{ importing ? 'Importando...' : 'Importar' }}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </div>
</template>
