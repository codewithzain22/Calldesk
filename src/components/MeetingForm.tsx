import { useState, type FormEvent } from 'react'
import { Field, inputCls } from './Field'
import { saveMeeting } from '../lib/meetings'
import { daysFromNow, toLocalInput } from '../lib/format'
import { MEETING_KIND_LABEL, type Lead, type MeetingKind } from '../types'

export default function MeetingForm({ lead }: { lead: Lead }) {
  const [when, setWhen] = useState('')
  const [kind, setKind] = useState<MeetingKind>('online')
  const [place, setPlace] = useState('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    const startsAt = when ? new Date(when).getTime() : NaN
    if (Number.isNaN(startsAt)) return setError('Choose the date and time of the meeting.')
    setError('')
    await saveMeeting(lead.id, { startsAt, kind, place: place.trim(), notes: notes.trim() })
    setWhen('')
    setPlace('')
    setNotes('')
  }

  const presets = [
    { label: 'Tomorrow', ts: () => daysFromNow(1, 11) },
    { label: 'In 3 days', ts: () => daysFromNow(3, 11) },
    { label: 'Next week', ts: () => daysFromNow(7, 11) },
  ]

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-line bg-panel p-5">
      <h2 className="text-xl font-semibold">Schedule a meeting</h2>
      <div>
        <Field label="When">
          <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className={inputCls} />
        </Field>
        <div className="mt-2 flex flex-wrap gap-2">
          {presets.map((p) => (
            <button
              type="button"
              key={p.label}
              onClick={() => setWhen(toLocalInput(p.ts()))}
              className="rounded-full border border-line px-3 py-1 text-xs font-medium text-mute hover:text-ink"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Type">
          <select value={kind} onChange={(e) => setKind(e.target.value as MeetingKind)} className={inputCls}>
            {(Object.keys(MEETING_KIND_LABEL) as MeetingKind[]).map((k) => (
              <option key={k} value={k}>{MEETING_KIND_LABEL[k]}</option>
            ))}
          </select>
        </Field>
        <Field label="Place or meeting link">
          <input value={place} onChange={(e) => setPlace(e.target.value)} placeholder="Office, or a Meet link" className={inputCls} />
        </Field>
      </div>
      <Field label="Notes">
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="What to discuss" className={inputCls} />
      </Field>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <button type="submit" className="w-full rounded-xl bg-brand px-4 py-3 text-[15px] font-semibold text-brand-ink sm:w-auto">
        Save meeting
      </button>
    </form>
  )
}
