import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft } from 'lucide-react'
import { db } from '../db'
import { Field, inputCls } from '../components/Field'
import { dateInput, fromDateInput } from '../lib/format'
import { saveProject } from '../lib/projects'
import type { Currency, Lead, ProjectInput } from '../types'

interface FormState {
  leadId: string
  title: string
  price: string
  currency: Currency
  advancePercent: string
  deadline: string
  assignee: string
  domain: string
  notes: string
}

function Form({ leads, initial, id, status }: { leads: Lead[]; initial: FormState; id?: string; status: ProjectInput['status'] }) {
  const navigate = useNavigate()
  const [f, setF] = useState(initial)
  const [error, setError] = useState('')
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((prev) => ({ ...prev, [k]: v }))

  function pickLead(leadId: string) {
    const lead = leads.find((l) => l.id === leadId)
    setF((prev) => ({
      ...prev,
      leadId,
      title:
        prev.title || !lead
          ? prev.title
          : `${lead.websiteNeed === 'build_new' ? 'New website' : 'Website improvement'} for ${lead.businessName}`,
      price: prev.price || lead?.expectedAmount?.toString() || '',
      currency: prev.price || !lead ? prev.currency : lead.currency,
    }))
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const price = Number(f.price)
    const advance = Number(f.advancePercent)
    if (!f.leadId) return setError('Choose the lead this project is for.')
    if (!f.title.trim()) return setError('Enter a project title.')
    if (!f.price.trim() || Number.isNaN(price) || price <= 0) return setError('Enter the total price, like 500.')
    if (Number.isNaN(advance) || advance < 0 || advance > 100) return setError('The advance must be between 0 and 100 percent.')
    setError('')
    const input: ProjectInput = {
      leadId: f.leadId,
      title: f.title.trim(),
      price,
      currency: f.currency,
      advancePercent: advance,
      deadline: f.deadline ? fromDateInput(f.deadline, true) : undefined,
      status,
      assignee: f.assignee.trim(),
      domain: f.domain.trim(),
      notes: f.notes.trim(),
    }
    const savedId = await saveProject(input, id)
    navigate(`/projects/${savedId}`)
  }

  const back = id ? `/projects/${id}` : '/projects'
  return (
    <div className="mx-auto max-w-2xl">
      <Link to={back} className="inline-flex items-center gap-1.5 text-sm text-mute hover:text-ink">
        <ArrowLeft size={16} aria-hidden /> Back
      </Link>
      <h1 className="mt-3 text-3xl font-semibold md:text-4xl">{id ? 'Edit project' : 'New project'}</h1>
      <form onSubmit={submit} className="mt-6 space-y-5">
        <Field label="Lead">
          <select value={f.leadId} onChange={(e) => pickLead(e.target.value)} disabled={!!id} className={inputCls}>
            <option value="">Choose a lead</option>
            {leads.map((l) => (
              <option key={l.id} value={l.id}>{l.businessName}{l.customerName ? ` (${l.customerName})` : ''}</option>
            ))}
          </select>
        </Field>
        <Field label="Project title">
          <input value={f.title} onChange={(e) => set('title', e.target.value)} className={inputCls} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Total price">
            <input inputMode="decimal" value={f.price} onChange={(e) => set('price', e.target.value)} className={inputCls} />
          </Field>
          <Field label="Currency">
            <select value={f.currency} onChange={(e) => set('currency', e.target.value as Currency)} className={inputCls}>
              <option value="USD">USD</option>
              <option value="PKR">PKR</option>
            </select>
          </Field>
          <Field label="Advance (%)" hint="Security fee, part of the total.">
            <input inputMode="decimal" value={f.advancePercent} onChange={(e) => set('advancePercent', e.target.value)} className={inputCls} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Deadline">
            <input type="date" value={f.deadline} onChange={(e) => set('deadline', e.target.value)} className={inputCls} />
          </Field>
          <Field label="Assigned to" hint="Team members arrive in a later stage.">
            <input value={f.assignee} onChange={(e) => set('assignee', e.target.value)} className={inputCls} />
          </Field>
        </div>
        <Field label="Domain name (optional)" hint="Handed over to the client after full payment.">
          <input value={f.domain} onChange={(e) => set('domain', e.target.value)} placeholder="clientbusiness.com" className={inputCls} />
        </Field>
        <Field label="Notes">
          <textarea value={f.notes} onChange={(e) => set('notes', e.target.value)} rows={3} className={inputCls} />
        </Field>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <div className="flex gap-3">
          <button type="submit" className="rounded-xl bg-brand px-5 py-3 text-[15px] font-semibold text-brand-ink">
            {id ? 'Save changes' : 'Create project'}
          </button>
          <Link to={back} className="rounded-xl border border-line px-5 py-3 text-[15px] font-medium text-mute hover:text-ink">Cancel</Link>
        </div>
      </form>
    </div>
  )
}

export default function ProjectForm() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const data = useLiveQuery(async () => {
    const leads = (await db.leads.toArray()).filter((l) => !l.deletedAt).sort((a, b) => a.businessName.localeCompare(b.businessName))
    const project = id ? ((await db.projects.get(id)) ?? null) : null
    return { leads, project }
  }, [id])

  if (!data) return null
  const blank: FormState = { leadId: '', title: '', price: '', currency: 'USD', advancePercent: '20', deadline: '', assignee: 'Me', domain: '', notes: '' }

  if (id) {
    const p = data.project
    if (!p || p.deletedAt) return <p className="text-mute">This project no longer exists.</p>
    return (
      <Form
        key={id}
        leads={data.leads}
        id={id}
        status={p.status}
        initial={{
          leadId: p.leadId,
          title: p.title,
          price: String(p.price),
          currency: p.currency,
          advancePercent: String(p.advancePercent),
          deadline: p.deadline ? dateInput(p.deadline) : '',
          assignee: p.assignee,
          domain: p.domain,
          notes: p.notes,
        }}
      />
    )
  }

  // New project, optionally started from a lead page.
  const lead = data.leads.find((l) => l.id === params.get('lead'))
  const initial: FormState = lead
    ? {
        ...blank,
        leadId: lead.id,
        title: `${lead.websiteNeed === 'build_new' ? 'New website' : 'Website improvement'} for ${lead.businessName}`,
        price: lead.expectedAmount?.toString() ?? '',
        currency: lead.currency,
      }
    : blank
  return <Form key={lead?.id ?? 'blank'} leads={data.leads} initial={initial} status="not_started" />
}
