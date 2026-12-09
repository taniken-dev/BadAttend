'use client'

import { useState, useMemo, useOptimistic, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import {
  Users,
  CheckCircle2,
  Trash2,
  ChevronDown,
  AlertTriangle,
  Shield,
  GraduationCap,
  Pencil,
  X,
  Check,
  UserPlus,
  Search,
  UserX,
} from 'lucide-react'
import type { Profile, SkillRank } from '@/lib/types'
import { formatJst, getSkillRankLabel } from '@/lib/utils'
import { useViewRole } from '@/contexts/ViewRoleContext'
import type { OrphanUser } from './page'
import MemberCards, { type AbsenceStreak } from '@/components/cards/MemberCards'
import RedCandidates from '@/components/cards/RedCandidates'
import { cardsVisibleToNonAdmin, groupCardsByUser, redCandidates, summarizeCards, type Card } from '@/lib/cards'
import SortChips from '@/components/SortChips'
import {
  DEFAULT_MEMBER_SORT,
  MEMBER_SORT_OPTIONS,
  sortMembersByKeys,
  toggleSortKey,
  type MemberSortKey,
} from '@/lib/member-sort'

const SKILL_RANK_OPTIONS: { value: SkillRank; label: string }[] = [
  { value: 1, label: '1 — E級' },
  { value: 2, label: '2 — D級' },
  { value: 3, label: '3 — C級（標準）' },
  { value: 4, label: '4 — B級' },
  { value: 5, label: '5 — A級' },
  { value: 6, label: '6 — S級' },
]

const GRADE_OPTIONS = [1, 2, 3, 4]

const ROLE_OPTIONS = [
  { value: 'member',  label: '部員',         icon: Users },
  { value: 'manager', label: 'マネージャー', icon: Shield },
  { value: 'admin',   label: '管理者',       icon: Shield },
  { value: 'coach',   label: '顧問',         icon: GraduationCap },
]

function displayName(m: Pick<Profile, 'full_name' | 'display_name'>) {
  return m.display_name ?? m.full_name
}

export default function MembersManager({
  members,
  currentUserId,
  orphanUsers = [],
  cards = [],
  sessionDates = {},
  absenceStreaks = {},
  today,
}: {
  members: Profile[]
  currentUserId: string
  orphanUsers?: OrphanUser[]
  cards?: Card[]
  sessionDates?: Record<string, string>
  absenceStreaks?: Record<string, AbsenceStreak>  // 今の連続欠席（manager・admin のときだけ入る）
  today: string
}) {
  const supabase = createClient()
  const router = useRouter()
  const { viewRole } = useViewRole()
  const effectiveReadOnly  = viewRole !== 'admin'
  const canSeeSkillRank   = viewRole === 'admin' || viewRole === 'coach'
  const canAddYellow      = viewRole === 'admin' || viewRole === 'manager'
  const canResolveRed     = viewRole === 'admin'
  const [updating, setUpdating]       = useState<string | null>(null)
  const [toast, setToast]             = useState<{ msg: string; ok: boolean } | null>(null)
  const [editTarget, setEditTarget]   = useState<string | null>(null)
  const [editName, setEditName]       = useState('')
  const [saving, setSaving]           = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [showRetired, setShowRetired] = useState(false)
  const [sortKeys, setSortKeys]       = useState<MemberSortKey[]>(DEFAULT_MEMBER_SORT)
  // 押した値を先に画面へ出し、router.refresh() が終わるまで行を処理中にする
  const [isPending, startTransition]  = useTransition()
  const [pendingIds, setPendingIds]   = useState<Set<string>>(new Set())
  const [optimisticMembers, applyOptimistic] = useOptimistic(
    members,
    (state, { id, patch }: { id: string; patch: Partial<Profile> }) =>
      state.map(m => (m.id === id ? { ...m, ...patch } : m)),
  )
  const isBusy = (id: string) => updating === id || (isPending && pendingIds.has(id))
  // レッドの確定・見送りも、押したらすぐ反映する（失敗したら transition の終了で元に戻る）
  const [optimisticCards, patchCard] = useOptimistic(
    cards,
    (state, { id, patch }: { id: string; patch: Partial<Card> }) =>
      state.map(c => (c.id === id ? { ...c, ...patch } : c)),
  )

  const roleOrder: Record<string, number> = { admin: 0, manager: 1, member: 2, coach: 3 }
  const sortByRoleGradeName = (a: Profile, b: Profile) => {
    const roleDiff = (roleOrder[a.role] ?? 2) - (roleOrder[b.role] ?? 2)
    if (roleDiff !== 0) return roleDiff
    const gradeDiff = (b.grade ?? 0) - (a.grade ?? 0)
    if (gradeDiff !== 0) return gradeDiff
    const nameA = a.display_name ?? a.full_name
    const nameB = b.display_name ?? b.full_name
    return nameA.localeCompare(nameB, 'ja')
  }
  const pending  = useMemo(() => optimisticMembers.filter(m => !m.is_approved && m.is_active !== false), [optimisticMembers])
  // 候補と見送りのレッドは admin にだけ返る。admin が別の役職の見え方にしているときは隠す
  const visibleCards = useMemo(
    () => (viewRole === 'admin' ? optimisticCards : cardsVisibleToNonAdmin(optimisticCards)),
    [optimisticCards, viewRole],
  )
  const cardsByUser = useMemo(() => groupCardsByUser(visibleCards), [visibleCards])
  const candidateReds = useMemo(() => {
    const activeIds = new Set(optimisticMembers.filter(m => m.is_active !== false).map(m => m.id))
    return viewRole === 'admin' ? redCandidates(visibleCards).filter(c => activeIds.has(c.user_id)) : []
  }, [visibleCards, optimisticMembers, viewRole])
  const nameById = useMemo(() => new Map(optimisticMembers.map(m => [m.id, displayName(m)])), [optimisticMembers])
  // 並び替えのチップで選んだ順に並べる。開いたときは「カード」（レッド → 今月のイエロー → それ以外）
  const approved = useMemo(() => sortMembersByKeys(
    optimisticMembers.filter(m => m.is_approved && m.is_active !== false),
    sortKeys,
    id => summarizeCards(cardsByUser.get(id) ?? [], today),
  ), [optimisticMembers, cardsByUser, sortKeys, today])
  const retired  = useMemo(() => [...optimisticMembers.filter(m => m.is_active === false)].sort(sortByRoleGradeName), [optimisticMembers])
  const filteredApproved = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return approved
    return approved.filter(m =>
      (m.display_name ?? m.full_name).toLowerCase().includes(q) ||
      m.full_name.toLowerCase().includes(q)
    )
  }, [approved, searchQuery])

  function showToast(msg: string, ok: boolean) {
    setToast({ msg, ok })
    setTimeout(() => setToast(null), 3000)
  }

  function openEdit(m: Profile) {
    setEditTarget(m.id)
    setEditName(m.display_name ?? '')
  }

  async function saveDisplayName() {
    if (!editTarget) return
    setSaving(true)
    const { error } = await supabase
      .from('profiles')
      .update({ display_name: editName.trim() || null })
      .eq('id', editTarget)
    setSaving(false)
    if (error) { showToast('更新失敗', false); return }
    showToast('表示名を更新しました', true)
    setEditTarget(null)
    router.refresh()
  }

  async function approve(id: string) {
    setUpdating(id)
    const { error } = await supabase
      .from('profiles')
      .update({ is_approved: true })
      .eq('id', id)
    setUpdating(null)
    if (error) { showToast('エラーが発生しました', false); return }
    showToast('承認しました', true)
    router.refresh()
  }

  async function approveOrphan(orphan: OrphanUser) {
    setUpdating(orphan.id)
    const { error } = await supabase.from('profiles').insert({
      id:         orphan.id,
      full_name:  orphan.full_name,
      grade:      1,
      role:       'member',
      skill_rank: 3,
      is_approved: true,
    })
    setUpdating(null)
    if (error) { showToast('プロフィール作成失敗: ' + error.message, false); return }
    showToast(`${orphan.full_name} を承認しました`, true)
    router.refresh()
  }

  async function deleteMember(id: string, name: string) {
    if (!confirm(`「${name}」を退部処理しますか？\n出席記録等のデータは保存され、退部済みメンバーとして管理画面から確認できます。`)) return
    setUpdating(id)
    const res = await fetch('/api/admin/delete-user', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: id }),
    })
    setUpdating(null)
    if (!res.ok) { showToast('退部処理に失敗しました', false); return }
    showToast(`${name} を退部処理しました`, true)
    router.refresh()
  }

  // 押した値をすぐ表示し、DB 更新と router.refresh() が終わるまで行を処理中にする。
  // 失敗したら transition の終了で useOptimistic が元の値に戻る。
  function updateProfile(id: string, patch: Partial<Profile>, okMsg: string) {
    setPendingIds(prev => new Set(isPending ? prev : []).add(id))
    startTransition(async () => {
      applyOptimistic({ id, patch })
      const { error } = await supabase.from('profiles').update(patch).eq('id', id)
      if (error) { showToast('更新失敗', false); return }
      showToast(okMsg, true)
      startTransition(() => router.refresh())
    })
  }

  function decideRed(card: Card, confirmIt: boolean) {
    setPendingIds(prev => new Set(isPending ? prev : []).add(card.id))
    startTransition(async () => {
      patchCard({ id: card.id, patch: { status: confirmIt ? 'confirmed' : 'dismissed', decided_at: new Date().toISOString() } })
      const { error } = await supabase.rpc('decide_red', { p_card: card.id, p_confirm: confirmIt })
      if (error) { showToast(`レッドを${confirmIt ? '確定' : '見送りに'}できませんでした：${error.message}`, false); return }
      showToast(confirmIt ? 'レッドを確定しました' : 'レッドを見送りました', true)
      startTransition(() => router.refresh())
    })
  }

  function updateSkillRank(id: string, rank: SkillRank) {
    updateProfile(id, { skill_rank: rank }, '技術ランクを更新しました')
  }

  function updateGrade(id: string, grade: number) {
    updateProfile(id, { grade }, '学年を更新しました')
  }

  function updateRole(id: string, role: Profile['role']) {
    updateProfile(id, { role }, '権限を更新しました')
  }

  function updateExecutive(id: string, isExecutive: boolean) {
    updateProfile(id, { is_executive: isExecutive }, isExecutive ? '幹部に設定しました' : '幹部を解除しました')
  }

  function updateJoinedAt(id: string, date: string) {
    updateProfile(id, { joined_at: date || null }, '入部日を更新しました')
  }

  return (
    <div className="flex flex-col gap-5">
      {/* ヘッダー */}
      <div className="animate-slide-up">
        <h1
          className="text-2xl font-bold tracking-tight"
          style={{ color: 'var(--gray-900)', letterSpacing: '-0.04em' }}
        >
          {effectiveReadOnly ? 'メンバー一覧' : 'メンバー管理'}
        </h1>
        <p className="text-sm mt-1" style={{ color: 'var(--gray-500)' }}>
          {effectiveReadOnly ? '部員・技術ランク・出席状況の閲覧（読み取り専用）' : '承認・表示名・学年・技術ランク・権限・退部管理'}
        </p>
      </div>

      {/* トースト */}
      {toast && (
        <div
          className={toast.ok ? 'alert-success' : 'alert-error'}
          style={{ position: 'fixed', top: 72, left: '50%', transform: 'translateX(-50%)', zIndex: 100, minWidth: 240, maxWidth: 340 }}
        >
          {toast.ok
            ? <CheckCircle2 size={15} className="shrink-0" />
            : <AlertTriangle size={15} className="shrink-0" />
          }
          <span>{toast.msg}</span>
        </div>
      )}

      {/* 孤立ユーザー警告（プロフィール未作成） */}
      {!effectiveReadOnly && orphanUsers.length > 0 && (
        <div className="card animate-slide-up" style={{ border: '1.5px solid #e5a49e', animationDelay: '0.03s' }}>
          <div className="flex items-center gap-2 mb-4">
            <div className="w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold text-white" style={{ background: '#d44c47' }}>
              {orphanUsers.length}
            </div>
            <h2 className="text-base font-bold" style={{ color: '#a8423d', letterSpacing: '-0.02em' }}>
              プロフィール未作成のユーザー
            </h2>
          </div>
          <p className="text-xs mb-3" style={{ color: 'var(--gray-500)' }}>
            LINEでログインしたがプロフィールが自動作成されなかったユーザーです。承認すると部員一覧に即時追加されます。
          </p>
          <div className="flex flex-col gap-3">
            {orphanUsers.map(o => (
              <div key={o.id} className="flex items-center gap-3 p-3.5 rounded-xl"
                style={{ background: '#fdebec', border: '1px solid #f2c7c2', opacity: updating === o.id ? 0.6 : 1 }}>
                <div className="w-10 h-10 rounded-xl flex items-center justify-center text-sm font-bold shrink-0"
                  style={{ background: '#ffe2dd', color: '#a8423d' }}>
                  {o.full_name.charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold" style={{ color: 'var(--gray-900)' }}>{o.full_name}</p>
                  <p className="text-xs" style={{ color: 'var(--gray-500)' }}>
                    {formatJst(o.created_at, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
                <button
                  onClick={() => approveOrphan(o)}
                  disabled={updating === o.id}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-opacity cursor-pointer active:scale-95 hover:opacity-80"
                  style={{ background: 'var(--club-blue)', color: 'white' }}
                >
                  <UserPlus size={13} />
                  承認する
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 確認待ちのレッド（admin だけ） */}
      <RedCandidates
        candidates={candidateReds}
        cardsByUser={cardsByUser}
        nameOf={id => nameById.get(id) ?? '（不明）'}
        sessionDates={sessionDates}
        onDecide={decideRed}
        isBusy={isBusy}
      />

      {/* 承認待ち（effectiveReadOnly では非表示） */}
      {!effectiveReadOnly && pending.length > 0 && (
        <div className="card animate-slide-up" style={{ animationDelay: '0.05s' }}>
          <div className="flex items-center gap-2 mb-4">
            <div
              className="w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold text-white"
              style={{ background: '#d44c47' }}
            >
              {pending.length}
            </div>
            <h2
              className="text-base font-bold"
              style={{ color: 'var(--gray-900)', letterSpacing: '-0.02em' }}
            >
              承認待ち
            </h2>
          </div>

          <div className="flex flex-col gap-3">
            {pending.map(m => (
              <div
                key={m.id}
                className="flex items-center gap-3 p-3.5 rounded-xl"
                style={{
                  background: 'var(--gray-50)',
                  border: '1.5px solid var(--gray-200)',
                  opacity: updating === m.id ? 0.6 : 1,
                  willChange: 'transform',
                  contain: 'layout style',
                }}
              >
                {m.avatar_url ? (
                  <img src={m.avatar_url} alt="" width={40} height={40} className="w-10 h-10 rounded-xl object-cover shrink-0" />
                ) : (
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-sm font-bold shrink-0"
                    style={{ background: '#fdecc8', color: '#8a5d22' }}
                  >
                    {displayName(m).charAt(0)}
                  </div>
                )}

                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold" style={{ color: 'var(--gray-900)' }}>
                    {displayName(m)}
                  </p>
                  <p className="text-xs" style={{ color: 'var(--gray-500)' }}>
                    LINEネーム: {m.full_name} · {m.grade}年生
                  </p>
                </div>

                <div className="flex gap-2 shrink-0">
                  <button
                    onClick={() => deleteMember(m.id, displayName(m))}
                    disabled={updating === m.id}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-opacity cursor-pointer active:scale-95 hover:opacity-80"
                    style={{ background: '#fdebec', color: '#a8423d', border: '1px solid #f2c7c2' }}
                  >
                    <Trash2 size={13} />
                    拒否
                  </button>
                  <button
                    onClick={() => approve(m.id)}
                    disabled={updating === m.id}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-opacity cursor-pointer active:scale-95 hover:opacity-80"
                    style={{ background: '#edf3ec', color: '#2f5f44', border: '1px solid #c6ddc8' }}
                  >
                    {updating === m.id ? (
                      <span className="inline-block w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <CheckCircle2 size={13} />
                    )}
                    承認
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}


      {/* 承認済み部員 */}
      <div className="card animate-slide-up" style={{ animationDelay: '0.1s' }}>
        <div className="flex items-center justify-between mb-3">
          <h2
            className="text-base font-bold"
            style={{ color: 'var(--gray-900)', letterSpacing: '-0.02em' }}
          >
            部員一覧
          </h2>
          <span
            className="text-xs px-2 py-0.5 rounded-full"
            style={{ background: 'var(--gray-100)', color: 'var(--gray-500)' }}
          >
            {searchQuery.trim() ? `${filteredApproved.length} / ${approved.length} 名` : `${approved.length} 名`}
          </span>
        </div>

        {/* 検索バー */}
        <div className="relative mb-3">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: 'var(--gray-400)' }} />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="名前で検索..."
            className="input-field"
            style={{ paddingLeft: '2.25rem', paddingRight: searchQuery ? '2.25rem' : undefined, fontSize: '14px' }}
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center justify-center w-4 h-4 rounded-full cursor-pointer"
              style={{ color: 'var(--gray-400)' }}
            >
              <X size={13} />
            </button>
          )}
        </div>

        {approved.length > 1 && (
          <div className="mb-4">
            <SortChips options={MEMBER_SORT_OPTIONS} selected={sortKeys}
              onToggle={key => setSortKeys(prev => toggleSortKey(prev, key))} />
          </div>
        )}

        {approved.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-8">
            <Users size={28} style={{ color: 'var(--gray-300)' }} />
            <p className="text-sm" style={{ color: 'var(--gray-400)' }}>
              承認済みの部員がいません
            </p>
          </div>
        ) : filteredApproved.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-8">
            <Search size={28} style={{ color: 'var(--gray-300)' }} />
            <p className="text-sm" style={{ color: 'var(--gray-400)' }}>
              「{searchQuery}」に一致する部員がいません
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {filteredApproved.map(m => {
              const RoleIcon = ROLE_OPTIONS.find(r => r.value === m.role)?.icon ?? Users
              const isMe = m.id === currentUserId
              const hasDisplayName = !!m.display_name
              const busy = isBusy(m.id)

              return (
                <div
                  key={m.id}
                  className="p-3.5 rounded-xl"
                  style={{
                    border: `1.5px solid ${isMe ? 'var(--club-blue-light)' : 'var(--gray-200)'}`,
                    background: isMe ? 'var(--club-blue-muted)' : 'var(--gray-50)',
                    opacity: busy ? 0.6 : 1,
                    willChange: 'transform',
                    contain: 'layout style',
                  }}
                >
                  {/* 上段：名前・バッジ */}
                  <div className="flex items-center gap-3 mb-3">
                    {m.avatar_url ? (
                      <img
                        src={m.avatar_url} alt=""
                        width={40} height={40}
                        className="w-10 h-10 rounded-xl object-cover shrink-0"
                        style={{ outline: isMe ? '2px solid var(--club-blue)' : 'none', outlineOffset: '1px' }}
                      />
                    ) : (
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-sm font-bold shrink-0"
                        style={{
                          background: isMe ? 'var(--club-blue-light)' : 'var(--gray-200)',
                          color: isMe ? 'var(--club-blue)' : 'var(--gray-600)',
                        }}
                      >
                        {displayName(m).charAt(0)}
                      </div>
                    )}

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {/* 表示名インライン編集 */}
                        {!effectiveReadOnly && editTarget === m.id ? (
                          <>
                            <input
                              type="text"
                              value={editName}
                              onChange={e => setEditName(e.target.value)}
                              onKeyDown={e => {
                                if (e.key === 'Enter') saveDisplayName()
                                if (e.key === 'Escape') setEditTarget(null)
                              }}
                              autoFocus
                              className="text-sm font-bold bg-transparent outline-none border-b"
                              style={{ color: 'var(--gray-900)', borderColor: 'var(--club-blue)', minWidth: '80px', maxWidth: '160px' }}
                            />
                            <button
                              onClick={saveDisplayName}
                              disabled={saving}
                              className="w-5 h-5 rounded flex items-center justify-center cursor-pointer transition-opacity"
                              style={{ color: 'var(--club-blue)' }}
                            >
                              {saving
                                ? <span className="inline-block w-3 h-3 border border-current border-t-transparent rounded-full animate-spin" />
                                : <Check size={13} />}
                            </button>
                            <button
                              onClick={() => setEditTarget(null)}
                              className="w-5 h-5 rounded flex items-center justify-center cursor-pointer"
                              style={{ color: 'var(--gray-400)' }}
                            >
                              <X size={13} />
                            </button>
                          </>
                        ) : (
                          <>
                            {hasDisplayName ? (
                              <span className="text-sm font-bold" style={{ color: 'var(--gray-900)' }}>
                                {m.display_name}
                              </span>
                            ) : (
                              <span
                                className="text-sm font-bold px-1.5 py-0.5 rounded"
                                style={{ background: '#fdecc8', color: '#8a5d22', fontSize: '12px' }}
                              >
                                未設定
                              </span>
                            )}
                            {!effectiveReadOnly && (
                              <button
                                onClick={() => openEdit(m)}
                                disabled={busy}
                                className="w-4 h-4 flex items-center justify-center cursor-pointer transition-opacity opacity-40 hover:opacity-100"
                                style={{ color: 'var(--gray-600)' }}
                                title="表示名を編集"
                              >
                                <Pencil size={12} />
                              </button>
                            )}
                          </>
                        )}
                        {isMe && (
                          <span
                            className="text-xs px-1.5 py-0.5 rounded-full font-semibold"
                            style={{ background: 'var(--club-blue)', color: 'white' }}
                          >
                            自分
                          </span>
                        )}
                        {m.is_executive && (
                          <span
                            className="text-xs px-1.5 py-0.5 rounded-full font-semibold"
                            style={{ background: 'var(--club-blue-muted)', color: 'var(--club-blue)' }}
                          >
                            幹部
                          </span>
                        )}
                        <RoleIcon size={13} style={{ color: 'var(--gray-400)' }} />
                      </div>
                      <div className="flex items-center gap-1 text-xs mt-0.5" style={{ color: 'var(--gray-500)' }}>
                        <span>LINE: {m.full_name}</span>
                        {m.role !== 'coach' && (
                          <>
                            <span className="mx-0.5">·</span>
                            <GraduationCap size={11} />
                            <span>{m.grade}年生</span>
                          </>
                        )}
                        {!effectiveReadOnly && m.role !== 'manager' && m.role !== 'coach' && (
                          <>
                            <span className="mx-0.5">·</span>
                            <span>{getSkillRankLabel(m.skill_rank)}</span>
                          </>
                        )}
                      </div>
                      {/* イエロー・レッドカード */}
                      {m.role !== 'coach' && (
                        <div className="mt-1.5">
                          <MemberCards
                            userId={m.id}
                            name={displayName(m)}
                            cards={cardsByUser.get(m.id) ?? []}
                            sessionDates={sessionDates}
                            today={today}
                            canAddYellow={canAddYellow}
                            canResolveRed={canResolveRed}
                            streak={canAddYellow ? absenceStreaks[m.id] ?? null : null}
                            onDecideRed={decideRed}
                            isCardBusy={isBusy}
                          />
                        </div>
                      )}
                    </div>

                    {/* 退部ボタン（effectiveReadOnly では非表示） */}
                    {!effectiveReadOnly && !isMe && (
                      <div className="flex items-center shrink-0">
                        <button
                          onClick={() => deleteMember(m.id, displayName(m))}
                          disabled={busy}
                          className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold transition-opacity cursor-pointer active:scale-95 hover:opacity-80"
                          style={{ background: '#fdebec', color: '#a8423d', border: '1px solid #f2c7c2' }}
                          title="退部処理"
                        >
                          <Trash2 size={12} />
                          <span className="hidden sm:inline">退部</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* 下段：学年・（技術ランクはadminのみ）・ロール */}
                  {effectiveReadOnly ? (
                    <div className="flex flex-wrap gap-3 text-xs" style={{ color: 'var(--gray-500)' }}>
                      {m.role !== 'coach' && (
                        <>
                          <span>{m.grade}年生</span>
                          <span>·</span>
                        </>
                      )}
                      <span>{ROLE_OPTIONS.find(r => r.value === m.role)?.label ?? m.role}</span>
                      {canSeeSkillRank && m.role !== 'manager' && m.role !== 'coach' && (
                        <>
                          <span>·</span>
                          <span style={{ color: 'var(--gray-500)' }}>技術ランク:</span>
                          <span className="font-semibold" style={{ color: 'var(--gray-700)' }}>
                            {getSkillRankLabel(m.skill_rank)}
                          </span>
                        </>
                      )}
                    </div>
                  ) : (
                  <>
                  <div className={m.role === 'manager' ? 'flex justify-center gap-2' : 'grid grid-cols-3 gap-2'}>
                    {/* 学年（顧問には非表示） */}
                    {m.role !== 'coach' && (
                      <div className={m.role === 'manager' ? 'w-[calc((100%-1rem)/3)]' : undefined}>
                        <label className="label" style={{ fontSize: '11px' }}>学年</label>
                        <div className="relative">
                          <select
                            value={m.grade}
                            onChange={e => updateGrade(m.id, Number(e.target.value))}
                            disabled={busy}
                            className="input-field pr-8"
                            style={{ padding: '7px 32px 7px 10px', fontSize: '13px' }}
                          >
                            {GRADE_OPTIONS.map(g => (
                              <option key={g} value={g}>{g}年生</option>
                            ))}
                          </select>
                          <ChevronDown
                            size={13}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                            style={{ color: 'var(--gray-400)' }}
                          />
                        </div>
                      </div>
                    )}

                    {/* 技術ランク（マネージャー・顧問には非表示）/ 顧問の場合は権限を2列目に */}
                    {m.role !== 'manager' && m.role !== 'coach' && (
                      <div>
                        <label className="label" style={{ fontSize: '11px' }}>技術ランク</label>
                        <div className="relative">
                          <select
                            value={m.skill_rank}
                            onChange={e => updateSkillRank(m.id, Number(e.target.value) as SkillRank)}
                            disabled={busy}
                            className="input-field pr-8"
                            style={{ padding: '7px 32px 7px 10px', fontSize: '13px' }}
                          >
                            {SKILL_RANK_OPTIONS.map(o => (
                              <option key={o.value} value={o.value}>{o.label}</option>
                            ))}
                          </select>
                          <ChevronDown
                            size={13}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                            style={{ color: 'var(--gray-400)' }}
                          />
                        </div>
                      </div>
                    )}

                    {/* 権限（顧問は3列グリッドの2列目、マネージャーはflex内で1/3幅） */}
                    <div className={m.role === 'coach' ? 'col-start-2' : m.role === 'manager' ? 'w-[calc((100%-1rem)/3)]' : undefined}>
                      <label className="label" style={{ fontSize: '11px' }}>権限</label>
                      <div className="relative">
                        <select
                          value={m.role}
                          onChange={e => updateRole(m.id, e.target.value as Profile['role'])}
                          disabled={busy || isMe}
                          className="input-field pr-8"
                          style={{ padding: '7px 32px 7px 10px', fontSize: '13px' }}
                        >
                          {ROLE_OPTIONS.map(o => (
                            <option key={o.value} value={o.value}>{o.label}</option>
                          ))}
                        </select>
                        <ChevronDown
                          size={13}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                          style={{ color: 'var(--gray-400)' }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* 入部日（admin のみ・coach 以外） */}
                  {m.role !== 'coach' && (
                    <div className="mt-2">
                      <label className="label" style={{ fontSize: '11px' }}>
                        入部日
                        <span className="ml-1 font-normal" style={{ color: 'var(--gray-400)' }}>
                          （未設定時は学年から自動計算）
                        </span>
                      </label>
                      {/* key で値の変化（失敗時の戻しを含む）を非制御の入力欄に反映する */}
                      <input
                        key={m.joined_at ?? ''}
                        type="date"
                        defaultValue={m.joined_at ?? ''}
                        disabled={busy}
                        onBlur={e => {
                          if (e.target.value !== (m.joined_at ?? '')) {
                            updateJoinedAt(m.id, e.target.value)
                          }
                        }}
                        className="input-field"
                        style={{ padding: '7px 10px', fontSize: '13px', maxWidth: '160px' }}
                      />
                    </div>
                  )}

                  {/* 幹部フラグ（管理者のみ操作可・顧問以外） */}
                  {m.role !== 'coach' && (
                    <div className="mt-3">
                      <label className="flex items-center gap-2 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={m.is_executive ?? false}
                          disabled={busy}
                          onChange={e => updateExecutive(m.id, e.target.checked)}
                          className="w-4 h-4 rounded cursor-pointer"
                          style={{ accentColor: 'var(--club-blue)' }}
                        />
                        <span className="text-xs font-semibold" style={{ color: 'var(--gray-700)' }}>
                          幹部
                          <span className="ml-1 font-normal" style={{ color: 'var(--gray-400)' }}>
                            （体育会の提出書類締切が表示されます）
                          </span>
                        </span>
                      </label>
                    </div>
                  )}
                  </>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* 退部済みメンバー */}
      {retired.length > 0 && (
        <div className="card animate-slide-up" style={{ animationDelay: '0.15s' }}>
          <button
            onClick={() => setShowRetired(v => !v)}
            className="flex items-center justify-between w-full cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <UserX size={16} style={{ color: 'var(--gray-400)' }} />
              <h2 className="text-base font-bold" style={{ color: 'var(--gray-500)', letterSpacing: '-0.02em' }}>
                退部済みメンバー
              </h2>
              <span
                className="text-xs px-2 py-0.5 rounded-full"
                style={{ background: 'var(--gray-100)', color: 'var(--gray-500)' }}
              >
                {retired.length} 名
              </span>
            </div>
            <ChevronDown
              size={16}
              style={{
                color: 'var(--gray-400)',
                transform: showRetired ? 'rotate(180deg)' : 'rotate(0deg)',
                transition: 'transform 0.2s',
              }}
            />
          </button>

          {showRetired && (
            <div className="flex flex-col gap-3 mt-4">
              {retired.map(m => (
                <div
                  key={m.id}
                  className="flex items-center gap-3 p-3.5 rounded-xl"
                  style={{ background: 'var(--gray-50)', border: '1.5px solid var(--gray-200)', opacity: 0.7 }}
                >
                  {m.avatar_url ? (
                    <img src={m.avatar_url} alt="" width={40} height={40} className="w-10 h-10 rounded-xl object-cover shrink-0 grayscale" />
                  ) : (
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-sm font-bold shrink-0"
                      style={{ background: 'var(--gray-200)', color: 'var(--gray-400)' }}
                    >
                      {displayName(m).charAt(0)}
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-sm font-bold" style={{ color: 'var(--gray-500)' }}>
                        {displayName(m)}
                      </span>
                      <span
                        className="text-xs px-1.5 py-0.5 rounded-full font-semibold"
                        style={{ background: 'var(--gray-200)', color: 'var(--gray-500)' }}
                      >
                        退部済み
                      </span>
                    </div>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--gray-400)' }}>
                      LINE: {m.full_name}
                      {m.role !== 'coach' && ` · ${m.grade}年生`}
                      {m.joined_at && ` · 入部 ${m.joined_at}`}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 注意書き（effectiveReadOnly では非表示） */}
      {!effectiveReadOnly && (
        <div
          className="text-xs leading-relaxed px-4 py-3 rounded-xl animate-slide-up"
          style={{
            animationDelay: '0.2s',
            background: 'color-mix(in srgb, #cb912f 8%, var(--card-bg))',
            color: 'var(--gray-600)',
            border: '1px solid color-mix(in srgb, #cb912f 30%, transparent)',
            borderLeft: '3px solid #cb912f',
            boxShadow: 'var(--shadow-xs)',
          }}
        >
          退部処理を行うと出席記録等のデータは保持され、退部済みメンバーとして管理画面から確認できます。
        </div>
      )}
    </div>
  )
}
