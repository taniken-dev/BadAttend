'use client'

import { useState } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { AlertTriangle, X, Plus } from 'lucide-react'
import {
  CARD_SOURCE_LABELS,
  isActive,
  isActiveRed,
  isRedCandidate,
  redCardTitle,
  summarizeCards,
  yellowsBehindRed,
  type Card,
} from '@/lib/cards'
import { formatJst } from '@/lib/utils'
import { formatDateLabel } from '@/lib/registration'

export const YELLOW_STYLE = { background: '#fdecc8', color: '#8a5d22', border: '1px solid #e3c47f' }
export const RED_STYLE    = { background: '#ffe2dd', color: '#a8423d', border: '1px solid #e5a49e' }
const CANDIDATE_STYLE = { background: 'white', color: '#a8423d', border: '1px dashed #e5a49e' }
const MUTED_STYLE     = { background: 'var(--gray-50)', color: 'var(--gray-500)', border: '1px solid var(--gray-200)' }

/** 今続いている連続欠席（manager・admin だけに渡す） */
export type AbsenceStreak = { absences: number; since: string }

/** 連続欠席の回数をバッジに出し始める回数（しきい値ではなく、1回だけの欠席を目立たせないための下限） */
const STREAK_BADGE_FROM = 2

/** メンバー管理画面の、1人分のカード表示（枚数のバッジ・内訳のポップアップ・手動イエロー・手動レッド） */
export default function MemberCards({
  userId,
  name,
  cards,
  sessionDates,
  today,
  canAddYellow,
  canResolveRed,
  streak,
  onDecideRed,
  isCardBusy,
}: {
  userId:        string
  name:          string
  cards:         Card[]                  // この部員のカード（解除・取り消し済みも含む。候補・見送りは admin のときだけ）
  sessionDates:  Record<string, string>  // session_id → 練習日
  today:         string                  // JST の今日（YYYY-MM-DD）
  canAddYellow:  boolean                 // manager / admin
  canResolveRed: boolean                 // admin（レッドの確定・見送り・解除・手動レッド）
  streak?:       AbsenceStreak | null    // 今の連続欠席（manager / admin）
  onDecideRed?:  (card: Card, confirm: boolean) => void
  isCardBusy?:   (cardId: string) => boolean
}) {
  const [open, setOpen] = useState(false)
  const { yellowThisMonth, redActive, redCandidate } = summarizeCards(cards, today)
  const showStreak = !!streak && streak.absences >= STREAK_BADGE_FROM

  if (yellowThisMonth === 0 && redActive === 0 && redCandidate === 0 && !showStreak && !canAddYellow && cards.length === 0) return null

  return (
    <>
      <div className="flex items-center gap-1.5 flex-wrap">
        {redActive > 0 && (
          <button type="button" onClick={() => setOpen(true)}
            className="flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full cursor-pointer hover:opacity-80"
            style={RED_STYLE}>
            <AlertTriangle size={11} />
            レッドカード {redActive}枚
          </button>
        )}
        {redCandidate > 0 && (
          <button type="button" onClick={() => setOpen(true)}
            className="text-xs font-bold px-2 py-0.5 rounded-full cursor-pointer hover:opacity-80"
            style={CANDIDATE_STYLE}>
            レッドの候補 {redCandidate}枚
          </button>
        )}
        {yellowThisMonth > 0 && (
          <button type="button" onClick={() => setOpen(true)}
            className="text-xs font-bold px-2 py-0.5 rounded-full cursor-pointer hover:opacity-80"
            style={YELLOW_STYLE}>
            イエロー {yellowThisMonth}枚（今月）
          </button>
        )}
        {showStreak && (
          <span className="text-xs px-2 py-0.5 rounded-full" style={MUTED_STYLE}
            title="実績が確定した通常練習で、続けて欠席している回数">
            連続欠席 {streak!.absences}回（{formatDateLabel(streak!.since)}から）
          </span>
        )}
        {(canAddYellow || (cards.length > 0 && redActive === 0 && redCandidate === 0 && yellowThisMonth === 0)) && (
          <button type="button" onClick={() => setOpen(true)}
            className="text-xs px-2 py-0.5 rounded-full cursor-pointer hover:opacity-80"
            style={{ background: 'var(--gray-100)', color: 'var(--gray-500)', border: '1px solid var(--gray-200)' }}>
            カード
          </button>
        )}
      </div>
      {/* 一覧の各行は contain を指定しているので、ポップアップは body 直下に出す */}
      {open && createPortal(
        <CardDetailModal
          userId={userId}
          name={name}
          cards={cards}
          sessionDates={sessionDates}
          today={today}
          canAddYellow={canAddYellow}
          canResolveRed={canResolveRed}
          onDecideRed={onDecideRed}
          isCardBusy={isCardBusy}
          onClose={() => setOpen(false)}
        />,
        document.body,
      )}
    </>
  )
}

