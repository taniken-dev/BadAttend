// 授業名の候補（#28）に使う、本人の過去の授業の記述を読む。並べ方は class-suggestions.ts（純粋関数・テストあり）。
//
// 記述（reason_detail）は列としては読めないので、get_reason_details で読む。
// manager / admin / coach には他人の記述も返るが、本人の記録の id の分だけを使う。
import type { SupabaseClient } from '@supabase/supabase-js'
import type { ClassHistoryItem } from '@/lib/class-suggestions'

// 新しい順にこの件数まで見る（候補は回数と曜日で並べるので、半年分ほどあれば足りる）
const HISTORY_LIMIT = 60

type Row = {
  id:                string
  session_id:        string
  practice_sessions: { session_date: string } | { session_date: string }[] | null
}

export async function loadClassHistory(supabase: SupabaseClient, userId: string): Promise<ClassHistoryItem[]> {
  const { data: rows, error } = await supabase
    .from('attendance_records')
    .select('id, session_id, practice_sessions(session_date)')
    .eq('user_id', userId)
    .eq('reason', 'class')
    .order('created_at', { ascending: false })
    .limit(HISTORY_LIMIT)
  if (error || !rows || rows.length === 0) return []

  const mine = rows as Row[]
  const { data: details } = await supabase.rpc('get_reason_details', {
    p_session_ids: [...new Set(mine.map(r => r.session_id))],
  })
  const detailById = new Map(
    ((details ?? []) as { id: string; reason_detail: string | null }[]).map(d => [d.id, d.reason_detail]),
  )

  const items: ClassHistoryItem[] = []
  for (const r of mine) {
    const detail = detailById.get(r.id)
    const ps = Array.isArray(r.practice_sessions) ? r.practice_sessions[0] : r.practice_sessions
    if (detail && ps?.session_date) items.push({ detail, sessionDate: ps.session_date })
  }
  return items
}
