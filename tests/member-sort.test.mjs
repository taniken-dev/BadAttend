// メンバー管理の並び替え（src/lib/member-sort.ts）のテスト
//
//   npm test

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  DEFAULT_MEMBER_SORT,
  MEMBER_SORT_OPTIONS,
  sortMembersByKeys,
  toggleSortKey,
} from '../src/lib/member-sort.ts'

const m = (id, role, grade, name) => ({ id, role, grade, full_name: name, display_name: null })

// 役職 → 学年 → 名前 の順に並べると a, b, c, d, e, f
const members = [
  m('e', 'member',  1, 'いとう'),
  m('c', 'member',  3, 'うえだ'),
  m('f', 'coach',   null, 'あべ'),
  m('a', 'admin',   4, 'おの'),
  m('d', 'member',  3, 'えもと'),
  m('b', 'manager', 2, 'かとう'),
]

const standings = {
  d: { redActive: 1, yellowThisMonth: 0 },
  e: { redActive: 0, yellowThisMonth: 2 },
  c: { redActive: 0, yellowThisMonth: 1 },
  b: { redActive: 2, yellowThisMonth: 0 },
}
const standingOf = id => standings[id] ?? { redActive: 0, yellowThisMonth: 0 }
const ids = list => list.map(x => x.id)

describe('sortMembersByKeys', () => {
  it('開いたときはカード：レッドの人（多い順）→ イエローの人（多い順）→ それ以外（役職・学年・名前）', () => {
    assert.deepEqual(DEFAULT_MEMBER_SORT, ['card'])
    assert.deepEqual(ids(sortMembersByKeys(members, DEFAULT_MEMBER_SORT, standingOf)), ['b', 'd', 'e', 'c', 'a', 'f'])
  })
  it('キーを全部外すと、役職 → 学年 → 名前', () => {
    assert.deepEqual(ids(sortMembersByKeys(members, [], standingOf)), ['a', 'b', 'c', 'd', 'e', 'f'])
  })
  it('学年だけ：上の学年から。同じ学年は役職 → 名前、学年なしは最後', () => {
    assert.deepEqual(ids(sortMembersByKeys(members, ['grade'], standingOf)), ['a', 'c', 'd', 'b', 'e', 'f'])
  })
  it('名前だけ：五十音順', () => {
    assert.deepEqual(ids(sortMembersByKeys(members, ['name'], standingOf)), ['f', 'e', 'c', 'd', 'a', 'b'])
  })
  it('押した順に優先する（学年 → カード と カード → 学年 で変わる）', () => {
    assert.deepEqual(ids(sortMembersByKeys(members, ['grade', 'card'], standingOf)), ['a', 'd', 'c', 'b', 'e', 'f'])
    assert.deepEqual(ids(sortMembersByKeys(members, ['card', 'grade'], standingOf)), ['b', 'd', 'e', 'c', 'a', 'f'])
  })
  it('表示名があれば表示名で並べる', () => {
    const list = [m('x', 'member', 1, 'あ'), { ...m('y', 'member', 1, 'ん'), display_name: 'い' }]
    assert.deepEqual(ids(sortMembersByKeys(list, ['name'], standingOf)), ['x', 'y'])
    const list2 = [{ ...m('x', 'member', 1, 'あ'), display_name: 'う' }, m('y', 'member', 1, 'い')]
    assert.deepEqual(ids(sortMembersByKeys(list2, ['name'], standingOf)), ['y', 'x'])
  })
  it('元の配列は変えない', () => {
    const before = ids(members)
    sortMembersByKeys(members, ['card'], standingOf)
    assert.deepEqual(ids(members), before)
  })
})

describe('確認待ちのレッド', () => {
  it('確定したレッド → 確認待ちのレッド → イエロー の順', () => {
    const st = {
      c: { redActive: 0, redCandidate: 0, yellowThisMonth: 3 },
      d: { redActive: 0, redCandidate: 1, yellowThisMonth: 0 },
      e: { redActive: 1, redCandidate: 0, yellowThisMonth: 0 },
    }
    const of = id => st[id] ?? { redActive: 0, yellowThisMonth: 0 }
    assert.deepEqual(ids(sortMembersByKeys(members, ['card'], of)), ['e', 'd', 'c', 'a', 'b', 'f'])
  })
})

describe('toggleSortKey', () => {
  it('無ければ最後に足し、あれば外す', () => {
    assert.deepEqual(toggleSortKey(['card'], 'grade'), ['card', 'grade'])
    assert.deepEqual(toggleSortKey(['card', 'grade'], 'card'), ['grade'])
    assert.deepEqual(toggleSortKey([], 'name'), ['name'])
  })
})

describe('MEMBER_SORT_OPTIONS', () => {
  it('カード・役職・学年・名前の4つ', () => {
    assert.deepEqual(MEMBER_SORT_OPTIONS.map(o => o.key), ['card', 'role', 'grade', 'name'])
  })
})
