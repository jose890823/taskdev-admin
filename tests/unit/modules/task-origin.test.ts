import { describe, expect, it } from 'vitest'
import { taskOrigin } from '~/modules/tasks/utils/origin'

const ana = { id: 'u-ana', firstName: 'Ana', lastName: 'Ruiz', email: 'ana@x.com' }
const luis = { id: 'u-luis', firstName: 'Luis', lastName: 'Paredes', email: 'luis@x.com' }
const me = { id: 'u-me', firstName: 'Jose', lastName: 'Carlos', email: 'me@x.com' }

describe('taskOrigin', () => {
  it('who created it and who assigned it to me, when they differ', () => {
    const task = { createdBy: ana, assignees: [{ ...me, assignedBy: luis }] }
    expect(taskOrigin(task, me.id)).toEqual({ createdBy: 'Ana Ruiz', assignedLabel: 'Te la asignó', assignedBy: 'Luis Paredes' })
  })

  it('an assignment with no recorded assigner shows the creator', () => {
    expect(taskOrigin({ createdBy: ana, assignees: [{ ...me, assignedBy: null }] }, me.id).assignedBy).toBe('Ana Ruiz')
  })

  it('what I created or assigned myself reads «Tú»', () => {
    expect(taskOrigin({ createdBy: me, assignees: [{ ...me, assignedBy: me }] }, me.id))
      .toEqual({ createdBy: 'Tú', assignedLabel: 'Te la asignó', assignedBy: 'Tú' })
  })

  it('a task not assigned to me shows who assigned its people', () => {
    const task = { createdBy: ana, assignees: [{ ...luis, assignedBy: ana }, { ...ana, assignedBy: null }] }
    expect(taskOrigin(task, me.id)).toEqual({ createdBy: 'Ana Ruiz', assignedLabel: 'Asignada por', assignedBy: 'Ana Ruiz' })
    expect(taskOrigin({}, me.id)).toEqual({ createdBy: null, assignedLabel: 'Asignada por', assignedBy: null })
  })
})
