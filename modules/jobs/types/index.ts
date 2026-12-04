/**
 * Tipos para el modulo de Background Jobs
 */

export type JobExecutionStatus = 'pending' | 'running' | 'completed' | 'failed' | 'cancelled'

export interface JobExecution {
  id: string
  jobName: string
  status: JobExecutionStatus
  startedAt?: string
  completedAt?: string
  duration?: number
  result?: any
  error?: string
  data?: any
  createdAt: string
  updatedAt: string
}

export interface JobStatus {
  name: string
  isRunning: boolean
  lastExecution?: {
    id: string
    status: JobExecutionStatus
    startedAt: string
    completedAt?: string
    duration?: number
  }
  nextScheduledRun?: string
  totalExecutions: number
  failedExecutions: number
}

export interface TriggerJobDto {
  jobName: string
  data?: Record<string, any>
}

export interface JobFilters {
  jobName?: string
  status?: JobExecutionStatus
  page?: number
  limit?: number
}

/** `GET` list response: the list in `data`, the pagination beside it. */
export interface JobExecutionListResponse {
  success: boolean
  data: JobExecution[]
  pagination: { total: number; page: number; limit: number; totalPages: number }
  message?: string
}

export interface JobStatusResponse {
  success: boolean
  data: JobStatus[]
  message?: string
}
