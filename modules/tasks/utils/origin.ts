import type { PersonRef, TaskAssignee } from '../types'

export interface TaskOrigin {
  createdBy: string | null
  /** "Te la asignó" when the viewer is assigned, else "Asignada por". */
  assignedLabel: string
  assignedBy: string | null
}

/**
 * Who created a task and who assigned it, which can be different people.
 * Assignments older than the record have no assigner: the creator stands in.
 */
export function taskOrigin(
  task: { createdBy?: PersonRef | null, assignees?: TaskAssignee[] },
  meId?: string | null,
): TaskOrigin {
  const name = (u?: PersonRef | null) => {
    if (!u) return null
    if (meId && u.id === meId) return 'Tú'
    return `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim() || u.email || null
  }
  const createdBy = name(task.createdBy)
  const assignees = task.assignees ?? []
  const from = (a: TaskAssignee) => (a.assignedBy ? name(a.assignedBy) : createdBy)
  const mine = assignees.find(a => a.id === meId)
  if (mine) return { createdBy, assignedLabel: 'Te la asignó', assignedBy: from(mine) }
  const assigners = [...new Set(assignees.map(from).filter(Boolean))]
  return { createdBy, assignedLabel: 'Asignada por', assignedBy: assigners.join(', ') || null }
}