/** カードの日付の見出し（例：12/14（月）からの週・12/2（水）の練習・12/9に付与） */
export function cardDateLabel(c: Card, sessionDates: Record<string, string>): string {
  // 未提出は週に1枚なので、週で見せる（例：12/14（月）からの週）
  if (c.source === 'unsubmitted' && c.period_week) return `${formatDateLabel(c.period_week)}からの週`
  const d = c.session_id ? sessionDates[c.session_id] : null
  return d ? `${formatDateLabel(d)}の練習` : formatJst(c.created_at, { month: 'numeric', day: 'numeric' }) + 'に付与'
}

/** レッドの並び：確認待ち → 今のレッド → 解除済み・見送り。同じ中では新しい順 */
function redRank(c: Card): number {
  if (isRedCandidate(c)) return 0
  if (isActiveRed(c)) return 1
  return 2
}

const shortDate = (iso: string) => formatJst(iso, { month: 'numeric', day: 'numeric' })

function CardDetailModal({
  userId, name, cards, sessionDates, today, canAddYellow, canResolveRed, onDecideRed, isCardBusy, onClose,
}: {
  userId: string; name: string; cards: Card[]; sessionDates: Record<string, string>; today: string
  canAddYellow: boolean; canResolveRed: boolean
  onDecideRed?: (card: Card, confirm: boolean) => void
  isCardBusy?: (cardId: string) => boolean
  onClose: () => void
}) {
  const supabase = createClient()
  const router = useRouter()
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [reason, setReason] = useState('')
  const [redReason, setRedReason] = useState('')

  const month = `${today.slice(0, 7)}-01`
  const reds = cards
    .filter(c => c.color === 'red')
    .sort((a, b) => redRank(a) - redRank(b) || b.created_at.localeCompare(a.created_at))
  const yellowsThisMonth = cards
    .filter(c => c.color === 'yellow' && c.period_month === month)
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
  const dateOf = (c: Card) => (c.session_id ? sessionDates[c.session_id] ?? null : null)
  const cardBusy = (id: string) => busy === id || (isCardBusy?.(id) ?? false)

  async function run(key: string, fn: () => PromiseLike<{ error: { message: string } | null }>) {
    setBusy(key)
    setError(null)
    const { error } = await fn()
    setBusy(null)
    if (error) { setError(error.message); return false }
    router.refresh()
    return true
  }

  async function resolve(card: Card) {
    const what = card.color === 'red' ? 'このレッドを消します' : 'このイエローを取り消します'
    if (!confirm(`${what}。よろしいですか？（履歴は残ります）`)) return
    await run(card.id, () => supabase.rpc('resolve_card', { p_card: card.id }))
  }

  async function addYellow() {
    if (!reason.trim()) return
    const ok = await run('add', () => supabase.rpc('add_manual_yellow', { p_user: userId, p_reason: reason.trim() }))
    if (ok) setReason('')
  }

  async function addRed() {
    if (!redReason.trim()) return
    if (!confirm(`${name} にレッドカードを付けます。付けた時点で確定し、本人にも見えます。よろしいですか？`)) return
    const ok = await run('add-red', () => supabase.rpc('add_manual_red', { p_user: userId, p_reason: redReason.trim() }))
    if (ok) setRedReason('')
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      style={{ background: 'rgba(0,0,0,0.45)' }} onClick={onClose}>
      <div className="card w-full sm:max-w-md max-h-[85vh] overflow-y-auto flex flex-col gap-4"
        style={{ borderRadius: '16px 16px 0 0' }} onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold" style={{ color: 'var(--gray-900)' }}>{name} のカード</h2>
          <button type="button" onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer"
            style={{ color: 'var(--gray-500)' }} aria-label="閉じる">
            <X size={16} />
          </button>
        </div>

        {error && <p className="alert-error text-xs">{error}</p>}

        {/* レッド */}
        <section className="flex flex-col gap-2">
          <h3 className="text-xs font-bold" style={{ color: '#a8423d' }}>レッドカード</h3>
          {reds.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--gray-400)' }}>ありません</p>
          ) : reds.map(r => {
            const behind = yellowsBehindRed(r, cards, dateOf)
            const candidate = isRedCandidate(r)
            const activeRed = isActiveRed(r)
            const rowBusy = cardBusy(r.id)
            return (
              <div key={r.id} className="rounded-xl p-3 flex flex-col gap-1.5"
                style={{ ...(candidate ? CANDIDATE_STYLE : activeRed ? RED_STYLE : MUTED_STYLE), opacity: rowBusy ? 0.6 : 1 }}>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold flex-1">{redCardTitle(r)}</span>
                  {candidate ? (
                    <span className="text-xs font-semibold">確認待ち</span>
                  ) : activeRed ? (
                    canResolveRed && (
                      <button type="button" onClick={() => resolve(r)} disabled={rowBusy}
                        className="text-xs font-semibold px-2 py-1 rounded-lg cursor-pointer hover:opacity-80"
                        style={{ background: 'white', color: '#a8423d', border: '1px solid #e5a49e' }}>
                        {busy === r.id ? '処理中...' : '消す'}
                      </button>
                    )
                  ) : r.status === 'dismissed' ? (
                    <span className="text-xs">見送り{r.decided_at ? `（${shortDate(r.decided_at)}）` : ''}</span>
                  ) : (
                    <span className="text-xs">解除済み{r.resolved_at ? `（${shortDate(r.resolved_at)}）` : ''}</span>
                  )}
                </div>
                <p className="text-xs">
                  {shortDate(r.created_at)}に記録
                  {r.status === 'confirmed' && r.decided_at && r.source !== 'manual_red' && `・${shortDate(r.decided_at)}に確定`}
                </p>
                {r.reason && <p className="text-xs">理由：{r.reason}</p>}
                {behind.length > 0 && (
                  <ul className="text-xs flex flex-col gap-0.5 mt-1">
                    {behind.map(y => (
                      <li key={y.id}>・{cardDateLabel(y, sessionDates)}：{CARD_SOURCE_LABELS[y.source]}{y.reason ? `（${y.reason}）` : ''}</li>
                    ))}
                  </ul>
                )}
                {candidate && canResolveRed && onDecideRed && (
                  <div className="flex gap-2 justify-end mt-1">
                    <button type="button" onClick={() => onDecideRed(r, false)} disabled={rowBusy}
                      className="px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer hover:opacity-80 disabled:opacity-50"
                      style={{ background: 'white', color: 'var(--gray-600)', border: '1px solid var(--gray-200)' }}>
                      見送り
                    </button>
                    <button type="button" onClick={() => onDecideRed(r, true)} disabled={rowBusy}
                      className="px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer hover:opacity-80 disabled:opacity-50"
                      style={{ background: '#d44c47', color: 'white' }}>
                      確定
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </section>

        {/* 今月のイエロー */}
        <section className="flex flex-col gap-2">
          <h3 className="text-xs font-bold" style={{ color: '#8a5d22' }}>今月のイエロー</h3>
          {yellowsThisMonth.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--gray-400)' }}>ありません</p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {yellowsThisMonth.map(y => (
                <li key={y.id} className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs"
                  style={isActive(y) ? YELLOW_STYLE : { background: 'var(--gray-50)', color: 'var(--gray-400)', border: '1px solid var(--gray-200)' }}>
                  <span className="flex-1">
                    {cardDateLabel(y, sessionDates)}：{CARD_SOURCE_LABELS[y.source]}{y.reason ? `（${y.reason}）` : ''}
                    {!isActive(y) && '・取り消し済み'}
                  </span>
                  {canAddYellow && y.source === 'manual' && isActive(y) && (
                    <button type="button" onClick={() => resolve(y)} disabled={busy === y.id}
                      className="font-semibold px-2 py-0.5 rounded cursor-pointer hover:opacity-80"
                      style={{ background: 'white', color: '#8a5d22', border: '1px solid #e3c47f' }}>
                      {busy === y.id ? '処理中...' : '取り消す'}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 手動イエロー（練習に結びつかない理由。練習ごとの分は実績確定画面から） */}
        {canAddYellow && (
          <section className="flex flex-col gap-2">
            <h3 className="text-xs font-bold" style={{ color: 'var(--gray-700)' }}>イエローを付ける</h3>
            <textarea value={reason} onChange={e => setReason(e.target.value)}
              className="input-field resize-none" rows={2} maxLength={200}
              placeholder="理由（必須）。練習ごとの欠席は、カレンダーの実績確定画面から付けてください" />
            <button type="button" onClick={addYellow} disabled={!reason.trim() || busy === 'add'}
              className="flex items-center justify-center gap-1.5 py-2 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-50"
              style={YELLOW_STYLE}>
              <Plus size={14} />
              {busy === 'add' ? '処理中...' : 'イエローを付ける'}
            </button>
          </section>
        )}

        {/* 手動レッド（admin。部費の滞納など、自動では付かない理由。付けた時点で確定） */}
        {canResolveRed && (
          <section className="flex flex-col gap-2">
            <h3 className="text-xs font-bold" style={{ color: 'var(--gray-700)' }}>レッドを付ける</h3>
            <textarea value={redReason} onChange={e => setRedReason(e.target.value)}
              className="input-field resize-none" rows={2} maxLength={200}
              placeholder="理由（必須）。付けた時点で確定し、本人にも見えます" />
            <button type="button" onClick={addRed} disabled={!redReason.trim() || busy === 'add-red'}
              className="flex items-center justify-center gap-1.5 py-2 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-50"
              style={RED_STYLE}>
              <Plus size={14} />
              {busy === 'add-red' ? '処理中...' : 'レッドを付ける'}
            </button>
          </section>
        )}
      </div>
    </div>
  )
}
