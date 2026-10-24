import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { FilePlus2 } from 'lucide-react'
import { db } from '../db'
import InvoiceRow from './InvoiceRow'
import { loadBusiness } from '../lib/business'
import { createInvoice } from '../lib/invoices'
import type { Lead, Payment, Project } from '../types'

export default function InvoiceSection({ project, lead, payments }: { project: Project; lead: Lead | null; payments: Payment[] }) {
  const [busy, setBusy] = useState(false)
  const data = useLiveQuery(async () => {
    const invoices = (await db.invoices.where('projectId').equals(project.id).toArray())
      .filter((i) => !i.deletedAt)
      .sort((a, b) => b.issuedAt - a.issuedAt)
    return { invoices, business: await loadBusiness() }
  }, [project.id])

  if (!data) return null
  const ready = data.business.businessName.trim().length > 0

  async function create() {
    setBusy(true)
    try {
      await createInvoice(project, lead, payments, data!.business)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">Invoices</h2>
        <button
          onClick={() => void create()}
          disabled={!ready || busy}
          className="flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-sm font-semibold text-brand-ink disabled:opacity-50"
        >
          <FilePlus2 size={15} aria-hidden /> Create invoice
        </button>
      </div>
      {!ready && (
        <p className="mt-2 text-sm text-signal">
          Add your business details first.{' '}
          <Link to="/settings" className="font-semibold underline">Open settings</Link>
        </p>
      )}
      <p className="mt-2 text-sm text-mute">
        An invoice shows the payments received up to now. Create a new one after more money arrives.
      </p>
      {data.invoices.length === 0 && <p className="mt-2 text-sm text-mute">No invoices yet.</p>}
      <ul className="mt-2 divide-y divide-line border-y border-line">
        {data.invoices.map((i) => (
          <InvoiceRow key={i.id} invoice={i} />
        ))}
      </ul>
    </section>
  )
}
