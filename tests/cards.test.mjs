// イエロー・レッドカードの表示用の関数（src/lib/cards.ts）のテスト
//
//   npm test
//
// カードの付与としきい値の判定は DB 側にあり、BadAttend-db/check_cards.sql で確かめる。
// ここでは、DB から読んだカードを数える・並べる処理だけを確かめる。

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  monthStartOf,
  formatMonthLabel,
  summarizeCards,
  groupCardsByUser,
  yellowsBehindRed,
  isActiveRed,
  isRedCandidate,
  cardsVisibleToNonAdmin,
  redCandidates,
  redCardTitle,
} from '../src/lib/cards.ts'

const card = (over) => ({
  id: over.id ?? Math.random().toString(36).slice(2),
  user_id: 'u1',
  color: 'yellow',
  source: 'no_show',
  session_id: null,
  period_month: '2026-11-01',
  period_week: null,
  seq: null,
  reason: null,
  range_from: null,
  range_to: null,
  created_by: null,
  created_at: '2026-11-05T10:00:00Z',
  resolved_at: null,
  resolved_by: null,
  status: over.color === 'red' ? 'confirmed' : null,
  decided_at: null,
  ...over,
})

describe('monthStartOf / formatMonthLabel', () => {
  it('月初日にする', () => {
    assert.equal(monthStartOf('2026-11-30'), '2026-11-01')
    assert.equal(monthStartOf('2026-01-01'), '2026-01-01')
  })
  it('月の表示', () => {
    assert.equal(formatMonthLabel('2026-11-01'), '11月')
    assert.equal(formatMonthLabel('2027-01-01'), '1月')
  })
})

describe('summarizeCards', () => {
  const cards = [
    card({ color: 'yellow', period_month: '2026-11-01' }),
    card({ color: 'yellow', period_month: '2026-11-01', source: 'manual' }),
    card({ color: 'yellow', period_month: '2026-11-01', resolved_at: '2026-11-10T00:00:00Z' }),
    card({ color: 'yellow', period_month: '2026-10-01' }),
    card({ color: 'red', source: 'yellow_limit', period_month: '2026-10-01', seq: 1 }),
    card({ color: 'red', source: 'yellow_limit', period_month: '2026-09-01', seq: 1, resolved_at: '2026-10-01T00:00:00Z' }),
  ]

  it('イエローは今月の取り消されていない分だけ数える', () => {
    assert.equal(summarizeCards(cards, '2026-11-20').yellowThisMonth, 2)
  })
  it('月が変わるとイエローは0に戻る', () => {
    assert.equal(summarizeCards(cards, '2026-12-01').yellowThisMonth, 0)
  })
  it('レッドは月をまたいで残り、解除したものは数えない', () => {
    assert.equal(summarizeCards(cards, '2026-11-20').redActive, 1)
    assert.equal(summarizeCards(cards, '2027-03-01').redActive, 1)
  })
  it('カードがなければ0枚', () => {
    assert.deepEqual(summarizeCards([], '2026-11-20'), { yellowThisMonth: 0, redActive: 0, redCandidate: 0 })
  })
  it('レッドは確定したものだけ数え、候補は別に数える。見送りは数えない', () => {
    const reds = [
      card({ color: 'red', source: 'yellow_limit', seq: 1, status: 'confirmed' }),
      card({ color: 'red', source: 'yellow_limit', seq: 2, status: 'candidate' }),
      card({ color: 'red', source: 'streak', seq: 1, status: 'candidate' }),
      card({ color: 'red', source: 'streak', seq: 2, status: 'dismissed' }),
    ]
    assert.deepEqual(summarizeCards(reds, '2026-11-20'), { yellowThisMonth: 0, redActive: 1, redCandidate: 2 })
  })
})

