import { useRef, useState } from 'react'
import { Download, FileUp } from 'lucide-react'
import { parseCsv, downloadCsv } from '../lib/csv'
import { FIELDS, MAX_ROWS, analyze, existingPhoneKeys, guessMapping, importLeads, type Analysis, type Mapping } from '../lib/importLeads'
import { exportCalls, exportLeads, exportPayments, exportProjects } from '../lib/exportData'
import { inputCls } from './Field'
import type { Currency } from '../types'

export default function DataPanel() {
  const input = useRef<HTMLInputElement>(null)
  const [rows, setRows] = useState<string[][] | null>(null)
  const [mapping, setMapping] = useState<Mapping | null>(null)
  const [existing, setExisting] = useState<Set<string>>(new Set())
  const [currency, setCurrency] = useState<Currency>('USD')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const headers = rows?.[0] ?? []
  const body = rows?.slice(1) ?? []
  const analysis: Analysis | null = mapping ? analyze(body, mapping, existing) : null

  async function pick(file: File) {
    setMessage('')
    try {
      const parsed = parseCsv(await file.text())
      if (parsed.length < 2) throw new Error('The file has no rows. The first row must be the column names.')
      setRows(parsed)
      setMapping(guessMapping(parsed[0]))
      setExisting(await existingPhoneKeys())
    } catch (e) {
      setRows(null)
      setMapping(null)
      setMessage(e instanceof Error ? e.message : 'Could not read this file.')
    } finally {
      if (input.current) input.current.value = ''
    }
  }

  async function run() {
    if (!analysis) return
    setBusy(true)
    const n = await importLeads(analysis.good, currency)
    setBusy(false)
    setRows(null)
    setMapping(null)
    setMessage(`Imported ${n} lead${n === 1 ? '' : 's'}. They are saved here and sent to the server.`)
  }

  async function exportWith(fn: () => Promise<number>, noun: string) {
    const n = await fn()
    setMessage(n === 0 ? `There are no ${noun} to export yet.` : `Exported ${n} ${noun}. Check your Downloads folder.`)
  }

  function template() {
    downloadCsv('calldesk-leads-template.csv', [
      ['Business name', 'Business phone', 'Customer name', 'Customer phone', 'City', 'Address', 'Website', 'Notes', 'Expected payment'],
      ['Ahmed Traders', '0300 1234567', 'Ahmed Khan', '0311 7654321', 'Rawalpindi', 'Main Bazar', '', 'Found on Google Maps', '500'],
    ])
  }

  const btn = 'flex items-center gap-2 rounded-xl border border-line px-4 py-2.5 text-[15px] font-medium hover:bg-panel'
  const noMapped = mapping && (mapping.businessName < 0 || (mapping.businessPhone < 0 && mapping.customerPhone < 0))

  return (
    <section>
      <h2 className="text-xl font-semibold">Import and export</h2>

      <h3 className="mt-4 font-display text-lg font-semibold">Import leads from a spreadsheet</h3>
      <p className="mt-1 text-sm text-mute">
        In Excel, choose Save As, then CSV. The first row must be the column names. Leads whose phone number is already here are skipped.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button onClick={() => input.current?.click()} className={btn}><FileUp size={16} aria-hidden /> Choose CSV file</button>
        <button onClick={template} className={btn}><Download size={16} aria-hidden /> Sample file</button>
        <input ref={input} type="file" accept=".csv,text/csv" hidden onChange={(e) => e.target.files?.[0] && void pick(e.target.files[0])} />
      </div>

      {mapping && analysis && (
        <div className="mt-5 space-y-4 rounded-2xl border border-line bg-panel p-5">
          <p className="font-medium">{body.length} rows found{body.length > MAX_ROWS && `. Only the first ${MAX_ROWS} are used`}. Check that each column matches.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {FIELDS.map((f) => (
              <label key={f.key} className="block">
                <span className="mb-1 block text-sm font-medium">{f.label}</span>
                <select value={mapping[f.key]} onChange={(e) => setMapping({ ...mapping, [f.key]: Number(e.target.value) })} className={inputCls}>
                  <option value={-1}>Not in my file</option>
                  {headers.map((h, i) => <option key={i} value={i}>{h || `Column ${i + 1}`}</option>)}
                </select>
              </label>
            ))}
            <label className="block">
              <span className="mb-1 block text-sm font-medium">Currency for expected payment</span>
              <select value={currency} onChange={(e) => setCurrency(e.target.value as Currency)} className={inputCls}>
                <option value="USD">USD</option>
                <option value="PKR">PKR</option>
              </select>
            </label>
          </div>
          <div className="text-sm">
            <p className="font-semibold text-brand">{analysis.good.length} leads ready to import</p>
            {analysis.duplicates > 0 && <p className="text-mute">{analysis.duplicates} skipped: phone number already exists</p>}
            {analysis.missing > 0 && <p className="text-mute">{analysis.missing} skipped: no business name or phone number</p>}
            {noMapped && <p className="mt-1 text-danger">Choose a column for Business name and at least one phone number.</p>}
          </div>
          {analysis.good.length > 0 && (
            <ul className="divide-y divide-line border-y border-line text-sm">
              {analysis.good.slice(0, 3).map((c, i) => (
                <li key={i} className="py-2"><span className="font-medium">{c.businessName}</span> <span className="text-mute">{c.businessPhone || c.customerPhone}</span></li>
              ))}
            </ul>
          )}
          <div className="flex gap-3">
            <button onClick={() => void run()} disabled={busy || analysis.good.length === 0} className="rounded-xl bg-brand px-5 py-2.5 text-[15px] font-semibold text-brand-ink disabled:opacity-50">
              Import {analysis.good.length} leads
            </button>
            <button onClick={() => { setRows(null); setMapping(null) }} className={btn}>Cancel</button>
          </div>
        </div>
      )}

      <h3 className="mt-8 font-display text-lg font-semibold">Export to a spreadsheet</h3>
      <p className="mt-1 text-sm text-mute">Downloads a CSV file that opens in Excel or Google Sheets.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button onClick={() => void exportWith(exportLeads, 'leads')} className={btn}><Download size={16} aria-hidden /> Leads</button>
        <button onClick={() => void exportWith(exportCalls, 'calls')} className={btn}><Download size={16} aria-hidden /> Calls</button>
        <button onClick={() => void exportWith(exportProjects, 'projects')} className={btn}><Download size={16} aria-hidden /> Projects</button>
        <button onClick={() => void exportWith(exportPayments, 'payments')} className={btn}><Download size={16} aria-hidden /> Payments</button>
      </div>
      {message && <p role="status" className="mt-3 text-sm text-brand">{message}</p>}
    </section>
  )
}
