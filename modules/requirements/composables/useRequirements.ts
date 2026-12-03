import { ref } from 'vue'
import { useRequirementsApi } from './api'
import type {
  CreateRequirementDto,
  ImportResult,
  Requirement,
  RequirementDetail,
  RequirementFilters,
  RequirementProgress,
  RequirementStatus,
  RequirementType,
  RequirementsSummary,
  UpdateRequirementDto,
} from '../types'

export const requirementTypeLabel = (type: RequirementType): string =>
  type === 'functional' ? 'RF' : 'RNF'

export const requirementStatusLabels: Record<RequirementStatus, string> = {
  draft: 'Borrador',
  active: 'Activo',
  done: 'Hecho',
  discarded: 'Descartado',
}

/** "sin tareas" when nothing is linked: never shown as 0 % (RF-R10). */
export const progressLabel = (p: RequirementProgress): string =>
  p.hasTasks && p.percent !== null ? `${p.completedTasks}/${p.totalTasks} · ${p.percent} %` : 'sin tareas'

const cleanParams = (filters: RequirementFilters): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(filters).filter(([, v]) => v !== undefined && v !== null && v !== ''),
  )

export const useRequirements = () => {
  const { call, messageOf } = useRequirementsApi()
  const requirements = ref<Requirement[]>([])
  const summary = ref<RequirementsSummary | null>(null)
  const current = ref<RequirementDetail | null>(null)
  const taskRequirements = ref<Requirement[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)

  /** Runs a request, keeping the backend message on failure. Returns null when it failed. */
  const run = async <T>(fn: () => Promise<T>, fallback: string): Promise<T | null> => {
    error.value = null
    try {
      return await fn()
    } catch (e) {
      error.value = messageOf(e, fallback)
      return null
    }
  }

  const fetchList = async (projectId: string, filters: RequirementFilters = {}) => {
    loading.value = true
    const data = await run(
      () => call<Requirement[]>(`/projects/${projectId}/requirements`, { params: cleanParams(filters) }),
      'Error cargando requisitos',
    )
    if (data) requirements.value = data
    loading.value = false
  }

  const fetchSummary = async (projectId: string) => {
    const data = await run(
      () => call<RequirementsSummary>(`/projects/${projectId}/requirements/summary`),
      'Error cargando el progreso',
    )
    if (data) summary.value = data
  }

  const fetchById = async (id: string) => {
    loading.value = true
    const data = await run(() => call<RequirementDetail>(`/requirements/${id}`), 'Error cargando el requisito')
    if (data) current.value = data
    loading.value = false
  }

  const create = (projectId: string, dto: CreateRequirementDto) =>
    run(
      () => call<Requirement>(`/projects/${projectId}/requirements`, { method: 'POST', body: dto }),
      'Error creando el requisito',
    )

  const update = (id: string, dto: UpdateRequirementDto) =>
    run(() => call<Requirement>(`/requirements/${id}`, { method: 'PATCH', body: dto }), 'Error guardando el requisito')

  const remove = async (id: string) =>
    (await run(async () => {
      await call(`/requirements/${id}`, { method: 'DELETE' })
      return true
    }, 'Error eliminando el requisito')) ?? false

  const done = async (fn: () => Promise<unknown>, fallback: string) =>
    (await run(async () => {
      await fn()
      return true
    }, fallback)) ?? false

  /** Positions become the index in `ids`: always send the whole project list. */
  const reorder = (projectId: string, ids: string[]) =>
    done(() => call(`/projects/${projectId}/requirements/reorder`, { method: 'PATCH', body: { ids } }), 'Error reordenando requisitos')

  const importMarkdown = (projectId: string, markdown: string) =>
    run(
      () => call<ImportResult>(`/projects/${projectId}/requirements/import`, { method: 'POST', body: { markdown } }),
      'Error importando requisitos',
    )


  const linkTasks = (requirementId: string, taskIds: string[]) =>
    done(() => call(`/requirements/${requirementId}/tasks`, { method: 'POST', body: { taskIds } }), 'Error vinculando tareas')

  const unlinkTask = (requirementId: string, taskId: string) =>
    done(() => call(`/requirements/${requirementId}/tasks/${taskId}`, { method: 'DELETE' }), 'Error desvinculando la tarea')

  const fetchTaskRequirements = async (taskId: string) => {
    const data = await run(() => call<Requirement[]>(`/tasks/${taskId}/requirements`), 'Error cargando requisitos')
    if (data) taskRequirements.value = data
  }

  const linkToTask = (taskId: string, requirementIds: string[]) =>
    done(() => call(`/tasks/${taskId}/requirements`, { method: 'POST', body: { requirementIds } }), 'Error vinculando requisitos')

  const unlinkFromTask = (taskId: string, requirementId: string) =>
    done(() => call(`/tasks/${taskId}/requirements/${requirementId}`, { method: 'DELETE' }), 'Error desvinculando el requisito')

  return {
    requirements, summary, current, taskRequirements, loading, error,
    fetchList, fetchSummary, fetchById, create, update, remove, reorder, importMarkdown,
    linkTasks, unlinkTask, fetchTaskRequirements, linkToTask, unlinkFromTask,
  }
}
