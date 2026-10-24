import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import InvoiceRow from '../components/InvoiceRow'
import { formatDate, formatMoney } from '../lib/format'
import { summarize } from '../lib/projects'
import { PAYMENT_KIND_LABEL, PAYMENT_METHOD_LABEL, type Currency } from '../types'

export default function Payments() {
  const data = useLiveQuery(async () => {
    const projects = (await db.projects.toArray()).filter((p) => !p.deletedAt)
    const live = new Set(projects.map((p) => p.id))
    const payments = (await db.payments.toArray()).filter((p) => !p.deletedAt && live.has(p.projectId)).sort((a, b) => b.paidAt - a.paidAt)
    const leads = new Map((await db.leads.bulkGet(projects.map((p) => p.leadId))).filter(Boolean).map((l) => [l!.id, l!]))
    const invoices = (await db.invoices.toArray()).filter((i) => !i.deletedAt && live.has(i.projectId)).sort((a, b) => b.issuedAt - a.issuedAt)
    return { projects, payments, leads, invoices }
  }, [])

  if (!data) return null
  const { projects, payments, leads, invoices } = data
  const byId = new Map(projects.map((p) => [p.id, p]))

  // Totals are kept per currency. Dollars and rupees are never added together.
  const totals = new Map<Currency, { contract: number; received: number; outstanding: number }>()
  for (const p of projects) {
    const t = totals.get(p.currency) ?? { contract: 0, received: 0, outstanding: 0 }
    const m = summarize(p, payments.filter((x) => x.projectId === p.id))
    t.contract += p.price
    t.received += m.paid
    t.outstanding += m.balance
    totals.set(p.currency, t)
  }

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl font-semibold md:text-4xl">Payments</h1>
      <p className="mt-1 text-mute">Money received from clients. Create invoices from a project page.</p>

      {projects.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-line p-6">
          <p className="font-display text-lg font-semibold">No payments yet.</p>
          <p className="mt-1 text-sm text-mute">
            Payments belong to projects. <Link to="/projects/new" className="font-medium text-brand">Create a project</Link> first.
          </p>
        </div>
      ) : (
        <>
          {[...totals.entries()].map(([cur, t]) => (
            <section key={cur} className="mt-8">
              <h2 className="text-xl font-semibold">{cur}</h2>
              <dl className="mt-2 grid grid-cols-3 divide-x divide-line border-y border-line">
                {[
                  ['Contract value', t.contract, ''],
                  ['Received', t.received, 'text-brand'],
                  ['Still owed', t.outstanding, t.outstanding > 0 ? 'text-signal' : ''],
                ].map(([label, value, cls]) => (
                  <div key={label as string} className="px-3 py-3 first:pl-0">
                    <dt className="text-xs text-mute">{label}</dt>
                    <dd className={`mt-1 font-display text-xl font-semibold ${cls}`}>{formatMoney(value as number, cur)}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}

          <section className="mt-10">
            <h2 className="text-xl font-semibold">All payments</h2>
            {payments.length === 0 && <p className="mt-2 text-sm text-mute">Nothing received yet.</p>}
            <ul className="mt-2 divide-y divide-line border-y border-line">
              {payments.map((p) => {
                const project = byId.get(p.projectId)
                return (
                  <li key={p.id}>
                    <Link to={`/projects/${p.projectId}`} className="flex items-start justify-between gap-3 py-3 hover:bg-panel">
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{project?.title}</span>
                        <span className="block truncate text-sm text-mute">
                          {leads.get(project?.leadId ?? '')?.businessName}, {formatDate(p.paidAt)}, {PAYMENT_METHOD_LABEL[p.method]}
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block font-semibold">{formatMoney(p.amount, p.currency)}</span>
                        <span className="block text-xs text-mute">{PAYMENT_KIND_LABEL[p.kind]}</span>
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </section>

          <section className="mt-10">
            <h2 className="text-xl font-semibold">Invoices</h2>
            {invoices.length === 0 && <p className="mt-2 text-sm text-mute">No invoices yet. Open a project and choose Create invoice.</p>}
            <ul className="mt-2 divide-y divide-line border-y border-line">
              {invoices.map((i) => (
                <InvoiceRow key={i.id} invoice={i} showProject />
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  )
}
