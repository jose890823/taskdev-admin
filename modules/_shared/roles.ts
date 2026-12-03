import type { OrgRole } from '~/modules/organizations/types'
import type { ProjectRole } from '~/modules/projects/types'

export interface RoleOption<T extends string> {
  value: T
  label: string
  description: string
}

const ORG_ROLE_LABELS: Record<OrgRole, string> = {
  owner: 'Propietario',
  admin: 'Administrador',
  manager: 'Project Manager',
  member: 'Miembro',
}

const PROJECT_ROLE_LABELS: Record<ProjectRole, string> = {
  owner: 'Propietario',
  admin: 'Administrador',
  qa: 'QA',
  member: 'Miembro',
  viewer: 'Observador',
}

/** Roles that can be given when inviting to an organization (owner is never invitable). */
export const orgInviteRoles: RoleOption<Exclude<OrgRole, 'owner'>>[] = [
  { value: 'member', label: 'Miembro', description: 'Ve los proyectos donde es miembro' },
  { value: 'manager', label: 'Project Manager', description: 'Ve todos los proyectos de la organizacion; crea, asigna y revisa tareas' },
  { value: 'admin', label: 'Admin', description: 'Administra la organizacion y sus invitaciones' },
]

/** Roles that can be given when inviting to a project (owner is never invitable). */
export const projectInviteRoles: RoleOption<Exclude<ProjectRole, 'owner'>>[] = [
  { value: 'member', label: 'Miembro', description: 'Trabaja en sus tareas' },
  { value: 'qa', label: 'QA', description: 'Crea, asigna y revisa tareas de este proyecto' },
  { value: 'admin', label: 'Admin', description: 'Administra el proyecto' },
  { value: 'viewer', label: 'Observador', description: 'Solo lectura' },
]

export const orgRoleLabel = (role: string): string =>
  ORG_ROLE_LABELS[role as OrgRole] ?? role

export const projectRoleLabel = (role: string): string =>
  PROJECT_ROLE_LABELS[role as ProjectRole] ?? role

/** Label for an organization or project role (invitations carry either). */
export const roleLabel = (role: string): string =>
  ORG_ROLE_LABELS[role as OrgRole] ?? PROJECT_ROLE_LABELS[role as ProjectRole] ?? role
