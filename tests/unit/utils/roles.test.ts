import { describe, it, expect } from 'vitest'
import {
  orgInviteRoles,
  projectInviteRoles,
  orgRoleLabel,
  projectRoleLabel,
  roleLabel,
} from '~/modules/_shared/roles'

describe('role options and labels', () => {
  it('offers the Project Manager role when inviting to an organization', () => {
    expect(orgInviteRoles.map(r => r.value)).toEqual(['member', 'manager', 'admin'])
    expect(orgRoleLabel('manager')).toBe('Project Manager')
  })

  it('offers the QA role when inviting to a project', () => {
    expect(projectInviteRoles.map(r => r.value)).toEqual(['member', 'qa', 'admin', 'viewer'])
    expect(projectRoleLabel('qa')).toBe('QA')
  })

  it('keeps the existing labels', () => {
    expect(projectRoleLabel('owner')).toBe('Propietario')
    expect(projectRoleLabel('admin')).toBe('Administrador')
    expect(projectRoleLabel('member')).toBe('Miembro')
    expect(projectRoleLabel('viewer')).toBe('Observador')
    expect(orgRoleLabel('member')).toBe('Miembro')
  })

  it('labels any role and falls back to the raw value', () => {
    expect(roleLabel('manager')).toBe('Project Manager')
    expect(roleLabel('qa')).toBe('QA')
    expect(roleLabel('unknown')).toBe('unknown')
  })

  it('never offers owner as an invitable role', () => {
    expect(orgInviteRoles.some(r => r.value === 'owner')).toBe(false)
    expect(projectInviteRoles.some(r => r.value === 'owner')).toBe(false)
  })
})
