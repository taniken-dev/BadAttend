import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import CalendarView from './CalendarView'

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // 未提出の帯の［登録する］から来たとき：?date=YYYY-MM-DD でその日を開き、register=1 なら入力欄まで開く
  const sp = await searchParams
  const date = typeof sp.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) ? sp.date : null
  const register = sp.register === '1'

  // 同じカレンダーの画面の帯から来たときも、日付が変われば作り直して開き直す
  return <CalendarView key={`${date ?? ''}:${register ? 1 : 0}`} initialDate={date} autoRegister={!!date && register} />
}
