import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, Check, MessageCircle, Trash2, X } from 'lucide-react'
import { db } from '../db'
import { useAuth } from '../auth/AuthContext'
import { Field, inputCls } from '../components/Field'
import { useOnlineStatus } from '../hooks/useOnlineStatus'
import { formatDate, whatsappLink } from '../lib/format'
import {
  adminFunction, assignTask, deletePayout, deleteTask, listMembers, listPayouts, listTasks,
  randomPassword, recordPayout, reviewTask, setMemberActive, updateMember,
} from '../team/api'
import { summarizePay } from '../team/pay'
import { TaskBadge, fmtDate, pkr } from '../team/ui'
import type { Member, Payout, Task } from '../team/types'

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[8rem_1fr] gap-3 py-2.5">
      <dt className="text-sm text-mute">{label}</dt>
      <dd className="min-w-0 break-words text-[15px]">{children}</dd>
    </div>
  )
}

function AssignForm({ member, onDone }: { member: Member; onDone: () => void }) {
  const projects = useLiveQuery(async () => (await db.projects.toArray()).filter((p) => !p.deletedAt), [])
  const [title, setTitle] = useState('')
  const [details, setDetails] = useState('')
  const [deadline, setDeadline] = useState('')
  const [pay, setPay] = useState('')
  const [projectId, setProjectId] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState<null | { title: string; deadline: string; pay: number; details: string }>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const amount = pay.trim() ? Number(pay) : 0
    if (!title.trim()) return setError('Enter what the work is.')
    if (Number.isNaN(amount) || amount < 0) return setError('Enter the pay as a number, like 3000.')
    setBusy(true)
    setError('')
    try {
      await assignTask({
        member_id: member.id,
        project_id: projectId || null,
        title: title.trim(),
        details: details.trim(),
        deadline: deadline ? new Date(`${deadline}T23:59:59`).toISOString() : null,
        pay_amount: amount,
      })
      setSent({ title: title.trim(), deadline, pay: amount, details: details.trim() })
      setTitle(''); setDetails(''); setDeadline(''); setPay(''); setProjectId('')
      onDone()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not assign the work.')
    } finally {
      setBusy(false)
    }
  }

  const message = sent
    ? [
        `New work for you: ${sent.title}`,
        sent.deadline ? `Deadline: ${fmtDate(sent.deadline)}` : '',
        `Pay: ${pkr(sent.pay)}`,
        sent.details ? `Details: ${sent.details}` : '',
        'Open CallDesk to see it. When it is done, send the work to me on WhatsApp and tap Mark as submitted.',
      ].filter(Boolean).join('\n')
    : ''

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-line bg-panel p-5">
      <h2 className="text-xl font-semibold">Assign work</h2>
      <Field label="What is the work?"><input value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} /></Field>
      <Field label="Details"><textarea value={details} onChange={(e) => setDetails(e.target.value)} rows={3} placeholder="What to build, links, files, rules" className={inputCls} /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Deadline"><input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} className={inputCls} /></Field>
        <Field label="Pay for this work (PKR)"><input inputMode="decimal" value={pay} onChange={(e) => setPay(e.target.value)} className={inputCls} /></Field>
      </div>
      <Field label="Project (optional)">
        <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className={inputCls}>
          <option value="">Not linked</option>
          {projects?.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
        </select>
      </Field>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <button type="submit" disabled={busy} className="rounded-xl bg-brand px-5 py-3 text-[15px] font-semibold text-brand-ink disabled:opacity-60">{busy ? 'Assigning' : 'Assign work'}</button>
      {sent && (
        <div className="rounded-xl border border-brand p-3 text-sm">
          <p className="font-medium">Assigned. The member will see it in CallDesk.</p>
          <a href={member.phone ? whatsappLink(member.phone, message) : `https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-2 font-semibold text-brand">
            <MessageCircle size={15} aria-hidden /> Tell them on WhatsApp
          </a>
        </div>
      )}
    </form>
  )
}

function TaskItem({ task, reload }: { task: Task; reload: () => void }) {
  const [error, setError] = useState('')
  async function review(status: 'verified' | 'unverified') {
    const note = window.prompt(status === 'verified' ? 'Note for the member (optional)' : 'What needs fixing?') ?? null
    if (note === null) return
    try {
      await reviewTask(task.id, status, note.trim())
      reload()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save.')
    }
  }
  async function remove() {
    if (!window.confirm(`Remove "${task.title}"?`)) return
    try {
      await deleteTask(task.id)
      reload()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not remove.')
    }
  }
  const btn = 'flex items-center gap-1 rounded-lg border border-line px-2.5 py-1 text-sm font-medium hover:bg-panel'
  return (
    <li className="py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="break-words font-medium">{task.title}</p>
          <p className="text-sm text-mute">
            {pkr(task.pay_amount)}
            {task.deadline && `, due ${fmtDate(task.deadline)}`}
          </p>
        </div>
        <TaskBadge status={task.status} />
      </div>
      {task.details && <p className="mt-1.5 break-words text-sm text-mute">{task.details}</p>}
      {task.admin_note && <p className="mt-1.5 break-words text-sm"><span className="text-mute">Your note: </span>{task.admin_note}</p>}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button onClick={() => void review('verified')} className={`${btn} text-brand`}><Check size={14} aria-hidden /> Verified</button>
        <button onClick={() => void review('unverified')} className={`${btn} text-danger`}><X size={14} aria-hidden /> Unverified</button>
        {task.status !== 'verified' && (
          <button onClick={() => void remove()} aria-label="Remove task" className="ml-auto text-mute hover:text-danger"><Trash2 size={16} /></button>
        )}
      </div>
      {error && <p role="alert" className="mt-1 text-sm text-danger">{error}</p>}
    </li>
  )
}

function PayoutForm({ member, balance, onDone }: { member: Member; balance: number; onDone: () => void }) {
  const [amount, setAmount] = useState(balance > 0 ? String(balance) : '')
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [method, setMethod] = useState('Bank transfer')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const value = Number(amount)
    if (!amount.trim() || Number.isNaN(value) || value <= 0) return setError('Enter the amount you paid.')
    setBusy(true)
    setError('')
    try {
      await recordPayout({ member_id: member.id, amount: value, paid_at: new Date(`${date}T12:00:00`).toISOString(), method, note: note.trim() })
      setNote('')
      onDone()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-2xl border border-line bg-panel p-5">
      <h3 className="font-display text-lg font-semibold">Record a payment to {member.full_name || 'member'}</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Amount (PKR)"><input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className={inputCls} /></Field>
        <Field label="Date paid"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} /></Field>
        <Field label="Paid by">
          <select value={method} onChange={(e) => setMethod(e.target.value)} className={inputCls}>
            {['Bank transfer', 'JazzCash', 'Easypaisa', 'Cash', 'Other'].map((m) => <option key={m}>{m}</option>)}
          </select>
        </Field>
        <Field label="Note"><input value={note} onChange={(e) => setNote(e.target.value)} className={inputCls} /></Field>
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <button type="submit" disabled={busy} className="rounded-xl bg-brand px-5 py-2.5 text-[15px] font-semibold text-brand-ink disabled:opacity-60">Save payment</button>
    </form>
  )
}

export default function TeamMember() {
  const { id = '' } = useParams()
  const { profile } = useAuth()
  const online = useOnlineStatus()
  const isAdmin = profile?.role === 'admin'
  const [member, setMember] = useState<Member | null | undefined>(undefined)
  const [tasks, setTasks] = useState<Task[]>([])
  const [payouts, setPayouts] = useState<Payout[]>([])
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(false)
  const [edit, setEdit] = useState({ full_name: '', phone: '', joined_at: '', role: 'member' })

  const load = useCallback(async () => {
    try {
      setError('')
      const [members, t, p] = await Promise.all([listMembers(), listTasks(id), isAdmin ? listPayouts(id) : Promise.resolve([])])
      const m = members.find((x) => x.id === id) ?? null
      setMember(m)
      setTasks(t)
      setPayouts(p)
      if (m) setEdit({ full_name: m.full_name, phone: m.phone, joined_at: m.joined_at.slice(0, 10), role: m.role })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load.')
    }
  }, [id, isAdmin])

  useEffect(() => {
    if (online) void load()
  }, [online, load])

  async function run(fn: () => Promise<unknown>) {
    try {
      setError('')
      await fn()
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.')
    }
  }

  if (!online && member === undefined) return <p className="text-mute">This page needs internet.</p>
  if (member === undefined) return error ? <p role="alert" className="text-danger">{error}</p> : null
  if (member === null) return <div><p className="text-mute">Member not found.</p><Link to="/team" className="font-medium text-brand">Back to team</Link></div>

  const pay = summarizePay(tasks, payouts)
  const open = tasks.filter((t) => t.status !== 'verified')
  const done = tasks.filter((t) => t.status === 'verified')

  return (
    <div className="mx-auto max-w-5xl">
      <Link to="/team" className="inline-flex items-center gap-1.5 text-sm text-mute hover:text-ink"><ArrowLeft size={16} aria-hidden /> Team</Link>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="break-words text-3xl font-semibold md:text-4xl">{member.full_name || member.email}</h1>
          <p className="mt-1 text-mute">{member.role === 'manager' ? 'Manager' : 'Member'}, joined {fmtDate(member.joined_at)}{!member.active && ', account is off'}</p>
        </div>
      </div>
      {error && <p role="alert" className="mt-3 rounded-xl border border-danger px-4 py-3 text-sm text-danger">{error}</p>}
      {!online && <p className="mt-3 text-sm text-signal">You are offline. Changes here need internet.</p>}

      {isAdmin && (
        <div className="mt-4 flex flex-wrap gap-2">
          <button onClick={() => setEditing((v) => !v)} className="rounded-xl border border-line px-4 py-2.5 text-[15px] font-medium hover:bg-panel">Edit details</button>
          <button
            onClick={() => window.confirm(member.active ? 'Turn this account off? They are signed out at once.' : 'Turn this account back on?') && void run(() => setMemberActive(id, !member.active))}
            className={`rounded-xl border border-line px-4 py-2.5 text-[15px] font-medium hover:bg-panel ${member.active ? 'text-danger' : 'text-brand'}`}
          >
            {member.active ? 'Turn account off' : 'Turn account on'}
          </button>
          <button
            onClick={() => {
              const pw = window.prompt('New password for this member (at least 8 characters):', randomPassword())
              if (pw) void run(async () => {
                await adminFunction({ action: 'reset_password', id, password: pw })
                window.alert(`Password changed. Send it to them privately:\n${pw}`)
              })
            }}
            className="rounded-xl border border-line px-4 py-2.5 text-[15px] font-medium hover:bg-panel"
          >
            Reset password
          </button>
        </div>
      )}

      {editing && isAdmin && (
        <form
          onSubmit={(e) => { e.preventDefault(); void run(async () => { await updateMember(id, { full_name: edit.full_name.trim(), phone: edit.phone.trim(), joined_at: new Date(`${edit.joined_at}T12:00:00`).toISOString(), role: member.role === 'admin' ? null : (edit.role as 'member' | 'manager') }); setEditing(false) }) }}
          className="mt-4 grid gap-4 rounded-2xl border border-line bg-panel p-5 sm:grid-cols-2"
        >
          <Field label="Name"><input value={edit.full_name} onChange={(e) => setEdit({ ...edit, full_name: e.target.value })} className={inputCls} /></Field>
          <Field label="WhatsApp number"><input value={edit.phone} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} className={inputCls} /></Field>
          <Field label="Joined on"><input type="date" value={edit.joined_at} onChange={(e) => setEdit({ ...edit, joined_at: e.target.value })} className={inputCls} /></Field>
          <Field label="Role">
            <select value={edit.role} onChange={(e) => setEdit({ ...edit, role: e.target.value })} className={inputCls}>
              <option value="member">Member</option>
              <option value="manager">Manager</option>
            </select>
          </Field>
          <div className="sm:col-span-2"><button type="submit" className="rounded-xl bg-brand px-5 py-2.5 text-[15px] font-semibold text-brand-ink">Save</button></div>
        </form>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_1fr]">
        <div className="space-y-8">
          <section>
            <h2 className="text-xl font-semibold">Contact</h2>
            <dl className="mt-2 divide-y divide-line border-y border-line">
              <Row label="Email">{member.email}</Row>
              <Row label="WhatsApp">{member.phone ? <a className="text-brand" href={whatsappLink(member.phone)} target="_blank" rel="noreferrer">{member.phone}</a> : <span className="text-mute">Not set</span>}</Row>
            </dl>
          </section>

          {isAdmin && (
            <section>
              <h2 className="text-xl font-semibold">Pay</h2>
              <dl className="mt-2 divide-y divide-line border-y border-line">
                <Row label="This month earned">{pkr(pay.monthEarned)}</Row>
                <Row label="This month paid">{pkr(pay.monthPaid)}</Row>
                <Row label="Earned since joining">{pkr(pay.totalEarned)}</Row>
                <Row label="Paid since joining">{pkr(pay.totalPaid)}</Row>
                <Row label="Owed now"><span className={`font-semibold ${pay.balance > 0 ? 'text-signal' : ''}`}>{pkr(pay.balance)}</span></Row>
              </dl>
              <p className="mt-2 text-xs text-mute">Only Verified work earns pay, counted in the month it was verified.</p>
              <h3 className="mt-5 font-display text-lg font-semibold">Month by month</h3>
              <ul className="mt-1 divide-y divide-line border-y border-line text-sm">
                {pay.months.map((m) => (
                  <li key={m.key} className="flex justify-between gap-3 py-2"><span>{m.label}</span><span className="text-mute">Earned {pkr(m.earned)}, paid {pkr(m.paid)}</span></li>
                ))}
              </ul>
              <h3 className="mt-5 font-display text-lg font-semibold">Payments made</h3>
              {payouts.length === 0 && <p className="mt-1 text-sm text-mute">None yet.</p>}
              <ul className="mt-1 divide-y divide-line border-y border-line">
                {payouts.map((p) => (
                  <li key={p.id} className="flex items-start justify-between gap-3 py-2.5">
                    <div className="min-w-0 text-sm"><p className="font-medium">{pkr(p.amount)}</p><p className="text-mute">{fmtDate(p.paid_at)}, {p.method}{p.note && `, ${p.note}`}</p></div>
                    <button onClick={() => window.confirm('Delete this payment record?') && void run(() => deletePayout(p.id))} aria-label="Delete payment" className="text-mute hover:text-danger"><Trash2 size={16} /></button>
                  </li>
                ))}
              </ul>
              <div className="mt-4"><PayoutForm key={payouts.length} member={member} balance={pay.balance} onDone={() => void load()} /></div>
            </section>
          )}
        </div>

        <div className="space-y-8">
          <AssignForm member={member} onDone={() => void load()} />
          <section>
            <h2 className="text-xl font-semibold">Work in progress</h2>
            {open.length === 0 && <p className="mt-2 text-sm text-mute">Nothing open.</p>}
            <ul className="mt-2 divide-y divide-line border-y border-line">{open.map((t) => <TaskItem key={t.id} task={t} reload={() => void load()} />)}</ul>
          </section>
          <section>
            <h2 className="text-xl font-semibold">Verified work</h2>
            {done.length === 0 && <p className="mt-2 text-sm text-mute">Nothing verified yet.</p>}
            <ul className="mt-2 divide-y divide-line border-y border-line">{done.map((t) => <TaskItem key={t.id} task={t} reload={() => void load()} />)}</ul>
          </section>
        </div>
      </div>
    </div>
  )
}
