import { useLiveQuery } from 'dexie-react-hooks'
import { db, type ConflictRow } from '../db'
import { chooseVersion } from '../sync/engine'
import { describe, type Json, type Kind } from '../sync/maps'
import { formatDateTime } from '../lib/format'

const IGNORE = new Set(['id', 'updatedAt', 'createdAt'])

function shortValue(v: unknown) {
  const text = v === undefined ? 'empty' : typeof v === 'string' ? v : JSON.stringify(v)
  return text.length > 40 ? text.slice(0, 40) + '...' : text || 'empty'
}

function differences(a: Json, b: Json) {
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => !IGNORE.has(k))
  return keys.filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k])).slice(0, 5)
}

function Item({ c }: { c: ConflictRow }) {
  const diffs = differences(c.local, c.remote)
  const btn = 'rounded-lg border border-line px-3 py-1.5 text-sm font-medium hover:bg-panel'
  return (
    <li className="py-3">
      <p className="font-medium">{describe(c.kind as Kind, c.remote)}</p>
      <p className="text-xs text-mute">{formatDateTime(c.createdAt)}</p>
      <dl className="mt-2 space-y-1 text-sm">
        {diffs.map((k) => (
          <div key={k} className="grid grid-cols-[6rem_1fr] gap-2">
            <dt className="text-mute">{k}</dt>
            <dd className="min-w-0 break-words">
              <span className="text-brand">Mine: {shortValue(c.local[k])}</span>
              <br />
              <span className="text-signal">Other device: {shortValue(c.remote[k])}</span>
            </dd>
          </div>
        ))}
      </dl>
      {c.chosen === 'pending' ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button onClick={() => void chooseVersion(c, 'local')} className={`${btn} text-brand`}>Keep mine</button>
          <button onClick={() => void chooseVersion(c, 'remote')} className={btn}>Keep other device</button>
          <span className="text-xs text-mute">Nothing changes until you choose.</span>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
          <span className="text-mute">Kept {c.chosen === 'local' ? 'your version' : 'the other device\u2019s version'}{c.auto ? ' (it was newer)' : ''}.</span>
          <button onClick={() => void chooseVersion(c, c.chosen === 'local' ? 'remote' : 'local')} className="font-medium text-brand">
            Use the other one instead
          </button>
        </div>
      )}
    </li>
  )
}

export default function ConflictList() {
  const items = useLiveQuery(async () => (await db.conflicts.orderBy('id').toArray()).sort((a, b) => b.createdAt - a.createdAt).slice(0, 30), [])
  if (!items) return null
  const pending = items.filter((c) => c.chosen === 'pending')
  const done = items.filter((c) => c.chosen !== 'pending')
  return (
    <div id="conflicts">
      <h3 className="font-display text-lg font-semibold">Conflicts</h3>
      <p className="mt-1 text-sm text-mute">
        When two devices change the same record, nothing is lost. Payments, projects and invoices wait for your decision. Other records keep the newest change, and the older one is saved here.
      </p>
      {items.length === 0 && <p className="mt-3 text-sm text-mute">No conflicts.</p>}
      {pending.length > 0 && (
        <ul className="mt-2 divide-y divide-line border-y border-signal">
          {pending.map((c) => <Item key={c.id} c={c} />)}
        </ul>
      )}
      {done.length > 0 && (
        <>
          <p className="mt-4 text-sm font-medium">Resolved</p>
          <ul className="mt-1 divide-y divide-line border-y border-line">
            {done.map((c) => <Item key={c.id} c={c} />)}
          </ul>
        </>
      )}
    </div>
  )
}
