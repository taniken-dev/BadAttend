// 通知のオン・オフ（#59）。管理者が /admin/settings で切り替え、DB の notification_settings（1行）に置く。
// - 設定が読めない（表がまだ無い・読み込みに失敗した）ときは、すべてオンとして扱う（今までどおりの動き）
// - このファイルは実行時の import を持たない（node で直接読み込んで検証するため）

export type NotificationSettings = {
  line_absent_emergency:   boolean  // LINE グループ通知：当日欠席
  line_tardy:              boolean  // LINE グループ通知：当日遅刻
  line_absent_advance:     boolean  // LINE グループ通知：事前欠席
  line_document_deadlines: boolean  // LINE の書類の締切通知（毎朝9時、管理者・幹部へ）
  reminder_banner:         boolean  // 未提出の帯（ホーム・カレンダー）
  reminder_toast:          boolean  // 出欠を出した直後の小さな通知
}

export type NotificationSettingKey = keyof NotificationSettings

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  line_absent_emergency:   true,
  line_tardy:              true,
  line_absent_advance:     true,
  line_document_deadlines: true,
  reminder_banner:         true,
  reminder_toast:          true,
}

export const NOTIFICATION_SETTINGS_COLUMNS =
  'line_absent_emergency, line_tardy, line_absent_advance, line_document_deadlines, reminder_banner, reminder_toast'

/** DB の行（または null）を設定にする。無い列・null はオンとして扱う */
export function normalizeNotificationSettings(row: Partial<Record<NotificationSettingKey, boolean | null>> | null | undefined): NotificationSettings {
  const out = { ...DEFAULT_NOTIFICATION_SETTINGS }
  if (!row) return out
  for (const key of Object.keys(out) as NotificationSettingKey[]) {
    const v = row[key]
    if (typeof v === 'boolean') out[key] = v
  }
  return out
}

export type GroupNoticeKind = 'absent_emergency' | 'tardy' | 'absent_advance'

/** グループ通知の種類（group-notify の文面の分け方と同じ） */
export function groupNoticeKind(status: string, isAdvance: boolean): GroupNoticeKind {
  if (status === 'tardy') return 'tardy'
  if (isAdvance) return 'absent_advance'
  return 'absent_emergency'
}

/** その種類のグループ通知を送ってよいか */
export function groupNoticeEnabled(settings: NotificationSettings, kind: GroupNoticeKind): boolean {
  switch (kind) {
    case 'absent_emergency': return settings.line_absent_emergency
    case 'tardy':            return settings.line_tardy
    case 'absent_advance':   return settings.line_absent_advance
  }
}

/** 設定画面に並べる順番と説明 */
export const NOTIFICATION_TOGGLES: {
  key: NotificationSettingKey
  group: 'LINE' | 'アプリ'
  label: string
  description: string
}[] = [
  { key: 'line_absent_emergency',   group: 'LINE',  label: 'グループ通知：当日欠席', description: '部員が当日に欠席へ変えたとき、LINE グループに送る' },
  { key: 'line_tardy',              group: 'LINE',  label: 'グループ通知：当日遅刻', description: '部員が当日に遅刻へ変えたとき、LINE グループに送る' },
  { key: 'line_absent_advance',     group: 'LINE',  label: 'グループ通知：事前欠席', description: '提出期間の後、練習日より前に欠席へ変えたとき、LINE グループに送る' },
  { key: 'line_document_deadlines', group: 'LINE',  label: '書類の締切通知',         description: '体育会の書類の締切が近いとき、毎朝9時に管理者と幹部へ送る（取り込みに失敗したときの通知は止まらない）' },
  { key: 'reminder_banner',         group: 'アプリ', label: '未提出の帯',             description: '提出期間中に出していない練習があるとき、ホームとカレンダーの上に帯を出す' },
  { key: 'reminder_toast',          group: 'アプリ', label: '登録した直後の通知',     description: 'カレンダーで出欠を出した直後に、残りの日を数秒出す' },
]
