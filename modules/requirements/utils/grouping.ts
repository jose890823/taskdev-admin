import type { Requirement, RequirementType } from '../types'

export interface ModuleRef {
  id: string
  name: string
}

export interface RequirementGroup {
  key: string
  type: RequirementType
  /** Module heading, or null when not grouping by module. */
  moduleName: string | null
  items: Requirement[]
}

const TYPES: RequirementType[] = ['functional', 'non_functional']
const NO_MODULE = 'Sin módulo'

/**
 * Groups requirements by type (RF first, then RNF) and, optionally, by module
 * (modules in the project's order, "Sin módulo" last). Empty groups are left out;
 * the order inside a group is the list order from the backend.
 */
export const groupRequirements = (
  requirements: Requirement[],
  modules: ModuleRef[],
  byModule: boolean,
): RequirementGroup[] => {
  const groups: RequirementGroup[] = []
  for (const type of TYPES) {
    const ofType = requirements.filter(r => r.type === type)
    if (!ofType.length) continue
    if (!byModule) {
      groups.push({ key: type, type, moduleName: null, items: ofType })
      continue
    }
    for (const mod of modules) {
      const items = ofType.filter(r => r.moduleId === mod.id)
      if (items.length) groups.push({ key: `${type}:${mod.id}`, type, moduleName: mod.name, items })
    }
    const known = new Set(modules.map(m => m.id))
    const orphans = ofType.filter(r => !r.moduleId || !known.has(r.moduleId))
    if (orphans.length) groups.push({ key: `${type}:none`, type, moduleName: NO_MODULE, items: orphans })
  }
  return groups
}

/** Progress range presets for the filter (RF-R08). */
export const progressRanges = [
  { value: 'all', label: 'Cualquier progreso' },
  { value: 'none', label: 'Sin tareas' },
  { value: '0-49', label: '0 - 49 %' },
  { value: '50-99', label: '50 - 99 %' },
  { value: '100', label: '100 %' },
] as const

export type ProgressRange = (typeof progressRanges)[number]['value']

export const progressRangeParams = (
  range: ProgressRange,
): { minProgress?: number; maxProgress?: number; hasTasks?: boolean } => {
  switch (range) {
    case 'none': return { hasTasks: false }
    case '0-49': return { minProgress: 0, maxProgress: 49 }
    case '50-99': return { minProgress: 50, maxProgress: 99 }
    case '100': return { minProgress: 100, maxProgress: 100 }
    default: return {}
  }
}

/**
 * Moves `id` one step (-1 up, +1 down) among `groupItems` (the requirements of its
 * group, in list order) by swapping it with its neighbour inside the full list.
 * Returns the new full list, or null at the edges of the group.
 */
export const moveWithinGroup = <T extends { id: string }>(
  full: T[],
  groupItems: T[],
  id: string,
  direction: -1 | 1,
): T[] | null => {
  const index = groupItems.findIndex(r => r.id === id)
  const neighbour = groupItems[index + direction]
  if (index < 0 || !neighbour) return null
  const next = [...full]
  const a = next.findIndex(r => r.id === id)
  const b = next.findIndex(r => r.id === neighbour.id)
  ;[next[a], next[b]] = [next[b], next[a]]
  return next
}
