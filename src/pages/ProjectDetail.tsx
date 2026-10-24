import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, PencilLine, Trash2 } from 'lucide-react'
import { db } from '../db'
import PaymentForm from '../components/PaymentForm'
import InvoiceSection from '../components/InvoiceSection'
import { inputCls } from '../components/Field'
import { formatDate, formatMoney } from '../lib/format'
import { deletePayment, deleteProject, setProjectStatus, summarize } from '../lib/projects'
import { PAYMENT_KIND_LABEL, PAYMENT_METHOD_LABEL, PROJECT_STATUSES, type ProjectStatus } from '../types'

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[8rem_1fr] gap-3 py-2.5">
      <dt className="text-sm text-mute">{label}</dt>
      <dd className="min-w-0 break-words text-[15px]">{children}</dd>
    </div>
  )
}

export default function ProjectDetail() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [statusError, setStatusError] = useState('')
  const data = useLiveQuery(async () => {
    const project = (await db.projects.get(id)) ?? null
    const payments = (await db.payments.where('projectId').equals(id).toArray())
      .filter((p) => !p.deletedAt)
      .sort((a, b) => b.paidAt - a.paidAt)
    const lead = project ? ((await db.leads.get(project.leadId)) ?? null) : null
    return { project, payments, lead }
  }, [id])

  if (!data) return null
  const { project, payments, lead } = data
  if (!project || project.deletedAt)
    return (
      <div className="mx-auto max-w-2xl">
        <p className="text-mute">This project no longer exists.</p>
        <Link to="/projects" className="mt-3 inline-block font-medium text-brand">Back to projects</Link>
      </div>
    )

  const m = summarize(project, payments)
  const pct = project.price > 0 ? Math.min(100, (m.paid / project.price) * 100) : 0
  const cur = project.currency

  async function changeStatus(status: ProjectStatus) {
    try {
      setStatusError('')
      await setProjectStatus(project!, status)
    } catch (e) {
      setStatusError(e instanceof Error ? e.message : 'Could not change the status.')
    }
  }

  async function remove() {
    if (!window.confirm(`Delete "${project!.title}" and its payments?`)) return
    await deleteProject(id)
    navigate('/projects')
  }

  return (
    <div className="mx-auto max-w-5xl">
      <Link to="/projects" className="inline-flex items-center gap-1.5 text-sm text-mute hover:text-ink">
        <ArrowLeft size={16} aria-hidden /> Projects
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="break-words text-3xl font-semibold md:text-4xl">{project.title}</h1>
          {lead && (
            <Link to={`/leads/${lead.id}`} className="mt-1 inline-block text-mute hover:text-ink">
              {lead.businessName}
              {lead.customerName && `, ${lead.customerName}`}
            </Link>
          )}
        </div>
        <select
          value={project.status}
          onChange={(e) => void changeStatus(e.target.value as ProjectStatus)}
          aria-label="Project status"
          className={`${inputCls} w-auto font-medium`}
        >
          {PROJECT_STATUSES.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>
      </div>
      {statusError && <p role="alert" className="mt-3 rounded-xl border border-danger px-4 py-3 text-sm text-danger">{statusError}</p>}
      {project.status === 'completed' && m.balance > 0 && !statusError && (
        <p className="mt-3 rounded-xl border border-signal px-4 py-3 text-sm text-signal">
          Work is done. Collect the balance of {formatMoney(m.balance, cur)} before delivering the website.
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <Link to={`/projects/${id}/edit`} className="flex items-center gap-2 rounded-xl border border-line px-4 py-2.5 text-[15px] font-medium hover:bg-panel">
          <PencilLine size={17} aria-hidden /> Edit
        </Link>
        <button onClick={remove} className="flex items-center gap-2 rounded-xl border border-line px-4 py-2.5 text-[15px] font-medium text-danger hover:bg-panel">
          <Trash2 size={17} aria-hidden /> Delete
        </button>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_1.1fr]">
        <div className="space-y-8">
          <section>
            <h2 className="text-xl font-semibold">Money</h2>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-line" aria-hidden>
              <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
            </div>
            <dl className="mt-3 divide-y divide-line border-y border-line">
              <Row label="Total price">{formatMoney(project.price, cur)}</Row>
              <Row label={`Advance (${project.advancePercent}%)`}>
                {formatMoney(m.advanceDue, cur)}{' '}
                <span className={m.advancePaid ? 'font-medium text-brand' : 'font-medium text-signal'}>
                  {m.advancePaid ? 'Received' : 'Not received'}
                </span>
              </Row>
              <Row label="Paid so far">{formatMoney(m.paid, cur)}</Row>
              <Row label="Balance due">
                <span className={m.balance > 0 ? 'font-semibold' : 'font-semibold text-brand'}>
                  {m.balance > 0 ? formatMoney(m.balance, cur) : 'Fully paid'}
                </span>
              </Row>
            </dl>
          </section>

          <section>
            <h2 className="text-xl font-semibold">Details</h2>
            <dl className="mt-2 divide-y divide-line border-y border-line">
              <Row label="Deadline">{project.deadline ? formatDate(project.deadline) : <span className="text-mute">Not set</span>}</Row>
              <Row label="Assigned to">{project.assignee || <span className="text-mute">Nobody</span>}</Row>
              <Row label="Domain">{project.domain || <span className="text-mute">Not set</span>}</Row>
              {project.notes && <Row label="Notes">{project.notes}</Row>}
            </dl>
          </section>

          <section>
            <h2 className="text-xl font-semibold">Payments received</h2>
            {payments.length === 0 && <p className="mt-2 text-sm text-mute">No payments yet.</p>}
            <ul className="mt-2 divide-y divide-line border-y border-line">
              {payments.map((p) => (
                <li key={p.id} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="font-medium">
                      {formatMoney(p.amount, p.currency)} <span className="font-normal text-mute">{PAYMENT_KIND_LABEL[p.kind]}</span>
                    </p>
                    <p className="text-sm text-mute">
                      {formatDate(p.paidAt)}, {PAYMENT_METHOD_LABEL[p.method]}
                      {p.note && `, ${p.note}`}
                    </p>
                  </div>
                  <button
                    onClick={() => window.confirm('Delete this payment record?') && void deletePayment(p.id)}
                    aria-label="Delete payment"
                    className="shrink-0 text-mute hover:text-danger"
                  >
                    <Trash2 size={16} />
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <InvoiceSection project={project} lead={lead} payments={payments} />
        </div>

        <div>
          <PaymentForm key={`${payments.length}-${m.paid}`} project={project} money={m} hasPayments={payments.length > 0} />
        </div>
      </div>
    </div>
  )
}
