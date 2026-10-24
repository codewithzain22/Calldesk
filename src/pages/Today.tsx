import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { CalendarClock, Check, MessageCircle, Phone, PhoneCall, Trash2 } from 'lucide-react'
import { db } from '../db'
import { OutcomeBadge } from '../components/Badges'
import ReminderSettings from '../components/ReminderSettings'
import BackupReminder from '../components/BackupReminder'
import { useNow } from '../hooks/useNow'
import { completeFollowUp } from '../lib/leads'
import { meetingMessage, setMeetingStatus } from '../lib/meetings'
import { endOfToday, formatDateTime, telLink, whatsappLink } from '../lib/format'
import { MEETING_KIND_LABEL, type Call, type Lead, type Meeting } from '../types'

type AgendaItem =
  | { kind: 'followup'; at: number; lead: Lead; call: Call }
  | { kind: 'meeting'; at: number; lead: Lead; meeting: Meeting }

function startOfToday() {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

function Row({ item, now }: { item: AgendaItem; now: number }) {
  const { lead } = item
  const phone = lead.customerPhone || lead.businessPhone
  const late = item.at < now
  const isMeeting = item.kind === 'meeting'
  return (
    <li className="py-4">
      <div className="flex items-start justify-between gap-3">
        <Link to={`/leads/${lead.id}`} className="flex min-w-0 items-start gap-2.5">
          {isMeeting ? (
            <CalendarClock size={19} aria-hidden className="mt-1 shrink-0 text-brand" />
          ) : (
            <PhoneCall size={19} aria-hidden className="mt-1 shrink-0 text-mute" />
          )}
          <span className="min-w-0">
            <span className="block truncate font-display text-lg font-semibold">{lead.businessName}</span>
            <span className="block truncate text-sm text-mute">{lead.customerName}</span>
          </span>
        </Link>
        <span className={`shrink-0 text-right text-sm font-medium ${late ? 'text-danger' : 'text-signal'}`}>
          {formatDateTime(item.at)}
        </span>
      </div>
      <div className="mt-2 flex items-center gap-2 text-sm text-mute">
        {item.kind === 'followup' ? (
          <>
            <OutcomeBadge outcome={item.call.outcome} />
            <span className="truncate">{item.call.notes || 'Follow-up call'}</span>
          </>
        ) : (
          <span className="truncate">
            Meeting, {MEETING_KIND_LABEL[item.meeting.kind]}
            {item.meeting.place && `, ${item.meeting.place}`}
          </span>
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {phone && (
          <a href={telLink(phone)} className="flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-sm font-semibold text-brand-ink">
            <Phone size={15} aria-hidden /> Call
          </a>
        )}
        {phone && (
          <a
            href={whatsappLink(phone, item.kind === 'meeting' ? meetingMessage(lead, item.meeting) : '')}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm font-medium hover:bg-panel"
          >
            <MessageCircle size={15} aria-hidden /> {isMeeting ? 'Remind client' : 'WhatsApp'}
          </a>
        )}
        <button
          onClick={() => (item.kind === 'followup' ? completeFollowUp(item.call.id) : setMeetingStatus(item.meeting.id, 'done'))}
          className="flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm font-medium hover:bg-panel"
        >
          <Check size={15} aria-hidden /> Done
        </button>
      </div>
    </li>
  )
}

function Agenda() {
  const now = useNow()
  const items = useLiveQuery(async () => {
    const horizon = endOfToday() + 6 * 86400000
    const calls = await db.calls
      .where('followUpAt')
      .belowOrEqual(horizon)
      .filter((c) => !c.followUpDone && !c.deletedAt)
      .toArray()
    const meetings = await db.meetings
      .where('startsAt')
      .belowOrEqual(horizon)
      .filter((m) => m.status === 'scheduled' && !m.deletedAt)
      .toArray()
    const ids = [...new Set([...calls.map((c) => c.leadId), ...meetings.map((m) => m.leadId)])]
    const leads = new Map((await db.leads.bulkGet(ids)).filter(Boolean).map((l) => [l!.id, l!]))
    const list: AgendaItem[] = []
    for (const call of calls) {
      const lead = leads.get(call.leadId)
      if (lead && !lead.deletedAt) list.push({ kind: 'followup', at: call.followUpAt ?? 0, lead, call })
    }
    for (const meeting of meetings) {
      const lead = leads.get(meeting.leadId)
      if (lead && !lead.deletedAt) list.push({ kind: 'meeting', at: meeting.startsAt, lead, meeting })
    }
    return list.sort((a, b) => a.at - b.at)
  }, [])

  const dayStart = startOfToday()
  const dayEnd = endOfToday()
  const groups = [
    { title: 'Overdue', items: (items ?? []).filter((i) => i.at < dayStart) },
    { title: 'Today', items: (items ?? []).filter((i) => i.at >= dayStart && i.at <= dayEnd) },
    { title: 'Next 7 days', items: (items ?? []).filter((i) => i.at > dayEnd) },
  ]

  return (
    <div className="space-y-8">
      {items && items.length === 0 && (
        <div className="rounded-2xl border border-dashed border-line p-6">
          <p className="font-medium">Nothing planned.</p>
          <p className="mt-1 text-sm text-mute">
            Set a follow-up when you log a call, or schedule a meeting from a lead. They will show up here.{' '}
            <Link to="/leads" className="font-medium text-brand">Open leads</Link>
          </p>
        </div>
      )}
      {groups.map(
        (g) =>
          g.items.length > 0 && (
            <section key={g.title}>
              <h2 className={`text-xl font-semibold ${g.title === 'Overdue' ? 'text-danger' : ''}`}>
                {g.title} <span className="text-base font-normal text-mute">{g.items.length}</span>
              </h2>
              <ul className="mt-2 divide-y divide-line border-y border-line">
                {g.items.map((i) => (
                  <Row key={i.kind + (i.kind === 'followup' ? i.call.id : i.meeting.id)} item={i} now={now} />
                ))}
              </ul>
            </section>
          ),
      )}
    </div>
  )
}

function OfflineCheck() {
  const [text, setText] = useState('')
  const notes = useLiveQuery(() => db.notes.orderBy('createdAt').reverse().toArray(), [])

  async function save(e: FormEvent) {
    e.preventDefault()
    const value = text.trim()
    if (!value) return
    await db.notes.add({ id: crypto.randomUUID(), text: value, createdAt: Date.now() })
    setText('')
  }

  return (
    <section className="rounded-2xl border border-line bg-panel p-5">
      <h2 className="text-xl font-semibold">Offline check</h2>
      <p className="mt-1 text-sm text-mute">
        Save a note, turn off your internet, then refresh this page. The note should still be here.
      </p>
      <form onSubmit={save} className="mt-4 flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Type a test note"
          className="min-w-0 flex-1 rounded-xl border border-line bg-paper px-3 py-2.5 text-[15px] placeholder:text-mute"
        />
        <button type="submit" className="rounded-xl bg-brand px-4 py-2.5 text-[15px] font-semibold text-brand-ink">
          Save note
        </button>
      </form>
      <ul className="mt-4 divide-y divide-line">
        {notes?.length === 0 && <li className="py-3 text-sm text-mute">No notes saved yet.</li>}
        {notes?.map((n) => (
          <li key={n.id} className="flex items-center justify-between gap-3 py-3">
            <span className="break-words text-[15px]">{n.text}</span>
            <button onClick={() => db.notes.delete(n.id)} aria-label="Delete note" className="shrink-0 text-mute hover:text-danger">
              <Trash2 size={17} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default function Today() {
  const date = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <div className="mx-auto max-w-5xl">
      <p className="text-sm text-mute">{date}</p>
      <h1 className="text-4xl font-semibold md:text-5xl">Today</h1>
      <div className="mt-6"><BackupReminder /></div>
      <div className="mt-8 grid gap-8 lg:grid-cols-[1.2fr_1fr]">
        <Agenda />
        <div className="space-y-6">
          <ReminderSettings />
          <OfflineCheck />
        </div>
      </div>
    </div>
  )
}
