'use client'

// 並び替えのチップ（カレンダーの練習の画面・メンバー管理で共通）。押した順に ①②… が付き、もう一度押すと外れる
import { X } from 'lucide-react'

const BADGES = ['①', '②', '③', '④', '⑤']

export default function SortChips<K extends string>({
  options,
  selected,
  onToggle,
}: {
  options:  { key: K; label: string }[]
  selected: K[]
  onToggle: (key: K) => void
}) {
  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      <span className="text-xs font-semibold shrink-0" style={{ color: 'var(--gray-400)' }}>並び替え</span>
      {options.map(opt => {
        const idx = selected.indexOf(opt.key)
        const active = idx !== -1
        return (
          <button key={opt.key} type="button" onClick={() => onToggle(opt.key)}
            aria-pressed={active}
            className="flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer"
            style={{
              background: active ? 'var(--club-blue)' : 'var(--gray-100)',
              color:      active ? 'white'            : 'var(--gray-600)',
              border:     active ? '1.5px solid var(--club-blue)' : '1.5px solid var(--gray-200)',
            }}>
            {active && <span>{BADGES[idx]}</span>}
            {opt.label}
            {active && <X size={10} />}
          </button>
        )
      })}
    </div>
  )
}
