// 通知のオン・オフ（src/lib/notification-settings.ts）のテスト
//
//   npm test

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  NOTIFICATION_TOGGLES,
  normalizeNotificationSettings,
  groupNoticeKind,
  groupNoticeEnabled,
} from '../src/lib/notification-settings.ts'

describe('normalizeNotificationSettings', () => {
  it('行が無ければすべてオン', () => {
    assert.deepEqual(normalizeNotificationSettings(null), DEFAULT_NOTIFICATION_SETTINGS)
    assert.deepEqual(normalizeNotificationSettings(undefined), DEFAULT_NOTIFICATION_SETTINGS)
  })
  it('false の列だけオフにし、無い列・null はオンのまま', () => {
    const s = normalizeNotificationSettings({ line_tardy: false, reminder_banner: null })
    assert.equal(s.line_tardy, false)
    assert.equal(s.reminder_banner, true)
    assert.equal(s.line_absent_emergency, true)
  })
})

describe('groupNoticeKind', () => {
  it('遅刻・事前欠席・当日欠席を分ける（group-notify の文面と同じ）', () => {
    assert.equal(groupNoticeKind('tardy', false), 'tardy')
    assert.equal(groupNoticeKind('tardy', true), 'tardy')
    assert.equal(groupNoticeKind('absent_normal', true), 'absent_advance')
    assert.equal(groupNoticeKind('absent_emergency', false), 'absent_emergency')
  })
})

describe('groupNoticeEnabled', () => {
  it('種類ごとのスイッチを見る', () => {
    const s = { ...DEFAULT_NOTIFICATION_SETTINGS, line_absent_advance: false }
    assert.equal(groupNoticeEnabled(s, 'absent_advance'), false)
    assert.equal(groupNoticeEnabled(s, 'absent_emergency'), true)
    assert.equal(groupNoticeEnabled(s, 'tardy'), true)
  })
})

describe('NOTIFICATION_TOGGLES', () => {
  it('すべての設定が画面に1回ずつ並ぶ', () => {
    const keys = NOTIFICATION_TOGGLES.map(t => t.key).sort()
    assert.deepEqual(keys, Object.keys(DEFAULT_NOTIFICATION_SETTINGS).sort())
  })
})
