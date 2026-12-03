import { describe, expect, it } from 'vitest'
import { groupRequirements, moveWithinGroup, progressRangeParams } from '~/modules/requirements/utils/grouping'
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

describe('moveWithinGroup', () => {
  const ids = (l: { id: string }[]) => l.map(r => r.id)
  // full list order: b(RF,m2) c(RF) d(RF,m1) a(RNF)
  const full = [list[1], list[2], list[3], list[0]]

  it('swaps a requirement with its neighbour in the same group, keeping everything else', () => {
    const rf = full.filter(r => r.type === 'functional')
    expect(ids(moveWithinGroup(full, rf, 'd', -1)!)).toEqual(['b', 'd', 'c', 'a'])
    expect(ids(moveWithinGroup(full, rf, 'b', 1)!)).toEqual(['c', 'b', 'd', 'a'])
  })

  it('skips items of other groups between the two neighbours', () => {
    const withGap = [list[1], list[0], list[2]] // b(RF) a(RNF) c(RF)
    const rf = withGap.filter(r => r.type === 'functional')
    expect(ids(moveWithinGroup(withGap, rf, 'c', -1)!)).toEqual(['c', 'a', 'b'])
  })

  it('returns null at the edges of the group', () => {
    const rf = full.filter(r => r.type === 'functional')
    expect(moveWithinGroup(full, rf, 'b', -1)).toBeNull()
    expect(moveWithinGroup(full, rf, 'd', 1)).toBeNull()
  })
})
