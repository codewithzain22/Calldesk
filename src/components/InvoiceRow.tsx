import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Download, MessageCircle, Trash2 } from 'lucide-react'
import { deleteInvoice } from '../lib/invoices'
import { downloadInvoice, sendInvoiceOnWhatsApp } from '../lib/invoicePdf'
import { formatDate, formatMoney } from '../lib/format'
import type { Invoice } from '../types'

export default function InvoiceRow({ invoice, showProject = false }: { invoice: Invoice; showProject?: boolean }) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const s = invoice.snapshot
  const cur = s.project.currency

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setMessage('')
    try {
      await action()
    } catch {
      setMessage('Could not make the PDF. Try again.')
    } finally {
      setBusy(false)
    }
  }

  async function whatsapp() {
    const result = await sendInvoiceOnWhatsApp(invoice)
    if (result === 'fallback')
      setMessage('PDF saved to your Downloads and WhatsApp opened. Attach the PDF in the chat.')
  }

  const btn =
    'flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-sm font-medium hover:bg-panel disabled:opacity-50'

  return (
    <li className="py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium">
            {invoice.number} <span className="font-normal text-mute">{formatDate(invoice.issuedAt)}</span>
          </p>
          <p className="truncate text-sm text-mute">
            {showProject && (
              <Link to={`/projects/${invoice.projectId}`} className="hover:text-ink">
                {s.project.title},{' '}
              </Link>
            )}
            Paid {formatMoney(s.paid, cur)} of {formatMoney(s.project.price, cur)}
          </p>
        </div>
        <span className={`shrink-0 text-sm font-semibold ${s.balance > 0 ? 'text-signal' : 'text-brand'}`}>
          {s.balance > 0 ? `${formatMoney(s.balance, cur)} due` : 'Paid'}
        </span>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button disabled={busy} onClick={() => void run(() => downloadInvoice(invoice))} className={btn}>
          <Download size={15} aria-hidden /> PDF
        </button>
        <button disabled={busy} onClick={() => void run(whatsapp)} className={`${btn} text-brand`}>
          <MessageCircle size={15} aria-hidden /> Send on WhatsApp
        </button>
        <button
          onClick={() => window.confirm(`Delete invoice ${invoice.number}?`) && void deleteInvoice(invoice.id)}
          aria-label="Delete invoice"
          className="ml-auto text-mute hover:text-danger"
        >
          <Trash2 size={16} />
        </button>
      </div>
      {message && <p className="mt-2 text-sm text-mute">{message}</p>}
    </li>
  )
}
