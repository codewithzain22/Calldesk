import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus } from 'lucide-react'
import { db } from '../db'
import { ProjectStatusBadge } from '../components/Badges'
import { formatDate, formatMoney } from '../lib/format'
import { summarize } from '../lib/projects'
import { PROJECT_STATUSES, type ProjectStatus } from '../types'

export default function Projects() {
  const [filter, setFilter] = useState<ProjectStatus | 'all'>('all')
  const data = useLiveQuery(async () => {
    const projects = (await db.projects.toArray()).filter((p) => !p.deletedAt).sort((a, b) => b.updatedAt - a.updatedAt)
    const payments = (await db.payments.toArray()).filter((p) => !p.deletedAt)
    const leads = new Map((await db.leads.bulkGet(projects.map((p) => p.leadId))).filter(Boolean).map((l) => [l!.id, l!]))
    return { projects, payments, leads }
  }, [])

  const shown = useMemo(
    () => (data?.projects ?? []).filter((p) => filter === 'all' || p.status === filter),
    [data, filter],
  )

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold md:text-4xl">Projects</h1>
          <p className="mt-1 text-mute">{data ? `${data.projects.length} total` : ' '}</p>
        </div>
        <Link to="/projects/new" className="flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-[15px] font-semibold text-brand-ink">
          <Plus size={18} aria-hidden /> New project
        </Link>
      </div>

      <div className="mt-5 flex gap-2 overflow-x-auto pb-1">
        {[{ value: 'all', label: 'All' }, ...PROJECT_STATUSES].map((s) => (
          <button
            key={s.value}
            onClick={() => setFilter(s.value as ProjectStatus | 'all')}
            aria-pressed={filter === s.value}
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium ${
              filter === s.value ? 'border-brand bg-brand text-brand-ink' : 'border-line text-mute hover:text-ink'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {data && data.projects.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-line p-6">
          <p className="font-display text-lg font-semibold">No projects yet.</p>
          <p className="mt-1 text-sm text-mute">When a lead agrees, open it and choose Create project. It moves the lead to Won.</p>
        </div>
      ) : (
        <ul className="mt-5 divide-y divide-line border-y border-line">
          {shown.length === 0 && data && <li className="py-6 text-sm text-mute">No projects with this status.</li>}
          {shown.map((p) => {
            const m = summarize(p, data!.payments.filter((x) => x.projectId === p.id))
            const pct = p.price > 0 ? Math.min(100, (m.paid / p.price) * 100) : 0
            const late = p.deadline && p.deadline < Date.now() && p.status !== 'completed' && p.status !== 'delivered'
            return (
              <li key={p.id}>
                <Link to={`/projects/${p.id}`} className="block py-4 hover:bg-panel">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-display text-lg font-semibold">{p.title}</p>
                      <p className="truncate text-sm text-mute">
                        {data!.leads.get(p.leadId)?.businessName}
                        {p.assignee && `, ${p.assignee}`}
                      </p>
                    </div>
                    <ProjectStatusBadge status={p.status} />
                  </div>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line" aria-hidden>
                    <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="mt-2 flex flex-wrap justify-between gap-x-4 text-sm">
                    <span className="text-mute">
                      Paid {formatMoney(m.paid, p.currency)} of {formatMoney(p.price, p.currency)}
                    </span>
                    {p.deadline && (
                      <span className={late ? 'font-medium text-danger' : 'text-mute'}>
                        {late ? 'Overdue, ' : 'Due '}
                        {formatDate(p.deadline)}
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
