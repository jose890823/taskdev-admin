export type TaskType = 'project' | 'daily'
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent'
export type TaskAiUsageStatus = 'recorded' | 'not_registered' | 'partial' | 'not_applicable'
export type TaskAiTokenCount = number | string | null

export interface TaskAiUsageSummary {
  status: TaskAiUsageStatus
  executionCount: number
  inputTokens: TaskAiTokenCount
  outputTokens: TaskAiTokenCount
  totalTokens: TaskAiTokenCount
  confirmedInputTokens: TaskAiTokenCount
  confirmedOutputTokens: TaskAiTokenCount
  confirmedTotalTokens: TaskAiTokenCount
  reasonCodes: string[]
  reasons: string[]
}

export interface TaskAiUsageExecution {
  id: string
  taskId: string
  provider?: string | null
  model?: string | null
  source?: string | null
  executionId?: string | null
  inputTokens: TaskAiTokenCount
  outputTokens: TaskAiTokenCount
  totalTokens: TaskAiTokenCount
  status: TaskAiUsageStatus
  reasonCode?: string | null
  reason?: string | null
  createdAt: string
  updatedAt: string
}

/** A person beside a task: who created it, or who assigned someone. */
export interface PersonRef {
  id: string
  firstName: string
  lastName: string
  email?: string
}

export interface TaskAssignee {
  id: string
  firstName: string
  lastName: string
  email: string
  /** Who assigned this person; null on assignments older than the record. */
  assignedBy?: PersonRef | null
}

export interface Task {
  id: string
  systemCode?: string
  type: TaskType
  title: string
  description?: string
  projectId?: string | null
  moduleId?: string | null
  parentId?: string | null
  statusId?: string | null
  assignedToId?: string | null
  assignedTo?: TaskAssignee | null
  assignees?: TaskAssignee[]
  createdById: string
  createdBy?: PersonRef | null
  organizationId?: string | null
  priority: TaskPriority
  scheduledDate?: string | null
  dueDate?: string | null
  completedAt?: string | null
  position: number
  subtaskCount?: number
  commentCount?: number
  hasUnreadComments?: boolean
  createdAt: string
  updatedAt: string
  aiUsage?: TaskAiUsageSummary
}

export interface CommentAuthor {
  id: string
  firstName: string
  lastName: string
  email: string
}

export interface Comment {
  id: string
  taskId: string
  userId: string
  content: string
  author?: CommentAuthor | null
  createdAt: string
  updatedAt: string
}

export interface CreateTaskDto {
  title: string
  description?: string
  type?: TaskType
  projectId?: string
  moduleId?: string
  statusId?: string
  assignedToId?: string
  assignedToIds?: string[]
  organizationId?: string
  priority?: TaskPriority
  scheduledDate?: string
  dueDate?: string
}

export interface UpdateTaskDto {
  title?: string
  description?: string
  statusId?: string
  assignedToId?: string | null
  assignedToIds?: string[]
  moduleId?: string | null
  priority?: TaskPriority
  scheduledDate?: string
  dueDate?: string
  position?: number
}

export interface CreateCommentDto {
  taskId: string
  content: string
}

export interface BulkPositionItem {
  id: string
  position: number
  statusId?: string
}

export interface KanbanColumn {
  status: import('~/modules/projects/types').TaskStatus
  tasks: Task[]
}
