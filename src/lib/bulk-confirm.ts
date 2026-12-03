// 実績の一括確定（DB の confirm_session_results）の結果を、画面の出欠リストに反映する
//
// - DB の関数は、その練習の出欠記録をすべて返す（reason_detail は返さない）
// - 画面に出ている行は、返った値で status / result_status などを置き換える。記述は画面の値を残す
// - 返った行のうち、画面の未提出者の分は新しい行として足し、未提出者の一覧から外す
// - 画面に出ていない部員（退部者など）の行は無視する
// - このファイルは実行時の import を持たない（node で直接読み込んで検証するため）

export type ConfirmedRow = {
  id:            string
  user_id:       string
  status:        string
  result_status: string | null
  reason:        string | null
  arrival_time:  string | null
}

type BaseRow = ConfirmedRow & { reason_detail: string | null }

export function mergeConfirmedRows<
  P extends { id: string },
  A extends BaseRow & { profile: P },
>(
  attendance: A[],
  unsubmitted: P[],
  rows: ConfirmedRow[],
): { attendance: A[]; unsubmitted: P[]; created: (BaseRow & { profile: P })[] } {
  const rowById = new Map(rows.map(r => [r.id, r]))
  const shownIds = new Set(attendance.map(a => a.id))
  const unsubmittedById = new Map(unsubmitted.map(p => [p.id, p]))

  const updated = attendance.map(a => {
    const r = rowById.get(a.id)
    return r
      ? { ...a, status: r.status, result_status: r.result_status, reason: r.reason, arrival_time: r.arrival_time }
      : a
  })

  const created = rows
    .filter(r => !shownIds.has(r.id) && unsubmittedById.has(r.user_id))
    .map(r => ({ ...r, reason_detail: null, profile: unsubmittedById.get(r.user_id)! }))
  const createdUserIds = new Set(created.map(r => r.user_id))

  return {
    attendance:  updated,
    unsubmitted: unsubmitted.filter(p => !createdUserIds.has(p.id)),
    created,
  }
}
