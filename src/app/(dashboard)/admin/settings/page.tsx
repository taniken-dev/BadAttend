// 管理者の設定画面（#59）。管理者以外は入れない（メニューにも出さない）。
//   1. 通知の設定（オン・オフ）
//   2. LINE の今月の使用数と上限（#11）
//   3. カードの設定（メンバー管理の画面から移した。値は DB の card_policy をそのまま表示する）
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getSessionUser, getMyProfile } from '@/lib/supabase/session'
import { loadNotificationSettings } from '@/lib/notification-settings-load'
import { fetchLineQuota, type LineQuota } from '@/lib/line-quota'
import { formatDateLabel } from '@/lib/registration'
import type { CardPolicy } from '@/lib/cards'
import NotificationToggles from './NotificationToggles'

export default async function AdminSettingsPage() {
  const user = await getSessionUser()
  if (!user) redirect('/login')
  const me = await getMyProfile()
  if (!me || me.role !== 'admin') redirect('/dashboard')

  const supabase = await createClient()
  const [settings, { data: cardPolicy }, lineQuota] = await Promise.all([
    loadNotificationSettings(supabase),
    supabase.from('card_policy').select('start_date, yellow_per_red, streak_per_red').maybeSingle<CardPolicy>(),
    fetchLineQuota(),
  ])

  return (
    <div className="flex flex-col gap-5">
      <div className="animate-slide-up">
        <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--gray-900)', letterSpacing: '-0.04em' }}>
          設定
        </h1>
        <p className="text-sm mt-1" style={{ color: 'var(--gray-500)' }}>
          管理者だけが見られます
        </p>
      </div>

      <section className="card animate-slide-up flex flex-col gap-3">
        <h2 className="text-base font-bold" style={{ color: 'var(--gray-900)' }}>通知の設定</h2>
        <NotificationToggles settings={settings} />
      </section>

      <section className="card animate-slide-up flex flex-col gap-2">
        <h2 className="text-base font-bold" style={{ color: 'var(--gray-900)' }}>LINE の今月の使用数</h2>
        <LineUsage quota={lineQuota} />
      </section>

      <section className="card animate-slide-up flex flex-col gap-2">
        <h2 className="text-base font-bold" style={{ color: 'var(--gray-900)' }}>カードの設定</h2>
        {cardPolicy ? (
          <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm" style={{ color: 'var(--gray-700)' }}>
            <span style={{ color: 'var(--gray-500)' }}>適用開始</span>
            <span>{cardPolicy.start_date ? `${formatDateLabel(cardPolicy.start_date)}の練習から` : '未設定（カードは付きません）'}</span>
            <span style={{ color: 'var(--gray-500)' }}>レッド（イエロー）</span>
            <span>{cardPolicy.yellow_per_red ? `同じ月にイエロー ${cardPolicy.yellow_per_red} 枚ごと` : '未設定'}</span>
            <span style={{ color: 'var(--gray-500)' }}>レッド（連続欠席）</span>
            <span>{cardPolicy.streak_per_red ? `通常練習を ${cardPolicy.streak_per_red} 回連続で休んだら` : '未設定'}</span>
          </div>
        ) : (
          <p className="text-sm" style={{ color: 'var(--gray-500)' }}>カードの設定を読めませんでした</p>
        )}
        <p className="text-xs" style={{ color: 'var(--gray-500)' }}>
          この値は管理者にだけ表示されます。部員には伝えないでください。変更はシステム担当がデータベース（card_policy）で行います。
        </p>
      </section>
    </div>
  )
}

function LineUsage({ quota }: { quota: LineQuota | null }) {
  if (!quota) {
    return <p className="text-sm" style={{ color: 'var(--gray-500)' }}>取得できませんでした（LINE のトークンが無いか、LINE 側で失敗しました）</p>
  }
  const remaining = quota.limit === null ? null : Math.max(quota.limit - quota.used, 0)
  // 残りが上限の2割以下なら警告の色にする
  const low = quota.limit !== null && remaining !== null && remaining <= quota.limit * 0.2
  const ratio = quota.limit ? Math.min(quota.used / quota.limit, 1) : 0
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-2xl font-bold" style={{ color: low ? '#a8423d' : 'var(--gray-900)' }}>
          {quota.used.toLocaleString('ja-JP')}
          <span className="text-sm font-medium ml-1" style={{ color: 'var(--gray-500)' }}>
            {quota.limit === null ? '通（上限なし）' : `/ ${quota.limit.toLocaleString('ja-JP')} 通`}
          </span>
        </span>
        {remaining !== null && (
          <span className="text-sm font-semibold" style={{ color: low ? '#a8423d' : 'var(--gray-600)' }}>
            残り {remaining.toLocaleString('ja-JP')} 通
          </span>
        )}
      </div>
      {quota.limit !== null && (
        <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--gray-100)' }}>
          <div className="h-full rounded-full" style={{ width: `${ratio * 100}%`, background: low ? '#c4554d' : '#448361' }} />
        </div>
      )}
      <p className="text-xs" style={{ color: 'var(--gray-500)' }}>
        グループに1回送ると、グループの人数分を使います。足りなくなりそうなときは、上の LINE の通知を切ってください。
      </p>
    </div>
  )
}
