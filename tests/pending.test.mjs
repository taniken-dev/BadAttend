// 未提出の催促（src/lib/registration.ts の findPendingSubmissions / formatDateList）のテスト
//
//   npm test
//
// 実行環境のタイムゾーンに依存しないことを確かめるため、UTC・Asia/Tokyo・America/Los_Angeles で実行する。

import { describe, it, before } from 'node:test'
import assert from 'node:assert/strict'
import {
  findPendingSubmissions,
  formatDateList,
  deadlineDateOf,
} from '../src/lib/registration.ts'

const POLICY = { strict_start_date: '2026-09-30', biweekly_start: '2026-12-07' }
const LEGACY = { strict_start_date: null, biweekly_start: null }
const jst = s => new Date(`${s}+09:00`)

const plain = (id, date, over = {}) => ({
  id, session_date: date, is_cancelled: false, is_camp: false, is_bukai: false, is_voluntary: false, ...over,
})

// 12/9〜11・12/16〜18 は 12/5（土）0:00〜12/8（火）23:59 に提出する（biweekly_start = 12/7）
const SESSIONS = [
  plain('s09', '2026-12-09'),
  plain('s10', '2026-12-10'),
  plain('s11', '2026-12-11'),
  plain('s16', '2026-12-16'),
  plain('s17', '2026-12-17'),
  plain('s18', '2026-12-18'),
]

const TIMEZONES = ['UTC', 'Asia/Tokyo', 'America/Los_Angeles']

for (const tz of TIMEZONES) {
  describe(`TZ=${tz}`, () => {
    before(() => { process.env.TZ = tz })

    describe('findPendingSubmissions', () => {
      it('提出期間中で、出していない通常練習を古い順に返す', () => {
        const r = findPendingSubmissions(jst('2026-12-05T12:00:00'), SESSIONS, ['s09', 's10'], POLICY, null)
        assert.deepEqual(r.dates, ['2026-12-11', '2026-12-16', '2026-12-17', '2026-12-18'])
        assert.equal(r.closesAt.getTime(), jst('2026-12-09T00:00:00').getTime())
        assert.equal(r.daysLeft, 3)
        assert.equal(r.isDeadlineDay, false)
      })

      it('締切の当日（JST）は isDeadlineDay', () => {
        const r = findPendingSubmissions(jst('2026-12-08T22:00:00'), SESSIONS, [], POLICY, null)
        assert.equal(r.daysLeft, 0)
        assert.equal(r.isDeadlineDay, true)
        assert.equal(r.dates.length, 6)
      })

      it('締切の1分前まで出る・締切ちょうどで消える', () => {
        assert.notEqual(findPendingSubmissions(jst('2026-12-08T23:59:00'), SESSIONS, [], POLICY, null), null)
        assert.equal(findPendingSubmissions(jst('2026-12-09T00:00:00'), SESSIONS, [], POLICY, null), null)
      })

      it('受付開始の前は出ない', () => {
        assert.equal(findPendingSubmissions(jst('2026-12-04T23:59:00'), SESSIONS, [], POLICY, null), null)
      })

      it('全部出していれば出ない', () => {
        const all = SESSIONS.map(s => s.id)
        assert.equal(findPendingSubmissions(jst('2026-12-06T09:00:00'), SESSIONS, all, POLICY, null), null)
      })

      it('合宿・部会・自主練・休止は数えない', () => {
        const list = [
          plain('c', '2026-12-16', { is_camp: true }),
          plain('b', '2026-12-16', { is_bukai: true }),
          plain('v', '2026-12-17', { is_voluntary: true }),
          plain('x', '2026-12-18', { is_cancelled: true }),
        ]
        assert.equal(findPendingSubmissions(jst('2026-12-06T09:00:00'), list, [], POLICY, null), null)
      })

      it('入部日より前の練習は数えない', () => {
        const r = findPendingSubmissions(jst('2026-12-06T09:00:00'), SESSIONS, [], POLICY, '2026-12-16')
        assert.deepEqual(r.dates, ['2026-12-16', '2026-12-17', '2026-12-18'])
      })

      it('同じ日に通常練習が2つあっても日付は1つ', () => {
        const list = [plain('a', '2026-12-16'), plain('b', '2026-12-16')]
        const r = findPendingSubmissions(jst('2026-12-06T09:00:00'), list, [], POLICY, null)
        assert.deepEqual(r.dates, ['2026-12-16'])
      })

      it('旧ルール（当日も登録できる）では出ない', () => {
        assert.equal(findPendingSubmissions(jst('2026-12-06T09:00:00'), SESSIONS, [], LEGACY, null), null)
      })
    })

    describe('formatDateList', () => {
      it('同じ月は日付だけにする', () => {
        assert.equal(
          formatDateList(['2026-12-16', '2026-12-17', '2026-12-18', '2027-01-06']),
          '12/16（水）・17（木）・18（金）・1/6（水）',
        )
      })
      it('1日だけ', () => {
        assert.equal(formatDateList(['2026-12-09']), '12/9（水）')
      })
    })

    describe('deadlineDateOf', () => {
      it('締切（翌日 0:00）の1分前の日付', () => {
        assert.equal(deadlineDateOf(jst('2026-12-09T00:00:00')), '2026-12-08')
      })
    })
  })
}
