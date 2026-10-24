import { Check, MessageCircle, Share2, Trash2, X } from 'lucide-react'
import { deleteMeeting, longDateTime, meetingMessage, setMeetingStatus } from '../lib/meetings'
import { whatsappLink } from '../lib/format'
import { MEETING_KIND_LABEL, type Lead, type Meeting } from '../types'

const statusCls = {
  scheduled: 'border-signal bg-signal/15 text-signal',
  done: 'border-brand bg-brand text-brand-ink',
  cancelled: 'border-line text-mute',
}
const statusLabel = { scheduled: 'Scheduled', done: 'Done', cancelled: 'Cancelled' }

export default function MeetingList({ lead, meetings }: { lead: Lead; meetings: Meeting[] }) {
  const phone = lead.customerPhone || lead.businessPhone

  function markDone(m: Meeting) {
    const result = window.prompt('What was decided in the meeting? (optional)') ?? ''
    void setMeetingStatus(m.id, 'done', result.trim())
  }

  return (
    <section>
      <h2 className="text-xl font-semibold">Meetings</h2>
      {meetings.length === 0 && <p className="mt-2 text-sm text-mute">No meetings yet.</p>}
      <ul className="mt-2 divide-y divide-line border-y border-line">
        {meetings.map((m) => (
          <li key={m.id} className="py-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className={`font-medium ${m.status === 'cancelled' ? 'text-mute line-through' : ''}`}>{longDateTime(m.startsAt)}</p>
                <p className="text-sm text-mute">
                  {MEETING_KIND_LABEL[m.kind]}
                  {m.place && `, ${m.place}`}
                </p>
              </div>
              <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusCls[m.status]}`}>
                {statusLabel[m.status]}
              </span>
            </div>
            {m.notes && <p className="mt-1.5 break-words text-[15px]">{m.notes}</p>}
            {m.resultNotes && <p className="mt-1.5 break-words text-[15px]"><span className="text-mute">Result: </span>{m.resultNotes}</p>}
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
              {m.status === 'scheduled' && (
                <>
                  <button onClick={() => markDone(m)} className="flex items-center gap-1 rounded-lg border border-line px-2.5 py-1 font-medium text-brand hover:bg-panel">
                    <Check size={14} aria-hidden /> Done
                  </button>
                  <button onClick={() => void setMeetingStatus(m.id, 'cancelled')} className="flex items-center gap-1 rounded-lg border border-line px-2.5 py-1 font-medium text-mute hover:bg-panel">
                    <X size={14} aria-hidden /> Cancel
                  </button>
                  {phone && (
                    <a href={whatsappLink(phone, meetingMessage(lead, m))} target="_blank" rel="noreferrer" className="flex items-center gap-1 rounded-lg border border-line px-2.5 py-1 font-medium hover:bg-panel">
                      <MessageCircle size={14} aria-hidden /> Remind client
                    </a>
                  )}
                  <a href={`https://wa.me/?text=${encodeURIComponent(meetingMessage(lead, m))}`} target="_blank" rel="noreferrer" className="flex items-center gap-1 rounded-lg border border-line px-2.5 py-1 font-medium hover:bg-panel">
                    <Share2 size={14} aria-hidden /> Send to team
                  </a>
                </>
              )}
              <button
                onClick={() => window.confirm('Delete this meeting?') && void deleteMeeting(m.id)}
                aria-label="Delete meeting"
                className="ml-auto text-mute hover:text-danger"
              >
                <Trash2 size={16} />
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