describe('レッドの状態', () => {
  const confirmed = card({ id: 'c', color: 'red', source: 'manual_red', seq: 1, status: 'confirmed' })
  const resolved  = card({ id: 'r', color: 'red', source: 'yellow_limit', seq: 1, status: 'confirmed', resolved_at: '2026-11-10T00:00:00Z' })
  const cand1     = card({ id: 'k1', color: 'red', source: 'streak', seq: 1, status: 'candidate', created_at: '2026-11-08T00:00:00Z' })
  const cand2     = card({ id: 'k2', color: 'red', source: 'yellow_limit', seq: 2, status: 'candidate', created_at: '2026-11-02T00:00:00Z' })
  const dismissed = card({ id: 'd', color: 'red', source: 'yellow_limit', seq: 3, status: 'dismissed' })
  const yellow    = card({ id: 'y' })

  it('確定して消されていないレッドだけが「今のレッド」', () => {
    assert.equal(isActiveRed(confirmed), true)
    assert.equal(isActiveRed(resolved), false)
    assert.equal(isActiveRed(cand1), false)
    assert.equal(isActiveRed(dismissed), false)
    assert.equal(isActiveRed(yellow), false)
  })
  it('候補を見分ける', () => {
    assert.equal(isRedCandidate(cand1), true)
    assert.equal(isRedCandidate(confirmed), false)
    assert.equal(isRedCandidate(yellow), false)
  })
  it('admin 以外の見え方では、候補と見送りを除く', () => {
    assert.deepEqual(
      cardsVisibleToNonAdmin([confirmed, resolved, cand1, dismissed, yellow]).map(c => c.id),
      ['c', 'r', 'y'],
    )
  })
  it('確認待ちは古い順', () => {
    assert.deepEqual(redCandidates([confirmed, cand1, yellow, cand2, dismissed]).map(c => c.id), ['k2', 'k1'])
  })
})

describe('redCardTitle', () => {
  it('きっかけごとの見出し', () => {
    assert.equal(redCardTitle({ source: 'yellow_limit', period_month: '2026-12-01', range_from: null, range_to: null }), '12月のイエローの累積')
    assert.equal(redCardTitle({ source: 'streak', period_month: '2026-12-01', range_from: '2026-12-02', range_to: '2026-12-16' }), '連続欠席（12/2〜12/16）')
    assert.equal(redCardTitle({ source: 'manual_red', period_month: '2026-12-01', range_from: null, range_to: null }), '管理者の判断')
  })
})

describe('groupCardsByUser', () => {
  it('部員ごとにまとめる', () => {
    const g = groupCardsByUser([card({ user_id: 'a' }), card({ user_id: 'b' }), card({ user_id: 'a' })])
    assert.equal(g.get('a').length, 2)
    assert.equal(g.get('b').length, 1)
    assert.equal(g.get('c'), undefined)
  })
})

describe('yellowsBehindRed', () => {
  const red = card({ color: 'red', source: 'yellow_limit', period_month: '2026-11-01', seq: 1 })
  const y1 = card({ id: 'y1', session_id: 's2', period_month: '2026-11-01' })
  const y2 = card({ id: 'y2', session_id: 's1', period_month: '2026-11-01' })
  const y3 = card({ id: 'y3', source: 'manual', period_month: '2026-11-01', created_at: '2026-11-03T00:00:00Z' })
  const other = card({ id: 'y4', period_month: '2026-10-01' })
  const voided = card({ id: 'y5', source: 'manual', period_month: '2026-11-01', resolved_at: '2026-11-04T00:00:00Z' })
  const dates = { s1: '2026-11-02', s2: '2026-11-06' }
  const dateOf = c => (c.session_id ? dates[c.session_id] : null)

  it('同じ月の取り消されていないイエローを、練習日（なければ付けた日）の古い順に並べる', () => {
    assert.deepEqual(
      yellowsBehindRed(red, [y1, y2, y3, other, voided, red], dateOf).map(c => c.id),
      ['y2', 'y3', 'y1'],
    )
  })
  it('連続欠席のレッドには内訳のイエローがない', () => {
    assert.deepEqual(yellowsBehindRed({ source: 'streak', period_month: '2026-11-01' }, [y1, y2], dateOf), [])
  })
})
