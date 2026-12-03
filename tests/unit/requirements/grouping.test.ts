import { describe, expect, it } from 'vitest'
import { groupRequirements, progressRangeParams } from '~/modules/requirements/utils/grouping'
import { req } from './fixtures'

const modules = [{ id: 'm1', name: 'Auth' }, { id: 'm2', name: 'Pagos' }]
const list = [
  req({ id: 'a', type: 'non_functional', moduleId: 'm1' }),
  req({ id: 'b', type: 'functional', moduleId: 'm2' }),
  req({ id: 'c', type: 'functional', moduleId: null }),
  req({ id: 'd', type: 'functional', moduleId: 'm1' }),
]

describe('groupRequirements', () => {
  it('groups RF before RNF keeping the list order', () => {
    const groups = groupRequirements(list, modules, false)
    expect(groups.map(g => [g.type, g.moduleName, g.items.map(i => i.id)])).toEqual([
      ['functional', null, ['b', 'c', 'd']],
      ['non_functional', null, ['a']],
    ])
  })

  it('optionally groups by module, in module order, with "Sin módulo" last', () => {
    const groups = groupRequirements(list, modules, true)
    expect(groups.map(g => [g.type, g.moduleName, g.items.map(i => i.id)])).toEqual([
      ['functional', 'Auth', ['d']],
      ['functional', 'Pagos', ['b']],
      ['functional', 'Sin módulo', ['c']],
      ['non_functional', 'Auth', ['a']],
    ])
  })

  it('returns no groups for an empty list', () => {
    expect(groupRequirements([], modules, true)).toEqual([])
  })
})

describe('progressRangeParams', () => {
  it('maps each range to the backend query', () => {
    expect(progressRangeParams('all')).toEqual({})
    expect(progressRangeParams('none')).toEqual({ hasTasks: false })
    expect(progressRangeParams('0-49')).toEqual({ minProgress: 0, maxProgress: 49 })
    expect(progressRangeParams('50-99')).toEqual({ minProgress: 50, maxProgress: 99 })
    expect(progressRangeParams('100')).toEqual({ minProgress: 100, maxProgress: 100 })
  })
})
