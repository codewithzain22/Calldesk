import { useCallback, useEffect, useRef, useState } from 'react'
import { Bell, LogOut, X } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import SecurityCheck from '../components/SecurityCheck'
import { useOnlineStatus } from '../hooks/useOnlineStatus'
import { formatDateTime } from '../lib/format'
import { listPayouts, listTasks, submitTask } from '../team/api'
import { summarizePay } from '../team/pay'
import { TaskBadge, fmtDate, pkr } from '../team/ui'
import type { Payout, Task } from '../team/types'

interface Snapshot {
  tasks: Task[]
  payouts: Payout[]
  at: number
}

// Team members see only their own work and pay. The last loaded copy is kept for offline viewing.
export default function MemberHome() {
  const { profile, signOut } = useAuth()
  const online = useOnlineStatus()
  const cacheKey = `calldesk.memberCache.${profile?.id}`
  const [snap, setSnap] = useState<Snapshot | null>(() => {
    try {
      return JSON.parse(localStorage.getItem(cacheKey) ?? 'null') as Snapshot | null
    } catch {
      return null
    }
  })
  const [error, setError] = useState('')
  const [fresh, setFresh] = useState<string[]>([])
  const known = useRef<Set<string> | null>(snap ? new Set(snap.tasks.map((t) => t.id)) : null)

  const load = useCallback(async () => {
    try {
      const [tasks, payouts] = await Promise.all([listTasks(), listPayouts()])
      const next = { tasks, payouts, at: Date.now() }
      // A task that was not here before means new work arrived.
      if (known.current) {
        const added = tasks.filter((t) => !known.current!.has(t.id) && t.status === 'assigned').map((t) => t.title)
        if (added.length) setFresh((f) => [...f, ...added])
      }
      known.current = new Set(tasks.map((t) => t.id))
      setSnap(next)
      setError('')
      try {
        localStorage.setItem(cacheKey, JSON.stringify(next))
      } catch {
        /* ignore */
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not refresh.')
    }
  }, [cacheKey])

  useEffect(() => {
    if (!online) return
    void load()
    const timer = setInterval(() => void load(), 60000)
    const onVisible = () => document.visibilityState === 'visible' && void load()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [online, load])

  async function submit(t: Task) {
    try {
      await submitTask(t.id)
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not submit.')
    }
  }

  const tasks = snap?.tasks ?? []
  const pay = summarizePay(tasks, snap?.payouts ?? [])
  const todo = tasks.filter((t) => t.status === 'assigned' || t.status === 'unverified')
  const waiting = tasks.filter((t) => t.status === 'submitted')
  const verified = tasks.filter((t) => t.status === 'verified')

  const Item = ({ t }: { t: Task }) => (
    <li className="py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="break-words font-medium">{t.title}</p>
          <p className="text-sm text-mute">{pkr(t.pay_amount)}{t.deadline && `, due ${fmtDate(t.deadline)}`}</p>
        </div>
        <TaskBadge status={t.status} />
      </div>
      {t.details && <p className="mt-1.5 break-words text-sm text-mute">{t.details}</p>}
      {t.admin_note && <p className="mt-1.5 break-words text-sm"><span className="text-mute">Note: </span>{t.admin_note}</p>}
      {(t.status === 'assigned' || t.status === 'unverified') && (
        <div className="mt-2">
          <button
            onClick={() => void submit(t)}
            disabled={!online}
            className="rounded-lg bg-brand px-3 py-1.5 text-sm font-semibold text-brand-ink disabled:opacity-50"
          >
            Mark as submitted
          </button>
          <p className="mt-1 text-xs text-mute">First send the finished work to the admin on WhatsApp, then tap this.{!online && ' You need internet to tap it.'}</p>
        </div>
      )}
    </li>
  )

  return (
    <div className="mx-auto max-w-2xl px-4 pb-16 pt-[max(env(safe-area-inset-top),1.5rem)]">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <img src="/favicon.svg" alt="" className="h-9 w-9" />
          <span className="font-display text-xl font-semibold">CallDesk</span>
        </div>
        <button onClick={() => void signOut()} className="flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-sm font-medium hover:bg-panel">
          <LogOut size={16} aria-hidden /> Sign out
        </button>
      </div>

      {fresh.length > 0 && (
        <div role="status" className="mt-4 flex items-start gap-3 rounded-2xl border border-signal border-l-4 bg-panel p-4">
          <Bell size={18} aria-hidden className="mt-0.5 shrink-0 text-signal" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">New work assigned</p>
            <p className="break-words text-sm text-mute">{fresh.join(', ')}</p>
          </div>
          <button onClick={() => setFresh([])} aria-label="Dismiss" className="text-mute hover:text-ink"><X size={18} /></button>
        </div>
      )}

      <h1 className="mt-6 text-3xl font-semibold">{profile?.full_name || 'Your dashboard'}</h1>
      {profile?.joined_at && <p className="mt-1 text-mute">Joined {fmtDate(profile.joined_at)}</p>}
      {!online && snap && <p className="mt-3 text-sm text-signal">Offline. Showing what was saved on {formatDateTime(snap.at)}.</p>}
      {error && online && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
      {!snap && <p className="mt-6 text-mute">{online ? 'Loading' : 'Connect to the internet once to load your work.'}</p>}

      {snap && (
        <>
          <section className="mt-8">
            <h2 className="text-xl font-semibold">My pay</h2>
            <dl className="mt-3 grid grid-cols-2 divide-x divide-line border-y border-line">
              <div className="py-3 pr-3"><dt className="text-xs text-mute">This month earned</dt><dd className="mt-1 font-display text-xl font-semibold">{pkr(pay.monthEarned)}</dd></div>
              <div className="py-3 pl-3"><dt className="text-xs text-mute">This month paid</dt><dd className="mt-1 font-display text-xl font-semibold">{pkr(pay.monthPaid)}</dd></div>
            </dl>
            <dl className="divide-y divide-line border-b border-line">
              <div className="flex justify-between gap-3 py-2.5"><dt className="text-mute">Due to me now</dt><dd className={`font-semibold ${pay.balance > 0 ? 'text-signal' : ''}`}>{pkr(pay.balance)}</dd></div>
              <div className="flex justify-between gap-3 py-2.5"><dt className="text-mute">Earned since joining</dt><dd>{pkr(pay.totalEarned)}</dd></div>
              <div className="flex justify-between gap-3 py-2.5"><dt className="text-mute">Paid since joining</dt><dd>{pkr(pay.totalPaid)}</dd></div>
            </dl>
            <p className="mt-2 text-xs text-mute">Only work marked Verified earns pay.</p>
            <h3 className="mt-5 font-display text-lg font-semibold">Month by month</h3>
            <ul className="mt-1 divide-y divide-line border-y border-line text-sm">
              {pay.months.map((m) => <li key={m.key} className="flex justify-between gap-3 py-2"><span>{m.label}</span><span className="text-mute">Earned {pkr(m.earned)}, paid {pkr(m.paid)}</span></li>)}
            </ul>
            {(snap.payouts.length > 0) && (
              <>
                <h3 className="mt-5 font-display text-lg font-semibold">Payments I received</h3>
                <ul className="mt-1 divide-y divide-line border-y border-line text-sm">
                  {snap.payouts.map((p) => <li key={p.id} className="flex justify-between gap-3 py-2"><span>{fmtDate(p.paid_at)}, {p.method}</span><span className="font-medium">{pkr(p.amount)}</span></li>)}
                </ul>
              </>
            )}
          </section>

          <section className="mt-10">
            <h2 className="text-xl font-semibold">My work</h2>
            <h3 className="mt-3 text-sm font-medium text-mute">To do</h3>
            {todo.length === 0 && <p className="mt-1 text-sm text-mute">Nothing to do right now.</p>}
            <ul className="divide-y divide-line border-y border-line">{todo.map((t) => <Item key={t.id} t={t} />)}</ul>
            {waiting.length > 0 && (<><h3 className="mt-5 text-sm font-medium text-mute">Waiting for review</h3><ul className="divide-y divide-line border-y border-line">{waiting.map((t) => <Item key={t.id} t={t} />)}</ul></>)}
            {verified.length > 0 && (<><h3 className="mt-5 text-sm font-medium text-mute">Verified</h3><ul className="divide-y divide-line border-y border-line">{verified.map((t) => <Item key={t.id} t={t} />)}</ul></>)}
          </section>
        </>
      )}

      <div className="mt-12 border-t border-line pt-6">
        <SecurityCheck />
      </div>
    </div>
  )
}
