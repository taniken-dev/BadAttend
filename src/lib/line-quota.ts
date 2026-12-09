// LINE Messaging API の今月の送信数と上限（#59・#11）。サーバーだけで使う（アクセストークンを使うため）。
//   上限:   GET https://api.line.me/v2/bot/message/quota              → { type: 'none' | 'limited', value?: number }
//   使用数: GET https://api.line.me/v2/bot/message/quota/consumption  → { totalUsage: number }
// 取れなければ null（画面には「取得できませんでした」と出す）。
// ブラウザ側のコードから import しないこと（環境変数のトークンはサーバーにしか無い）。

export type LineQuota = {
  used:  number
  limit: number | null  // null なら上限なし
}

export async function fetchLineQuota(): Promise<LineQuota | null> {
  const token = process.env.LINE_MESSAGING_CHANNEL_ACCESS_TOKEN
  if (!token) return null
  const headers = { Authorization: `Bearer ${token}` }
  try {
    const [quotaRes, usageRes] = await Promise.all([
      fetch('https://api.line.me/v2/bot/message/quota', { headers, cache: 'no-store' }),
      fetch('https://api.line.me/v2/bot/message/quota/consumption', { headers, cache: 'no-store' }),
    ])
    if (!quotaRes.ok || !usageRes.ok) return null
    const quota = await quotaRes.json() as { type?: string; value?: number }
    const usage = await usageRes.json() as { totalUsage?: number }
    if (typeof usage.totalUsage !== 'number') return null
    return {
      used:  usage.totalUsage,
      limit: quota.type === 'limited' && typeof quota.value === 'number' ? quota.value : null,
    }
  } catch {
    return null
  }
}
