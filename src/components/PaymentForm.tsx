import { useState, type FormEvent } from 'react'
import { Field, inputCls } from './Field'
import { addPayment, type Money } from '../lib/projects'
import { dateInput, formatMoney, fromDateInput, round2 } from '../lib/format'
import { PAYMENT_KIND_LABEL, PAYMENT_METHOD_LABEL, type PaymentKind, type PaymentMethod, type Project } from '../types'

export default function PaymentForm({ project, money, hasPayments }: { project: Project; money: Money; hasPayments: boolean }) {
  const suggested = hasPayments ? money.balance : Math.min(money.advanceDue, project.price)
  const [amount, setAmount] = useState(suggested > 0 ? String(suggested) : '')
  const [kind, setKind] = useState<PaymentKind>(hasPayments ? 'final' : 'advance')
  const [method, setMethod] = useState<PaymentMethod>('bank')
  const [date, setDate] = useState(() => dateInput(Date.now()))
  const [note, setNote] = useState('')
  const [error, setError] = useState('')

  if (money.balance <= 0) {
    return (
      <div className="rounded-2xl border border-line bg-panel p-5">
        <h2 className="text-xl font-semibold">Record a payment</h2>
        <p className="mt-2 text-sm text-mute">This project is fully paid.</p>
      </div>
    )
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const value = round2(Number(amount))
    if (!amount.trim() || Number.isNaN(value) || value <= 0) return setError('Enter the amount received, like 100.')
    if (value > money.balance)
      return setError(`That is more than the balance of ${formatMoney(money.balance, project.currency)}. Check the amount.`)
    if (!date) return setError('Choose the payment date.')
    setError('')
    await addPayment(project, { amount: value, kind, method, paidAt: fromDateInput(date), note: note.trim() })
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-line bg-panel p-5">
      <h2 className="text-xl font-semibold">Record a payment</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={`Amount (${project.currency})`}>
          <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className={inputCls} />
        </Field>
        <Field label="Date received">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
        </Field>
        <Field label="Type">
          <select value={kind} onChange={(e) => setKind(e.target.value as PaymentKind)} className={inputCls}>
            {(Object.keys(PAYMENT_KIND_LABEL) as PaymentKind[]).map((k) => (
              <option key={k} value={k}>{PAYMENT_KIND_LABEL[k]}</option>
            ))}
          </select>
        </Field>
        <Field label="Paid by">
          <select value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)} className={inputCls}>
            {(Object.keys(PAYMENT_METHOD_LABEL) as PaymentMethod[]).map((k) => (
              <option key={k} value={k}>{PAYMENT_METHOD_LABEL[k]}</option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Note (optional)">
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Transaction ID or reference" className={inputCls} />
      </Field>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <button type="submit" className="w-full rounded-xl bg-brand px-4 py-3 text-[15px] font-semibold text-brand-ink sm:w-auto">
        Save payment
      </button>
    </form>
  )
}
