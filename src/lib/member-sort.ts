// メンバー管理の部員一覧の並び替え（カレンダーの練習の画面と同じく、押した順に ①②… の優先順位で並べる）
//
// - カード: レッドのある人 → 確認待ちのレッドのある人（admin だけ） → 今月のイエローのある人 → それ以外。同じ中では枚数の多い順
// - 役職:   管理者 → マネージャー → 部員 → 顧問
// - 学年:   上の学年から
// - 名前:   五十音順
// 選んだキーで差が付かないときは、役職 → 学年 → 名前 の順にそろえる（キーを全部外したときもこの順）。
//
// - このファイルは実行時の import を持たない（node で直接読み込んで検証するため）

export type MemberSortKey = 'card' | 'role' | 'grade' | 'name'

export const MEMBER_SORT_OPTIONS: { key: MemberSortKey; label: string }[] = [
  { key: 'card',  label: 'カード' },
  { key: 'role',  label: '役職' },
  { key: 'grade', label: '学年' },
  { key: 'name',  label: '名前' },
]

/** 開いたときの並び（カードのある人が上） */
export const DEFAULT_MEMBER_SORT: MemberSortKey[] = ['card']

export type SortableMember = {
  id:           string
  role:         string
  grade:        number | null
  full_name:    string
  display_name: string | null
}

/** 1人分のカードの枚数（cards.ts の summarizeCards の結果） */
export type CardStanding = { redActive: number; redCandidate?: number; yellowThisMonth: number }

const ROLE_ORDER: Record<string, number> = { admin: 0, manager: 1, member: 2, coach: 3 }
const NO_CARDS: CardStanding = { redActive: 0, redCandidate: 0, yellowThisMonth: 0 }

function compareBy(key: MemberSortKey, a: SortableMember, b: SortableMember, standingOf: (id: string) => CardStanding): number {
  switch (key) {
    case 'card': {
      const sa = standingOf(a.id) ?? NO_CARDS
      const sb = standingOf(b.id) ?? NO_CARDS
      return (sb.redActive - sa.redActive)
        || ((sb.redCandidate ?? 0) - (sa.redCandidate ?? 0))
        || (sb.yellowThisMonth - sa.yellowThisMonth)
    }
    case 'role':
      return (ROLE_ORDER[a.role] ?? 2) - (ROLE_ORDER[b.role] ?? 2)
    case 'grade':
      return (b.grade ?? 0) - (a.grade ?? 0)
    case 'name':
      return (a.display_name ?? a.full_name).localeCompare(b.display_name ?? b.full_name, 'ja')
  }
}

const TIE_BREAKERS: MemberSortKey[] = ['role', 'grade', 'name']

/** 選んだキーの順に並べる（元の配列は変えない） */
export function sortMembersByKeys<T extends SortableMember>(
  list: T[],
  keys: MemberSortKey[],
  standingOf: (id: string) => CardStanding,
): T[] {
  const order = [...keys, ...TIE_BREAKERS.filter(k => !keys.includes(k))]
  return [...list].sort((a, b) => {
    for (const key of order) {
      const diff = compareBy(key, a, b, standingOf)
      if (diff !== 0) return diff
    }
    return 0
  })
}

/** チップを押したとき：選ばれていれば外し、なければ最後に足す */
export function toggleSortKey<K extends string>(keys: K[], key: K): K[] {
  return keys.includes(key) ? keys.filter(k => k !== key) : [...keys, key]
}
