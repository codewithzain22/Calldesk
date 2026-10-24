import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { MessageCircle, Plus, RefreshCw } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { Field, inputCls } from '../components/Field'
import { useOnlineStatus } from '../hooks/useOnlineStatus'
import { whatsappLink } from '../lib/format'
import { adminFunction, listMembers, listPayouts, listTasks, randomPassword } from '../team/api'
import { summarizePay } from '../team/pay'
import { fmtDate, pkr } from '../team/ui'
import type { Member, Payout, Task } from '../team/types'

function AddMember({ onDone }: { onDone: () => void }) {
  const [f, setF] = useState({ full_name: '', email: '', password: randomPassword(), role: 'member', phone: '', joined_at: new Date().toISOString().slice(0, 10) })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [created, setCreated] = useState<null | { name: string; email: string; password: string; phone: string }>(null)
  const set = (k: keyof typeof f, v: string) => setF((p) => ({ ...p, [k]: v }))

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await adminFunction({ action: 'create_user', ...f })
      setCreated({ name: f.full_name, email: f.email.trim().toLowerCase(), password: f.password, phone: f.phone })
      onDone()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add the member.')
    } finally {
      setBusy(false)
    }
  }

  if (created) {
    const msg = `Hello ${created.name}, your CallDesk login:\nLink: ${location.origin}\nEmail: ${created.email}\nPassword: ${created.password}\nPlease keep this private.`
    return (
      <div className="rounded-2xl border border-brand bg-panel p-5">
        <h2 className="text-xl font-semibold">{created.name} was added</h2>
        <p className="mt-1 text-sm text-mute">Send these login details now. The password is not shown again.</p>
        <pre className="mt-3 whitespace-pre-wrap break-words rounded-xl bg-paper p-3 text-sm">{`Email: ${created.email}\nPassword: ${created.password}`}</pre>
        <div className="mt-3 flex flex-wrap gap-2">
          <a href={created.phone ? whatsappLink(created.phone, msg) : `https://wa.me/?text=${encodeURIComponent(msg)}`} target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-brand-ink">
            <MessageCircle size={16} aria-hidden /> Send on WhatsApp
          </a>
          <button onClick={() => navigator.clipboard?.writeText(msg)} className="rounded-xl border border-line px-4 py-2.5 text-sm font-medium hover:bg-paper">Copy</button>
          <button onClick={() => setCreated(null)} className="rounded-xl border border-line px-4 py-2.5 text-sm font-medium hover:bg-paper">Done</button>
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-line bg-panel p-5">
      <h2 className="text-xl font-semibold">Add a team member</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name"><input value={f.full_name} onChange={(e) => set('full_name', e.target.value)} className={inputCls} /></Field>
        <Field label="Email"><input type="email" value={f.email} onChange={(e) => set('email', e.target.value)} className={inputCls} /></Field>
        <Field label="WhatsApp number"><input type="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} placeholder="0300 1234567" className={inputCls} /></Field>
        <Field label="Joined on"><input type="date" value={f.joined_at} onChange={(e) => set('joined_at', e.target.value)} className={inputCls} /></Field>
        <Field label="Role">
          <select value={f.role} onChange={(e) => set('role', e.target.value)} className={inputCls}>
            <option value="member">Member (sees only their own work and pay)</option>
            <option value="manager">Manager (assigns and verifies work)</option>
          </select>
        </Field>
        <Field label="Password" hint="Made for you. You can change it.">
          <div className="flex gap-2">
            <input value={f.password} onChange={(e) => set('password', e.target.value)} className={inputCls} />
            <button type="button" onClick={() => set('password', randomPassword())} aria-label="New password" className="shrink-0 rounded-xl border border-line px-3 hover:bg-paper"><RefreshCw size={16} /></button>
          </div>
        </Field>
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <button type="submit" disabled={busy} className="rounded-xl bg-brand px-5 py-3 text-[15px] font-semibold text-brand-ink disabled:opacity-60">{busy ? 'Adding' : 'Add member'}</button>
    </form>
  )
}

export default function Team() {
  const { profile } = useAuth()
  const online = useOnlineStatus()
  const isAdmin = profile?.role === 'admin'
  const [members, setMembers] = useState<Member[] | null>(null)
  const [tasks, setTasks] = useState<Task[]>([])
  const [payouts, setPayouts] = useState<Payout[]>([])
  const [error, setError] = useState('')
  const [adding, setAdding] = useState(false)

  const load = useCallback(async () => {
    try {
      setError('')
      const [m, t, p] = await Promise.all([listMembers(), listTasks(), isAdmin ? listPayouts() : Promise.resolve([])])
      setMembers(m)
      setTasks(t)
      setPayouts(p)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load the team.')
    }
  }, [isAdmin])

  useEffect(() => {
    if (online) void load()
  }, [online, load])

  const team = (members ?? []).filter((m) => m.role !== 'admin')

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold md:text-4xl">Team</h1>
          <p className="mt-1 text-mute">{members ? `${team.length} member${team.length === 1 ? '' : 's'}` : ' '}</p>
        </div>
        {isAdmin && (
          <button onClick={() => setAdding((v) => !v)} className="flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-[15px] font-semibold text-brand-ink">
            <Plus size={18} aria-hidden /> Add member
          </button>
        )}
      </div>

      {!online && <p className="mt-4 rounded-xl border border-signal px-4 py-3 text-sm text-signal">You are offline. The team page needs internet.</p>}
      {error && <p role="alert" className="mt-4 text-sm text-danger">{error}</p>}
      {adding && isAdmin && <div className="mt-5"><AddMember onDone={() => void load()} /></div>}

      {members && team.length === 0 && (
        <div className="mt-8 rounded-2xl border border-dashed border-line p-6">
          <p className="font-display text-lg font-semibold">No team members yet.</p>
          <p className="mt-1 text-sm text-mute">{isAdmin ? 'Use Add member to create a login for someone.' : 'The admin adds team members.'}</p>
        </div>
      )}

      <ul className="mt-6 divide-y divide-line border-y border-line">
        {team.map((m) => {
          const mine = tasks.filter((t) => t.member_id === m.id)
          const open = mine.filter((t) => t.status === 'assigned' || t.status === 'unverified').length
          const review = mine.filter((t) => t.status === 'submitted').length
          const pay = summarizePay(mine, payouts.filter((p) => p.member_id === m.id))
          return (
            <li key={m.id}>
              <Link to={`/team/${m.id}`} className="block py-4 hover:bg-panel">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-display text-lg font-semibold">
                      {m.full_name || m.email}
                      {!m.active && <span className="ml-2 rounded-full border border-danger px-2 py-0.5 text-xs font-semibold text-danger">Off</span>}
                    </p>
                    <p className="truncate text-sm text-mute">{m.role === 'manager' ? 'Manager' : 'Member'}, joined {fmtDate(m.joined_at)}</p>
                  </div>
                  {isAdmin && <span className={`shrink-0 text-sm font-semibold ${pay.balance > 0 ? 'text-signal' : 'text-mute'}`}>{pay.balance > 0 ? `${pkr(pay.balance)} owed` : 'Settled'}</span>}
                </div>
                <p className="mt-1 text-sm text-mute">
                  {open} to do{review > 0 && <span className="font-medium text-signal">, {review} to review</span>}
                </p>
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
