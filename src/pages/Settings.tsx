import { useEffect, useState, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Field, inputCls } from '../components/Field'
import AccountSync from '../components/AccountSync'
import BackupPanel from '../components/BackupPanel'
import DataPanel from '../components/DataPanel'
import SecurityCheck from '../components/SecurityCheck'
import { useAuth } from '../auth/AuthContext'
import { loadBusiness, saveBusiness } from '../lib/business'
import type { BusinessProfile } from '../types'

function Form({ initial }: { initial: BusinessProfile }) {
  const [f, setF] = useState(initial)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  const set = <K extends keyof BusinessProfile>(k: K, v: string) => {
    setSaved(false)
    setF((prev) => ({ ...prev, [k]: v }))
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!f.businessName.trim()) return setError('Enter your business name. It prints at the top of invoices.')
    setError('')
    await saveBusiness(Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim()])) as unknown as BusinessProfile)
    setSaved(true)
  }

  return (
    <form onSubmit={submit} className="mt-6 space-y-5">
      <h2 className="text-xl font-semibold">Your business</h2>
      <p className="-mt-3 text-sm text-mute">This appears in the From section of every invoice.</p>
      <Field label="Business name">
        <input value={f.businessName} onChange={(e) => set('businessName', e.target.value)} className={inputCls} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Your name">
          <input value={f.ownerName} onChange={(e) => set('ownerName', e.target.value)} className={inputCls} />
        </Field>
        <Field label="Phone">
          <input type="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} className={inputCls} />
        </Field>
        <Field label="Email">
          <input type="email" value={f.email} onChange={(e) => set('email', e.target.value)} className={inputCls} />
        </Field>
        <Field label="Website">
          <input value={f.website} onChange={(e) => set('website', e.target.value)} className={inputCls} />
        </Field>
      </div>
      <Field label="Address">
        <input value={f.address} onChange={(e) => set('address', e.target.value)} className={inputCls} />
      </Field>
      <Field label="How clients should pay" hint="Printed on invoices that still have a balance. Add bank, JazzCash or Easypaisa details.">
        <textarea value={f.paymentInstructions} onChange={(e) => set('paymentInstructions', e.target.value)} rows={4} className={inputCls} />
      </Field>
      <Field label="Footer message">
        <input value={f.footerNote} onChange={(e) => set('footerNote', e.target.value)} className={inputCls} />
      </Field>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <div className="flex items-center gap-4">
        <button type="submit" className="rounded-xl bg-brand px-5 py-3 text-[15px] font-semibold text-brand-ink">Save</button>
        {saved && <span role="status" className="text-sm font-medium text-brand">Saved</span>}
      </div>
    </form>
  )
}

export default function Settings() {
  const business = useLiveQuery(loadBusiness, [])
  const { profile } = useAuth()
  // Links like /settings#backup jump to that section.
  useEffect(() => {
    const id = window.location.hash.slice(1)
    if (id) setTimeout(() => document.getElementById(id)?.scrollIntoView(), 150)
  }, [business])
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-3xl font-semibold md:text-4xl">Settings</h1>
      <div className="mt-6">
        <AccountSync />
      </div>
      <div id="data" className="mt-10 border-t border-line pt-8">
        <DataPanel />
      </div>
      <div id="backup" className="mt-10 border-t border-line pt-8">
        {profile && <BackupPanel />}
      </div>
      <div className="mt-10 border-t border-line pt-8">
        <SecurityCheck />
      </div>
      <div className="mt-10 border-t border-line pt-2">
        {business && <Form initial={business} />}
      </div>
    </div>
  )
}
