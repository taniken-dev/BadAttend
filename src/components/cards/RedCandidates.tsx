'use client'

import { AlertTriangle } from 'lucide-react'
import {
  CARD_SOURCE_LABELS,
  redCardTitle,
  yellowsBehindRed,
  type Card,
} from '@/lib/cards'
import { formatJst } from '@/lib/utils'
import { RED_STYLE, cardDateLabel } from './MemberCards'

/**
 * メンバー管理の一番上に出す、admin の確認待ちのレッド（#52）。
 * 自動のレッド（イエローの累積・連続欠席）は候補として付き、admin が確定するまで本人・manager・顧問には見えない。
 */
export default function RedCandidates({
  candidates,
  cardsByUser,
  nameOf,
  sessionDates,
  onDecide,
  isBusy,
}: {
  candidates:   Card[]                                   // 確認待ちのレッド（古い順）
  cardsByUser:  Map<string, Card[]>                      // 内訳のイエローを出すため
  nameOf:       (userId: string) => string
  sessionDates: Record<string, string>                   // session_id → 練習日
  onDecide:     (card: Card, confirm: boolean) => void
  isBusy:       (cardId: string) => boolean
}) {
  if (candidates.length === 0) return null

  return (
    <div className="card animate-slide-up" style={{ border: '1.5px solid #e5a49e', animationDelay: '0.04s' }}>
      <div className="flex items-center gap-2 mb-1">
        <div className="w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold text-white" style={{ background: '#d44c47' }}>
          {candidates.length}
        </div>
        <h2 className="text-base font-bold" style={{ color: '#a8423d', letterSpacing: '-0.02em' }}>
          確認待ちのレッド
        </h2>
      </div>
      <p className="text-xs mb-4" style={{ color: 'var(--gray-500)' }}>
        条件に届いたレッドの候補です。確定すると本人・マネージャー・顧問にも見えます。見送ると管理者にだけ履歴が残ります。
      </p>
      <div className="flex flex-col gap-3">
        {candidates.map(c => {
          const dateOf = (y: Card) => (y.session_id ? sessionDates[y.session_id] ?? null : null)
          const behind = yellowsBehindRed(c, cardsByUser.get(c.user_id) ?? [], dateOf)
          const busy = isBusy(c.id)
          return (
            <div key={c.id} className="rounded-xl p-3.5 flex flex-col gap-2"
              style={{ ...RED_STYLE, opacity: busy ? 0.6 : 1 }}>
              <div className="flex items-center gap-2">
                <AlertTriangle size={14} className="shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold truncate">{nameOf(c.user_id)}</p>
                  <p className="text-xs">{redCardTitle(c)}・{formatJst(c.created_at, { month: 'numeric', day: 'numeric' })}に記録</p>
                </div>
              </div>
              {behind.length > 0 && (
                <ul className="text-xs flex flex-col gap-0.5">
                  {behind.map(y => (
                    <li key={y.id}>・{cardDateLabel(y, sessionDates)}：{CARD_SOURCE_LABELS[y.source]}{y.reason ? `（${y.reason}）` : ''}</li>
                  ))}
                </ul>
              )}
              <div className="flex gap-2 justify-end">
                <button type="button" onClick={() => onDecide(c, false)} disabled={busy}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer hover:opacity-80 disabled:opacity-50"
                  style={{ background: 'white', color: 'var(--gray-600)', border: '1px solid var(--gray-200)' }}>
                  見送り
                </button>
                <button type="button" onClick={() => onDecide(c, true)} disabled={busy}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer hover:opacity-80 disabled:opacity-50"
                  style={{ background: '#d44c47', color: 'white' }}>
                  確定
                </button>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
