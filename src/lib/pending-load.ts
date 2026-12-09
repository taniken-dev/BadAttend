// 未提出の催促（#58）に使うデータを読む。ホーム（サーバーの Supabase）とカレンダー（ブラウザの Supabase）の両方から使う。
// 判定そのものは registration.ts の findPendingSubmissions（純粋関数・テストあり）で行う。
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  addDays,
  findPendingSubmissions,
  toJstDateStr,
  type PendingReminder,
  type PendingSessionInput,
  type RegistrationPolicy,
} from '@/lib/registration'

// 提出期間は最長で2週間先の練習まで。余裕をみて4週間先まで読む
const LOOKAHEAD_DAYS = 28

export type PendingData = {
  policy:    RegistrationPolicy | null
  sessions:  PendingSessionInput[]
  submitted: string[]  // 本人が記録を持っている練習の id
}

export async function loadPendingData(supabase: SupabaseClient, userId: string, now: Date = new Date()): Promise<PendingData> {
  const today = toJstDateStr(now)
  const until = addDays(today, LOOKAHEAD_DAYS)
  const [{ data: policy }, { data: sessions }, { data: mine }] = await Promise.all([
    supabase.from('registration_policy').select('strict_start_date, biweekly_start').maybeSingle(),
    supabase
      .from('practice_sessions')
      .select('id, session_date, is_cancelled, is_camp, is_bukai, is_voluntary')
      .gte('session_date', today)
      .lte('session_date', until),
    supabase
      .from('attendance_records')
      .select('session_id, practice_sessions!inner(session_date)')
      .eq('user_id', userId)
      .gte('practice_sessions.session_date', today)
      .lte('practice_sessions.session_date', until),
  ])
  return {
    policy:    (policy as RegistrationPolicy | null) ?? null,
    sessions:  (sessions ?? []) as PendingSessionInput[],
    submitted: ((mine ?? []) as { session_id: string }[]).map(r => r.session_id),
  }
}

/** 読んだデータから催促を求める（設定を読めなければ出さない） */
export function pendingFrom(data: PendingData, joinedAt: string | null, now: Date = new Date()): PendingReminder | null {
  if (!data.policy) return null
  return findPendingSubmissions(now, data.sessions, data.submitted, data.policy, joinedAt)
}
