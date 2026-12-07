'use client'

// 通知のオン・オフ（#59）。押した値をすぐ画面に出し、保存と router.refresh() が終わるまでその行を処理中にする。
// 失敗したら transition の終了で useOptimistic が元の値に戻り、エラーを出す。
import { useOptimistic, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import {
  NOTIFICATION_TOGGLES,
  type NotificationSettingKey,
  type NotificationSettings,
} from '@/lib/notification-settings'

export default function NotificationToggles({ settings }: { settings: NotificationSettings }) {
  const supabase = createClient()
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [pendingKeys, setPendingKeys] = useState<Set<NotificationSettingKey>>(new Set())
  const [error, setError] = useState<string | null>(null)
  const [optimistic, applyOptimistic] = useOptimistic(
    settings,
    (state, patch: Partial<NotificationSettings>) => ({ ...state, ...patch }),
  )
  const isBusy = (key: NotificationSettingKey) => isPending && pendingKeys.has(key)

  function toggle(key: NotificationSettingKey, label: string) {
    const next = !optimistic[key]
    setError(null)
    setPendingKeys(prev => new Set(isPending ? prev : []).add(key))
    startTransition(async () => {
      applyOptimistic({ [key]: next })
      const { error } = await supabase
        .from('notification_settings')
        .update({ [key]: next })
        .eq('id', true)
      if (error) {
        setError(`「${label}」を切り替えられませんでした：${error.message}`)
        return
      }
      startTransition(() => router.refresh())
    })
  }

  const groups = ['LINE', 'アプリ'] as const
  return (
    <div className="flex flex-col gap-4">
      {groups.map(group => (
        <div key={group} className="flex flex-col gap-2">
          <h3 className="text-xs font-semibold" style={{ color: 'var(--gray-500)' }}>
            {group === 'LINE' ? 'LINE の通知（通数を使う）' : 'アプリの画面（通数は使わない）'}
          </h3>
          <ul className="flex flex-col gap-2">
            {NOTIFICATION_TOGGLES.filter(t => t.group === group).map(t => {
              const on = optimistic[t.key]
              const busy = isBusy(t.key)
              return (
                <li key={t.key} className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5"
                  style={{ background: 'var(--gray-50)', border: '1px solid var(--gray-200)', opacity: busy ? 0.6 : 1 }}>
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="text-sm font-semibold" style={{ color: 'var(--gray-900)' }}>{t.label}</span>
                    <span className="text-xs" style={{ color: 'var(--gray-500)' }}>{t.description}</span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={on}
                    aria-label={t.label}
                    disabled={busy}
                    onClick={() => toggle(t.key, t.label)}
                    className="relative shrink-0 inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer disabled:cursor-wait"
                    style={{ background: on ? '#448361' : 'var(--gray-300)' }}
                  >
                    <span className="inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform"
                      style={{ transform: on ? 'translateX(22px)' : 'translateX(2px)' }} />
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
      {error && (
        <p role="alert" className="text-xs" style={{ color: '#a8423d' }}>{error}</p>
      )}
    </div>
  )
}
