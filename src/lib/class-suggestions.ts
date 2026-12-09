// 理由が授業のときに出す、授業名の候補（#28）
//
// 候補は本人の過去の記述（理由が授業のもの）からだけ作る。他人の記述は使わない。
// - 前後の空白と、間の連続した空白をそろえ、同じ授業名は1つにまとめる（表記は最後に書いたもの）
// - 同じ曜日の練習で書いた授業名を先に出す。その中では使った回数が多い順、同じ回数なら新しい順
//
// - このファイルは実行時の import を持たない（node で直接読み込んで検証するため）

export type ClassHistoryItem = {
  detail:      string  // 記述（授業名）
  sessionDate: string  // 練習日（YYYY-MM-DD）
}

/** 候補の数 */
export const CLASS_SUGGESTION_LIMIT = 5

/** 空白をそろえる（全角の空白も半角1つにする） */
export function normalizeClassName(s: string): string {
  return s.replace(/[\s　]+/g, ' ').trim()
}

/** 'YYYY-MM-DD' の曜日（0 = 日曜）。タイムゾーンに左右されないよう UTC で計算する */
function weekdayOf(ymd: string): number {
  return new Date(`${ymd}T00:00:00Z`).getUTCDay()
}

type Tally = { name: string; count: number; sameDay: number; last: string }

/**
 * 授業名の候補を並べる。
 * @param history    本人の過去の記述（理由が授業のもの）
 * @param targetDate 今出そうとしている練習の日（YYYY-MM-DD）。同じ曜日の授業名を先に出す
 */
export function suggestClassNames(
  history: ClassHistoryItem[],
  targetDate: string,
  limit: number = CLASS_SUGGESTION_LIMIT,
): string[] {
  const targetDay = weekdayOf(targetDate)
  const byKey = new Map<string, Tally>()
  for (const h of history) {
    const name = normalizeClassName(h.detail ?? '')
    if (!name) continue
    const key = name.toLowerCase()
    const t = byKey.get(key) ?? { name, count: 0, sameDay: 0, last: '' }
    t.count++
    if (weekdayOf(h.sessionDate) === targetDay) t.sameDay++
    if (h.sessionDate >= t.last) { t.last = h.sessionDate; t.name = name }
    byKey.set(key, t)
  }
  return [...byKey.values()]
    .sort((a, b) =>
      Number(b.sameDay > 0) - Number(a.sameDay > 0)
      || (b.sameDay > 0 ? b.sameDay - a.sameDay : 0)
      || b.count - a.count
      || b.last.localeCompare(a.last))
    .slice(0, limit)
    .map(t => t.name)
}
