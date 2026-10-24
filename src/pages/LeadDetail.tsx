import { Link, useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, Check, MessageCircle, PencilLine, Phone, Trash2, Undo2 } from 'lucide-react'
import { db } from '../db'
import { OutcomeBadge } from '../components/Badges'
import CallForm from '../components/CallForm'
import MeetingForm from '../components/MeetingForm'
import MeetingList from '../components/MeetingList'
import LeadProjects from '../components/LeadProjects'
import { inputCls } from '../components/Field'
import { completeFollowUp, deleteCall, deleteLead, setStage } from '../lib/leads'
import { formatDateTime, formatMoney, telLink, whatsappLink } from '../lib/format'
import { LIKES_LABEL, STAGES, WEBSITE_NEED_LABEL, type Stage } from '../types'

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[8rem_1fr] gap-3 py-2.5">
      <dt className="text-sm text-mute">{label}</dt>
      <dd className="min-w-0 break-words text-[15px]">{children}</dd>
    </div>
  )
}

export default function LeadDetail() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const lead = useLiveQuery(async () => (await db.leads.get(id)) ?? null, [id])
  const calls = useLiveQuery(
    async () => (await db.calls.where('leadId').equals(id).toArray()).filter((c) => !c.deletedAt).sort((a, b) => b.calledAt - a.calledAt),
    [id],
  )

  const meetings = useLiveQuery(
    async () =>
      (await db.meetings.where('leadId').equals(id).toArray())
        .filter((m) => !m.deletedAt)
        .sort((a, b) => (a.status === 'scheduled' ? 0 : 1) - (b.status === 'scheduled' ? 0 : 1) || (a.status === 'scheduled' ? a.startsAt - b.startsAt : b.startsAt - a.startsAt)),
    [id],
  )

  if (lead === undefined) return null
  if (lead === null || lead.deletedAt)
    return (
      <div className="mx-auto max-w-2xl">
        <p className="text-mute">This lead no longer exists.</p>
        <Link to="/leads" className="mt-3 inline-block font-medium text-brand">Back to leads</Link>
      </div>
    )

  const phone = lead.customerPhone || lead.businessPhone

  async function remove() {
    if (!window.confirm(`Delete ${lead!.businessName} and its calls?`)) return
    await deleteLead(id)
    navigate('/leads')
  }

  return (
    <div className="mx-auto max-w-5xl">
      <Link to="/leads" className="inline-flex items-center gap-1.5 text-sm text-mute hover:text-ink">
        <ArrowLeft size={16} aria-hidden /> Leads
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="break-words text-3xl font-semibold md:text-4xl">{lead.businessName}</h1>
          {lead.customerName && <p className="mt-1 text-mute">{lead.customerName}</p>}
        </div>
        <select
          value={lead.stage}
          onChange={(e) => setStage(id, e.target.value as Stage)}
          aria-label="Stage"
          className={`${inputCls} w-auto font-medium`}
        >
          {STAGES.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {phone && (
          <a href={telLink(phone)} className="flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-[15px] font-semibold text-brand-ink">
            <Phone size={17} aria-hidden /> Call
          </a>
        )}
        {phone && (
          <a href={whatsappLink(phone)} target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-xl border border-line px-4 py-2.5 text-[15px] font-medium hover:bg-panel">
            <MessageCircle size={17} aria-hidden /> WhatsApp
          </a>
        )}
        <Link to={`/leads/${id}/edit`} className="flex items-center gap-2 rounded-xl border border-line px-4 py-2.5 text-[15px] font-medium hover:bg-panel">
          <PencilLine size={17} aria-hidden /> Edit
        </Link>
        <button onClick={remove} className="flex items-center gap-2 rounded-xl border border-line px-4 py-2.5 text-[15px] font-medium text-danger hover:bg-panel">
          <Trash2 size={17} aria-hidden /> Delete
        </button>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_1.1fr]">
        <div className="space-y-8">
          <section>
            <h2 className="text-xl font-semibold">Details</h2>
            <dl className="mt-2 divide-y divide-line border-y border-line">
              <Row label="Customer phone">{lead.customerPhone || <span className="text-mute">None</span>}</Row>
              <Row label="Business phone">{lead.businessPhone || <span className="text-mute">None</span>}</Row>
              <Row label="Website">
                {WEBSITE_NEED_LABEL[lead.websiteNeed]}
                {lead.websiteUrl && <span className="block text-mute">{lead.websiteUrl}</span>}
              </Row>
              <Row label="Location">{[lead.address, lead.city].filter(Boolean).join(', ') || <span className="text-mute">None</span>}</Row>
              <Row label="Expected payment">
                {lead.expectedAmount !== undefined ? formatMoney(lead.expectedAmount, lead.currency) : <span className="text-mute">Not set</span>}
              </Row>
              {lead.notes && <Row label="Notes">{lead.notes}</Row>}
            </dl>
          </section>

          <LeadProjects leadId={id} />

          <MeetingList lead={lead} meetings={meetings ?? []} />

          <section>
            <h2 className="text-xl font-semibold">Call history</h2>
            {calls && calls.length === 0 && <p className="mt-2 text-sm text-mute">No calls logged yet.</p>}
            <ul className="mt-2 divide-y divide-line border-y border-line">
              {calls?.map((c) => (
                <li key={c.id} className="py-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <OutcomeBadge outcome={c.outcome} />
                      <span className="text-sm text-mute">{formatDateTime(c.calledAt)}</span>
                    </div>
                    <button onClick={() => window.confirm('Delete this call?') && deleteCall(c.id)} aria-label="Delete call" className="text-mute hover:text-danger">
                      <Trash2 size={16} />
                    </button>
                  </div>
                  {c.likesWebsite !== 'unknown' && <p className="mt-1.5 text-sm">{LIKES_LABEL[c.likesWebsite]}</p>}
                  {c.notes && <p className="mt-1.5 break-words text-[15px]">{c.notes}</p>}
                  {c.followUpAt && (
                    <div className="mt-2 flex items-center gap-3 text-sm">
                      <span className={c.followUpDone ? 'text-mute line-through' : c.followUpAt < Date.now() ? 'font-medium text-danger' : 'font-medium text-signal'}>
                        Follow up {formatDateTime(c.followUpAt)}
                      </span>
                      <button
                        onClick={() => completeFollowUp(c.id, !c.followUpDone)}
                        className="flex items-center gap-1 font-medium text-brand"
                      >
                        {c.followUpDone ? <><Undo2 size={14} aria-hidden /> Reopen</> : <><Check size={14} aria-hidden /> Done</>}
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="space-y-8">
          <CallForm lead={lead} />
          <MeetingForm lead={lead} />
        </div>
      </div>
    </div>
  )
}
