export type RequirementType = 'functional' | 'non_functional'
export type RequirementStatus = 'draft' | 'active' | 'done' | 'discarded'
export type RequirementPriority = 'low' | 'medium' | 'high' | 'urgent'

export interface RequirementProgress {
  totalTasks: number
  completedTasks: number
  /** null when no task is linked ("sin tareas"). */
  percent: number | null
  hasTasks: boolean
  isFullyCompleted: boolean
}

export interface Requirement {
  id: string
  projectId: string
  moduleId: string | null
  code: string
  type: RequirementType
  title: string
  description: string | null
  acceptanceCriteria: string | null
  priority: RequirementPriority
  status: RequirementStatus
  position: number
  createdById: string
  createdAt: string
  updatedAt: string
  progress: RequirementProgress
}

export interface LinkedTask {
  id: string
  systemCode: string | null
  title: string
  type: string
  priority: string
  parentId: string | null
  completedAt: string | null
  linkedAt: string
  status: { id: string; name: string; color: string | null; isCompleted: boolean } | null
}

export interface RequirementDetail extends Requirement {
  tasks: LinkedTask[]
  notesCount: number
}

export interface RequirementsSummary {
  projectId: string
  total: number
  done: number
  percentDone: number | null
  discarded: number
  byStatus: Record<RequirementStatus, number>
  byType: Record<RequirementType, { total: number; done: number }>
  withoutTasks: number
  fullyProgressed: number
}

export interface RequirementFilters {
  type?: RequirementType | ''
  status?: RequirementStatus | ''
  /** A module id, or "none" for requirements without a module. */
  moduleId?: string
  search?: string
  minProgress?: number
  maxProgress?: number
  hasTasks?: boolean
}

export interface CreateRequirementDto {
  type: RequirementType
  title: string
  code?: string
  description?: string
  acceptanceCriteria?: string
  priority?: RequirementPriority
  status?: RequirementStatus
  moduleId?: string
}

export interface UpdateRequirementDto {
  type?: RequirementType
  title?: string
  code?: string
  description?: string | null
  acceptanceCriteria?: string | null
  priority?: RequirementPriority
  status?: RequirementStatus
  moduleId?: string | null
}

export interface ImportResult {
  totalFound: number
  created: { id: string; code: string; type: RequirementType; title: string }[]
  skipped: { code: string; line: number; reason: 'already_exists' | 'duplicate_in_document' | 'missing_title' }[]
}

export interface Note {
  id: string
  requirementId: string | null
  taskId: string | null
  content: string
  createdAt: string
  updatedAt: string
  isEdited: boolean
  author: { id: string; firstName: string; lastName: string; email: string } | null
}

export type NoteParent = { requirementId: string } | { taskId: string }
