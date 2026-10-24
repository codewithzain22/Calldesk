import { useState, type FormEvent } from 'react'
import { Field, inputCls } from './Field'
import { logCall } from '../lib/leads'
import { daysFromNow, toLocalInput } from '../lib/format'
import { LIKES_LABEL, OUTCOMES, type Lead, type LikesWebsite, type Outcome } from '../types'

export default function CallForm({ lead }: { lead: Lead }) {
  const [outcome, setOutcome] = useState<Outcome>('no_answer')
  const [likes, setLikes] = useState<LikesWebsite>('unknown')
  const [calledAt, setCalledAt] = useState(() => toLocalInput(Date.now()))
  const [notes, setNotes] = useState('')
  const [followUp, setFollowUp] = useState('')
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    const when = new Date(calledAt).getTime()
    if (Number.isNaN(when)) return setError('Choose when the call happened.')
    const follow = followUp ? new Date(followUp).getTime() : undefined
    if (follow !== undefined && Number.isNaN(follow)) return setError('The follow-up date is not valid.')
    setError('')
    await logCall(lead, { calledAt: when, outcome, likesWebsite: likes, notes: notes.trim(), followUpAt: follow })
    setOutcome('no_answer')
    setLikes('unknown')
    setCalledAt(toLocalInput(Date.now()))
    setNotes('')
    setFollowUp('')
  }

  const presets = [
    { label: 'Tomorrow', ts: () => daysFromNow(1) },
    { label: 'In 3 days', ts: () => daysFromNow(3) },
    { label: 'Next week', ts: () => daysFromNow(7) },
  ]

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-line bg-panel p-5">
      <h2 className="text-xl font-semibold">Log a call</h2>

      <fieldset>
        <legend className="mb-1 text-sm font-medium">What happened?</legend>
        <div className="flex flex-wrap gap-2">
          {OUTCOMES.map((o) => (
            <button
              type="button"
              key={o.value}
              onClick={() => setOutcome(o.value)}
              aria-pressed={outcome === o.value}
              className={`rounded-full border px-3.5 py-1.5 text-sm font-medium ${
                outcome === o.value ? 'border-brand bg-brand text-brand-ink' : 'border-line text-mute hover:text-ink'
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="When">
          <input type="datetime-local" value={calledAt} onChange={(e) => setCalledAt(e.target.value)} className={inputCls} />
        </Field>
        <Field label="Do they like their website?">
          <select value={likes} onChange={(e) => setLikes(e.target.value as LikesWebsite)} className={inputCls}>
            {(Object.keys(LIKES_LABEL) as LikesWebsite[]).map((k) => (
              <option key={k} value={k}>
                {LIKES_LABEL[k]}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <Field label="Notes">
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          placeholder="What did they say?"
          className={inputCls}
        />
      </Field>

      <div>
        <Field label="Next follow-up (optional)">
          <input type="datetime-local" value={followUp} onChange={(e) => setFollowUp(e.target.value)} className={inputCls} />
        </Field>
        <div className="mt-2 flex flex-wrap gap-2">
          {presets.map((p) => (
            <button
              type="button"
              key={p.label}
              onClick={() => setFollowUp(toLocalInput(p.ts()))}
              className="rounded-full border border-line px-3 py-1 text-xs font-medium text-mute hover:text-ink"
            >
              {p.label}
            </button>
          ))}
          {followUp && (
            <button type="button" onClick={() => setFollowUp('')} className="px-2 py-1 text-xs font-medium text-danger">
              Clear
            </button>
          )}
        </div>
      </div>

      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <button type="submit" className="w-full rounded-xl bg-brand px-4 py-3 text-[15px] font-semibold text-brand-ink sm:w-auto">
        Save call
      </button>
    </form>
  )
}
