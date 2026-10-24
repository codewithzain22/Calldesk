import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft } from 'lucide-react'
import { db } from '../db'
import { Field, inputCls } from '../components/Field'
import { saveLead } from '../lib/leads'
import { STAGES, WEBSITE_NEED_LABEL, type Currency, type LeadInput, type Stage, type WebsiteNeed } from '../types'

const empty: LeadInput = {
  customerName: '',
  customerPhone: '',
  businessName: '',
  businessPhone: '',
  websiteNeed: 'build_new',
  websiteUrl: '',
  address: '',
  city: '',
  notes: '',
  expectedAmount: undefined,
  currency: 'USD',
  stage: 'new',
}

function Form({ initial, id }: { initial: LeadInput; id?: string }) {
  const navigate = useNavigate()
  const [f, setF] = useState<LeadInput>(initial)
  const [amount, setAmount] = useState(initial.expectedAmount?.toString() ?? '')
  const [error, setError] = useState('')

  const set = <K extends keyof LeadInput>(key: K, value: LeadInput[K]) => setF((prev) => ({ ...prev, [key]: value }))

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!f.businessName.trim()) return setError('Enter the business name.')
    if (!f.customerPhone.trim() && !f.businessPhone.trim()) return setError('Enter at least one phone number.')
    const expectedAmount = amount.trim() ? Number(amount) : undefined
    if (expectedAmount !== undefined && (Number.isNaN(expectedAmount) || expectedAmount < 0))
      return setError('The expected payment must be a number, like 500.')
    setError('')
    const trimmed = Object.fromEntries(
      Object.entries(f).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]),
    ) as LeadInput
    const savedId = await saveLead({ ...trimmed, expectedAmount }, id)
    navigate(`/leads/${savedId}`)
  }

  return (
    <div className="mx-auto max-w-2xl">
      <Link to={id ? `/leads/${id}` : '/leads'} className="inline-flex items-center gap-1.5 text-sm text-mute hover:text-ink">
        <ArrowLeft size={16} aria-hidden /> Back
      </Link>
      <h1 className="mt-3 text-3xl font-semibold md:text-4xl">{id ? 'Edit lead' : 'Add lead'}</h1>

      <form onSubmit={submit} className="mt-6 space-y-6">
        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Business</h2>
          <Field label="Business name">
            <input value={f.businessName} onChange={(e) => set('businessName', e.target.value)} className={inputCls} autoFocus />
          </Field>
          <Field label="Business phone">
            <input type="tel" value={f.businessPhone} onChange={(e) => set('businessPhone', e.target.value)} placeholder="0300 1234567" className={inputCls} />
          </Field>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Customer</h2>
          <Field label="Customer name">
            <input value={f.customerName} onChange={(e) => set('customerName', e.target.value)} className={inputCls} />
          </Field>
          <Field label="Customer phone">
            <input type="tel" value={f.customerPhone} onChange={(e) => set('customerPhone', e.target.value)} placeholder="0300 1234567" className={inputCls} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="City">
              <input value={f.city} onChange={(e) => set('city', e.target.value)} className={inputCls} />
            </Field>
            <Field label="Address">
              <input value={f.address} onChange={(e) => set('address', e.target.value)} className={inputCls} />
            </Field>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Website</h2>
          <div className="flex flex-col gap-2 sm:flex-row">
            {(Object.keys(WEBSITE_NEED_LABEL) as WebsiteNeed[]).map((k) => (
              <button
                type="button"
                key={k}
                onClick={() => set('websiteNeed', k)}
                aria-pressed={f.websiteNeed === k}
                className={`rounded-xl border px-4 py-2.5 text-left text-[15px] font-medium ${
                  f.websiteNeed === k ? 'border-brand bg-brand text-brand-ink' : 'border-line text-mute hover:text-ink'
                }`}
              >
                {WEBSITE_NEED_LABEL[k]}
              </button>
            ))}
          </div>
          {f.websiteNeed === 'improve_existing' && (
            <Field label="Their website address">
              <input value={f.websiteUrl} onChange={(e) => set('websiteUrl', e.target.value)} placeholder="example.com" className={inputCls} />
            </Field>
          )}
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Deal</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Stage">
              <select value={f.stage} onChange={(e) => set('stage', e.target.value as Stage)} className={inputCls}>
                {STAGES.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
            </Field>
            <Field label="Expected payment" hint="Optional. What they would pay if the project goes ahead.">
              <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="500" className={inputCls} />
            </Field>
            <Field label="Currency">
              <select value={f.currency} onChange={(e) => set('currency', e.target.value as Currency)} className={inputCls}>
                <option value="USD">USD</option>
                <option value="PKR">PKR</option>
              </select>
            </Field>
          </div>
          <Field label="Notes">
            <textarea value={f.notes} onChange={(e) => set('notes', e.target.value)} rows={3} className={inputCls} />
          </Field>
        </section>

        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <div className="flex gap-3">
          <button type="submit" className="rounded-xl bg-brand px-5 py-3 text-[15px] font-semibold text-brand-ink">
            {id ? 'Save changes' : 'Save lead'}
          </button>
          <Link to={id ? `/leads/${id}` : '/leads'} className="rounded-xl border border-line px-5 py-3 text-[15px] font-medium text-mute hover:text-ink">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  )
}

export default function LeadForm() {
  const { id } = useParams()
  const lead = useLiveQuery(async () => (id ? ((await db.leads.get(id)) ?? null) : null), [id])

  if (!id) return <Form initial={empty} />
  if (lead === undefined) return null
  if (lead === null || lead.deletedAt) return <p className="text-mute">This lead no longer exists.</p>
  const { id: _id, createdAt: _c, updatedAt: _u, deletedAt: _d, ...initial } = lead
  return <Form key={id} initial={initial} id={id} />
}
