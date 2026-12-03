// 実績の一括確定の結果を画面に反映する処理（src/lib/bulk-confirm.ts）のテスト
//
//   npm test

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { mergeConfirmedRows } from '../src/lib/bulk-confirm.ts'

const profile = id => ({ id, full_name: id })

const shown = [
  { id: 'r1', user_id: 'u1', status: 'tardy', result_status: null, reason: null, reason_detail: null, arrival_time: '18:00', profile: profile('u1') },
  { id: 'r2', user_id: 'u2', status: 'absent_normal', result_status: 'absent_emergency', reason: 'sick', reason_detail: '発熱', arrival_time: null, profile: profile('u2') },
]
const unsubmitted = [profile('u3'), profile('u4')]

const rows = [
  { id: 'r1', user_id: 'u1', status: 'tardy', result_status: 'tardy', reason: null, arrival_time: '18:00' },
  { id: 'r2', user_id: 'u2', status: 'absent_normal', result_status: 'absent_emergency', reason: 'sick', arrival_time: null },
  { id: 'r3', user_id: 'u3', status: 'absent_unreported', result_status: 'absent_unreported', reason: null, arrival_time: null },
  // 確定の直前に本人が提出していた（無連絡欠席では上書きされず、本人の行が返る）
  { id: 'r4', user_id: 'u4', status: 'present', result_status: 'present', reason: null, arrival_time: null },
  // 画面に出ていない部員（退部者など）
  { id: 'r9', user_id: 'u9', status: 'present', result_status: 'present', reason: null, arrival_time: null },
]

describe('mergeConfirmedRows', () => {
  const merged = mergeConfirmedRows(shown, unsubmitted, rows)

  it('画面に出ている行は、返った実績で置き換える', () => {
    assert.equal(merged.attendance.find(a => a.id === 'r1').result_status, 'tardy')
  })

  it('記述は返らないので、画面の値を残す', () => {
    assert.equal(merged.attendance.find(a => a.id === 'r2').reason_detail, '発熱')
  })

  it('未提出者の行は新しく足し、未提出者の一覧から外す', () => {
    assert.deepEqual(merged.created.map(r => r.id), ['r3', 'r4'])
    assert.equal(merged.created[0].profile.id, 'u3')
    assert.equal(merged.created[1].status, 'present')
    assert.deepEqual(merged.unsubmitted, [])
  })

  it('画面に出ていない部員の行は無視する', () => {
    assert.ok(!merged.created.some(r => r.user_id === 'u9'))
    assert.equal(merged.attendance.length, 2)
  })

  it('返った行が空なら何も変えない', () => {
    const none = mergeConfirmedRows(shown, unsubmitted, [])
    assert.deepEqual(none.attendance, shown)
    assert.deepEqual(none.unsubmitted, unsubmitted)
    assert.deepEqual(none.created, [])
  })
})
