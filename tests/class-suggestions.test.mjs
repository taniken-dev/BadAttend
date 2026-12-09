// 授業名の候補（src/lib/class-suggestions.ts）のテスト
//
//   npm test

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { normalizeClassName, suggestClassNames, CLASS_SUGGESTION_LIMIT } from '../src/lib/class-suggestions.ts'

// 2026-12-02 は水曜、2026-12-03 は木曜
const h = (detail, sessionDate) => ({ detail, sessionDate })

describe('normalizeClassName', () => {
  it('前後と間の空白（全角も）をそろえる', () => {
    assert.equal(normalizeClassName('  線形代数 '), '線形代数')
    assert.equal(normalizeClassName('英語　 II'), '英語 II')
    assert.equal(normalizeClassName('   '), '')
  })
})

describe('suggestClassNames', () => {
  it('過去が無ければ候補なし', () => {
    assert.deepEqual(suggestClassNames([], '2026-12-09'), [])
  })

  it('同じ曜日の練習で書いた授業名を先に出し、その中では回数の多い順', () => {
    const history = [
      h('微分積分', '2026-11-26'),  // 木
      h('微分積分', '2026-11-19'),  // 木
      h('微分積分', '2026-11-12'),  // 木
      h('線形代数', '2026-11-25'),  // 水
      h('英語', '2026-11-18'),      // 水
      h('英語', '2026-11-11'),      // 水
    ]
    // 水曜の練習 → 水曜の 英語（2回）・線形代数（1回）、そのあと木曜の 微分積分
    assert.deepEqual(suggestClassNames(history, '2026-12-02'), ['英語', '線形代数', '微分積分'])
    // 木曜の練習 → 微分積分 が先
    assert.deepEqual(suggestClassNames(history, '2026-12-03'), ['微分積分', '英語', '線形代数'])
  })

  it('同じ回数なら新しい順', () => {
    const history = [h('物理', '2026-11-04'), h('化学', '2026-11-25')]
    assert.deepEqual(suggestClassNames(history, '2026-12-02'), ['化学', '物理'])
  })

  it('空白や大文字小文字の違いはまとめ、表記は最後に書いたもの', () => {
    const history = [h('english', '2026-11-11'), h(' English ', '2026-11-25'), h('', '2026-11-18'), h('  ', '2026-11-18')]
    assert.deepEqual(suggestClassNames(history, '2026-12-02'), ['English'])
  })

  it('候補は最大5つ', () => {
    const history = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((n, i) => h(n, `2026-11-${String(10 + i).padStart(2, '0')}`))
    assert.equal(suggestClassNames(history, '2026-12-02').length, CLASS_SUGGESTION_LIMIT)
    assert.equal(CLASS_SUGGESTION_LIMIT, 5)
  })
})
