import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, Search } from 'lucide-react'
import { db } from '../db'
import { OutcomeBadge, StageBadge } from '../components/Badges'
import { inputCls } from '../components/Field'
import { formatDateTime } from '../lib/format'
import { STAGES, type Call, type Lead, type Stage } from '../types'

export default function Leads() {
  const [query, setQuery] = useState('')
  const [stage, setStage] = useState<Stage | 'all'>('all')

  const data = useLiveQuery(async () => {
    const leads = (await db.leads.orderBy('updatedAt').reverse().toArray()).filter((l) => !l.deletedAt)
    const calls = (await db.calls.toArray()).filter((c) => !c.deletedAt)
    return { leads, calls }
  }, [])

  const byLead = useMemo(() => {
    const map = new Map<string, { last?: Call; next?: Call }>()
    for (const c of data?.calls ?? []) {
      const entry = map.get(c.leadId) ?? {}
      if (!entry.last || c.calledAt > entry.last.calledAt) entry.last = c
      if (c.followUpAt && !c.followUpDone && (!entry.next || c.followUpAt < (entry.next.followUpAt ?? 0))) entry.next = c
      map.set(c.leadId, entry)
    }
    return map
  }, [data])

  const shown: Lead[] = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (data?.leads ?? []).filter((l) => {
      if (stage !== 'all' && l.stage !== stage) return false
      if (!q) return true
      return [l.customerName, l.businessName, l.customerPhone, l.businessPhone, l.city]
        .join(' ')
        .toLowerCase()
        .includes(q)
    })
  }, [data, query, stage])

  const total = data?.leads.length ?? 0

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold md:text-4xl">Leads</h1>
          <p className="mt-1 text-mute">
            {total === 1 ? '1 lead' : `${total} leads`}
            {' '}
            <Link to="/settings#data" className="font-medium text-brand">Import or export</Link>
          </p>
        </div>
        <Link to="/leads/new" className="flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-[15px] font-semibold text-brand-ink">
          <Plus size={18} aria-hidden /> Add lead
        </Link>
      </div>

      <div className="relative mt-6">
        <Search size={17} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search name, business, phone or city"
          aria-label="Search leads"
          className={`${inputCls} pl-10`}
        />
      </div>

      <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
        {[{ value: 'all', label: 'All' }, ...STAGES].map((s) => (
          <button
            key={s.value}
            onClick={() => setStage(s.value as Stage | 'all')}
            aria-pressed={stage === s.value}
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium ${
              stage === s.value ? 'border-brand bg-brand text-brand-ink' : 'border-line text-mute hover:text-ink'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {data && total === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-line p-6">
          <p className="font-display text-lg font-semibold">No leads yet.</p>
          <p className="mt-1 text-sm text-mute">Add the first business you plan to call. It is saved on this device, even offline.</p>
        </div>
      ) : (
        <ul className="mt-5 divide-y divide-line border-y border-line">
          {shown.length === 0 && data && <li className="py-6 text-sm text-mute">No leads match your search.</li>}
          {shown.map((l) => {
            const info = byLead.get(l.id)
            return (
              <li key={l.id}>
                <Link to={`/leads/${l.id}`} className="block py-4 hover:bg-panel">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-display text-lg font-semibold">{l.businessName}</p>
                      <p className="truncate text-sm text-mute">
                        {[l.customerName, l.customerPhone || l.businessPhone].filter(Boolean).join(', ')}
                      </p>
                    </div>
                    <StageBadge stage={l.stage} />
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-mute">
                    {info?.last ? (
                      <span className="flex items-center gap-2">
                        <OutcomeBadge outcome={info.last.outcome} /> {formatDateTime(info.last.calledAt)}
                      </span>
                    ) : (
                      <span>Not called yet</span>
                    )}
                    {info?.next?.followUpAt && (
                      <span className={info.next.followUpAt < Date.now() ? 'font-medium text-danger' : 'font-medium text-signal'}>
                        Follow up {formatDateTime(info.next.followUpAt)}
                      </span>
                    )}
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
