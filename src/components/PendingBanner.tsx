// 未提出の練習がある間に出す帯（#58）。ホーム（サーバー）とカレンダー（ブラウザ）の両方で使う。
// 閉じるボタンは無い。全部出すと呼び出し側が出さなくなる。
// 締切の当日（JST）だけ赤くして、無連絡欠席とイエローカードのことを書く。
import Link from 'next/link'
import { AlertCircle, CalendarClock } from 'lucide-react'
import { formatDateList, formatDeadlineLabel, type PendingReminder } from '@/lib/registration'

export default function PendingBanner({ reminder }: { reminder: PendingReminder }) {
  const { dates, closesAt, daysLeft, isDeadlineDay } = reminder
  const href = `/calendar?date=${dates[0]}&register=1`
  const palette = isDeadlineDay
    ? { bg: '#ffe2dd', border: '#e5a49e', text: '#8f2f2a', button: '#c4554d' }
    : { bg: '#fdecc8', border: '#f1cf8f', text: '#6b4a1c', button: '#cb912f' }

  return (
    <div role="status" className="flex flex-col gap-1.5 rounded-xl px-3 py-3"
      style={{ background: palette.bg, border: `1px solid ${palette.border}`, color: palette.text }}>
      <div className="flex items-center gap-2 text-sm font-bold">
        {isDeadlineDay
          ? <AlertCircle size={16} className="shrink-0" />
          : <CalendarClock size={16} className="shrink-0" />}
        {isDeadlineDay ? '今日の23:59が締切です' : '出欠の提出がまだの練習があります'}
      </div>
      <p className="text-sm font-semibold">
        {isDeadlineDay ? '未提出：' : ''}{formatDateList(dates)}
      </p>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs">
          {isDeadlineDay
            ? '未提出のままだと「無連絡欠席」になり、イエローカードが付きます'
            : `締切 ${formatDeadlineLabel(closesAt)}（あと${daysLeft}日）`}
        </p>
        <Link href={href} prefetch={false}
          className="shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold text-white"
          style={{ background: palette.button }}>
          登録する
        </Link>
      </div>
    </div>
  )
}
