// イエロー・レッドカード（アプリ側の表示用）
//
// カードの付与・数え直しは DB のトリガーが行う（BadAttend-db/migration_cards.sql）。
// アプリは cards テーブルを読んで表示するだけ。
// 自動のレッド（イエローの累積・連続欠席）は「候補」で、admin が確定するまで本人・manager・顧問には見えない
// （BadAttend-db/migration_red_candidates.sql。#52・#24）。しきい値（何枚でレッドか）は DB の
// card_policy にだけあり、このファイルやテストには書かない。
//
// - このファイルは実行時の import を持たない（node で直接読み込んで検証するため）

export type CardColor = 'yellow' | 'red'
export type CardSource = 'no_show' | 'unsubmitted' | 'manual' | 'yellow_limit' | 'streak' | 'manual_red'
/** レッドの状態（イエローは null）。候補・見送りは admin にしか返らない */
export type RedStatus = 'candidate' | 'confirmed' | 'dismissed'

export interface Card {
  id:           string
  user_id:      string
  color:        CardColor
  source:       CardSource
  session_id:   string | null
  period_month: string         // 対象月の月初日（YYYY-MM-01）
  period_week:  string | null  // 未提出のイエローの週の月曜（YYYY-MM-DD）。未提出は週に1枚（ほかのカードは null）
  seq:          number | null
  reason:       string | null
  range_from:   string | null
  range_to:     string | null
  created_by:   string | null
  created_at:   string
  resolved_at:  string | null
  resolved_by:  string | null
  status:       RedStatus | null  // レッドだけ（候補・確定・見送り）
  decided_at:   string | null     // admin が確定・見送りを決めた日時
}

// カードの設定（admin だけが読める。しきい値はコードに書かず、DB の値をそのまま表示する）
export interface CardPolicy {
  start_date:     string | null
  yellow_per_red: number | null
  streak_per_red: number | null
}

export const CARD_SELECT =
  'id, user_id, color, source, session_id, period_month, period_week, seq, reason, range_from, range_to, created_by, created_at, resolved_at, resolved_by, status, decided_at'

export const CARD_SOURCE_LABELS: Record<CardSource, string> = {
  no_show:      '無断キャンセル',
  unsubmitted:  '未提出のまま欠席',
  manual:       '幹部の判断',
  yellow_limit: 'イエローの累積',
  streak:       '連続欠席',
  manual_red:   '管理者の判断',
}

/** 'YYYY-MM-DD' → その月の月初日 'YYYY-MM-01' */
export function monthStartOf(ymd: string): string {
  return `${ymd.slice(0, 7)}-01`
}

/** 'YYYY-MM-01' → 「11月」 */
export function formatMonthLabel(month: string): string {
  return `${Number(month.slice(5, 7))}月`
}

export function isActive(card: Pick<Card, 'resolved_at'>): boolean {
  return card.resolved_at === null
}

/** 確定していて、まだ消されていないレッド（本人にも見えるレッドカード） */
export function isActiveRed(card: Pick<Card, 'color' | 'status' | 'resolved_at'>): boolean {
  return card.color === 'red' && card.status === 'confirmed' && isActive(card)
}

/** admin の確認待ちのレッド */
export function isRedCandidate(card: Pick<Card, 'color' | 'status'>): boolean {
  return card.color === 'red' && card.status === 'candidate'
}

export type CardSummary = {
  yellowThisMonth: number  // 今月の（取り消されていない）イエロー
  redActive:       number  // 確定していて解除されていないレッド（月をまたいで残る）
  redCandidate:    number  // 確認待ちのレッド（admin にだけ返る）
}

/** 1人分のカードから、今の枚数を数える（todayJst は JST の今日 YYYY-MM-DD） */
export function summarizeCards(cards: Pick<Card, 'color' | 'period_month' | 'resolved_at' | 'status'>[], todayJst: string): CardSummary {
  const month = monthStartOf(todayJst)
  let yellowThisMonth = 0
  let redActive = 0
  let redCandidate = 0
  for (const c of cards) {
    if (c.color === 'red') {
      if (isActiveRed(c)) redActive++
      else if (isRedCandidate(c)) redCandidate++
    } else if (isActive(c) && c.period_month === month) {
      yellowThisMonth++
    }
  }
  return { yellowThisMonth, redActive, redCandidate }
}

/** 候補と見送りを除く（admin 以外の見え方。admin が別の役職で見ているときに使う） */
export function cardsVisibleToNonAdmin<T extends Pick<Card, 'color' | 'status'>>(cards: T[]): T[] {
  return cards.filter(c => c.color === 'yellow' || c.status === 'confirmed')
}

/** 確認待ちのレッド。古い順 */
export function redCandidates<T extends Pick<Card, 'color' | 'status' | 'created_at'>>(cards: T[]): T[] {
  return cards.filter(isRedCandidate).sort((a, b) => a.created_at.localeCompare(b.created_at))
}

/** 部員ごとにまとめる */
export function groupCardsByUser<T extends Pick<Card, 'user_id'>>(cards: T[]): Map<string, T[]> {
  const map = new Map<string, T[]>()
  for (const c of cards) {
    const list = map.get(c.user_id)
    if (list) list.push(c)
    else map.set(c.user_id, [c])
  }
  return map
}

/** 'YYYY-MM-DD' → 「12/2」 */
function shortDate(ymd: string): string {
  return `${Number(ymd.slice(5, 7))}/${Number(ymd.slice(8, 10))}`
}

/** レッドの見出し（例：12月のイエローの累積・連続欠席（12/2〜12/9）・管理者の判断） */
export function redCardTitle(red: Pick<Card, 'source' | 'period_month' | 'range_from' | 'range_to'>): string {
  if (red.source === 'yellow_limit') return `${formatMonthLabel(red.period_month)}のイエローの累積`
  if (red.source === 'streak' && red.range_from && red.range_to) {
    return `連続欠席（${shortDate(red.range_from)}〜${shortDate(red.range_to)}）`
  }
  return CARD_SOURCE_LABELS[red.source]
}

/** レッドの内訳に出すイエロー（そのレッドの月のイエロー。取り消したものは除く）。古い順 */
export function yellowsBehindRed<T extends Pick<Card, 'color' | 'period_month' | 'resolved_at' | 'created_at'>>(
  red: Pick<Card, 'source' | 'period_month'>,
  userCards: T[],
  sessionDateOf: (card: T) => string | null,
): T[] {
  if (red.source !== 'yellow_limit') return []
  return userCards
    .filter(c => c.color === 'yellow' && isActive(c) && c.period_month === red.period_month)
    .sort((a, b) => (sessionDateOf(a) ?? a.created_at).localeCompare(sessionDateOf(b) ?? b.created_at))
}
