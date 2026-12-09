// 通知のオン・オフ（#59）を DB から読む。サーバーの Supabase（API・cron・ページ）とブラウザの Supabase の両方で使う。
// 読めなければ（表がまだ無いなど）すべてオンとして扱う。
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  NOTIFICATION_SETTINGS_COLUMNS,
  normalizeNotificationSettings,
  type NotificationSettings,
} from '@/lib/notification-settings'

export async function loadNotificationSettings(supabase: SupabaseClient): Promise<NotificationSettings> {
  try {
    const { data, error } = await supabase
      .from('notification_settings')
      .select(NOTIFICATION_SETTINGS_COLUMNS)
      .maybeSingle()
    if (error) return normalizeNotificationSettings(null)
    return normalizeNotificationSettings(data as Partial<NotificationSettings> | null)
  } catch {
    return normalizeNotificationSettings(null)
  }
}
