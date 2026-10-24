import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus } from 'lucide-react'
import { db } from '../db'
import { ProjectStatusBadge } from './Badges'
import { formatMoney } from '../lib/format'

export default function LeadProjects({ leadId }: { leadId: string }) {
  const projects = useLiveQuery(
    async () => (await db.projects.where('leadId').equals(leadId).toArray()).filter((p) => !p.deletedAt),
    [leadId],
  )
  return (
    <section>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">Projects</h2>
        <Link to={`/projects/new?lead=${leadId}`} className="flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm font-medium text-brand hover:bg-panel">
          <Plus size={15} aria-hidden /> Create project
        </Link>
      </div>
      {projects && projects.length === 0 && <p className="mt-2 text-sm text-mute">No project yet. Create one when the client agrees.</p>}
      <ul className="mt-2 divide-y divide-line border-y border-line">
        {projects?.map((p) => (
          <li key={p.id}>
            <Link to={`/projects/${p.id}`} className="flex items-center justify-between gap-3 py-3 hover:bg-panel">
              <span className="min-w-0">
                <span className="block truncate font-medium">{p.title}</span>
                <span className="text-sm text-mute">{formatMoney(p.price, p.currency)}</span>
              </span>
              <ProjectStatusBadge status={p.status} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
