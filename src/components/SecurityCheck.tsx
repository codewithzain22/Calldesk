import { useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import { ShieldCheck } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { supabase } from '../lib/supabase'

interface Result {
  label: string
  expected: string
  ok: boolean
  found: string
}

// Asks the live server what this login is allowed to touch, and shows whether that matches the rules.
// Run it while signed in as a team member to prove members cannot reach business data.
export default function SecurityCheck() {
  const { profile } = useAuth()
  const [results, setResults] = useState<Result[] | null>(null)
  const [busy, setBusy] = useState(false)
  const role = profile?.role ?? 'member'

  async function run() {
    setBusy(true)
    const out: Result[] = []
    const add = (label: string, expected: string, ok: boolean, found: string) => out.push({ label, expected, ok, found })
    const me = profile?.id ?? ''

    const records = await supabase.from('records').select('id').limit(5)
    if (role === 'member') add('Business records (leads, payments)', 'Nothing returned', !records.error && (records.data?.length ?? 0) === 0, records.error ? `Error: ${records.error.message}` : `${records.data?.length ?? 0} rows`)
    else add('Business records (leads, payments)', 'Allowed', !records.error, records.error ? `Blocked: ${records.error.message}` : 'Readable')

    const profiles = await supabase.from('profiles').select('id')
    if (role === 'member') add('Other people\u2019s accounts', 'Only my own account', !profiles.error && (profiles.data?.length ?? 0) === 1, `${profiles.data?.length ?? 0} accounts visible`)
    else add('Team list', 'Allowed', !profiles.error, `${profiles.data?.length ?? 0} accounts visible`)

    const tasks = await supabase.from('tasks').select('member_id')
    if (role === 'member') add('Work assigned to others', 'Only my own work', !tasks.error && (tasks.data ?? []).every((t) => t.member_id === me), `${tasks.data?.length ?? 0} tasks, all mine: ${(tasks.data ?? []).every((t) => t.member_id === me)}`)
    else add('Work assignments', 'Allowed', !tasks.error, `${tasks.data?.length ?? 0} tasks`)

    const payouts = await supabase.from('payouts').select('member_id')
    if (role === 'member') add('Other people\u2019s pay', 'Only my own pay', !payouts.error && (payouts.data ?? []).every((p) => p.member_id === me), `${payouts.data?.length ?? 0} payments, all mine: ${(payouts.data ?? []).every((p) => p.member_id === me)}`)
    else if (role === 'manager') add('Team pay', 'Hidden from managers', !payouts.error && (payouts.data?.length ?? 0) === 0, `${payouts.data?.length ?? 0} rows`)
    else add('Team pay', 'Allowed', !payouts.error, `${payouts.data?.length ?? 0} payments`)

    if (role === 'member') {
      const write = await supabase.rpc('push_record', { p_id: crypto.randomUUID(), p_kind: 'lead', p_data: { updatedAt: 0 }, p_base: 0 })
      add('Writing business records', 'Refused', !!write.error, write.error ? 'Refused' : 'ALLOWED: this is a problem');
      const admin = await supabase.rpc('admin_set_active', { p_id: me, p_active: false })
      add('Admin actions (turn accounts off)', 'Refused', !!admin.error, admin.error ? 'Refused' : 'ALLOWED: this is a problem')
    }

    // A visitor with no login at all.
    const visitor = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
    const v = await visitor.from('records').select('id').limit(1)
    add('A stranger with no login reads records', 'Nothing returned', !!v.error || (v.data?.length ?? 0) === 0, v.error ? 'Refused' : `${v.data?.length ?? 0} rows`)
    const vp = await visitor.from('payouts').select('id').limit(1)
    add('A stranger reads team pay', 'Nothing returned', !!vp.error || (vp.data?.length ?? 0) === 0, vp.error ? 'Refused' : `${vp.data?.length ?? 0} rows`)

    setResults(out)
    setBusy(false)
  }

  const failed = results?.filter((r) => !r.ok).length ?? 0
  return (
    <section>
      <h2 className="text-xl font-semibold">Security check</h2>
      <p className="mt-1 text-sm text-mute">
        Asks the live server what this login can reach. Run it as a team member too, to prove members cannot see your business data. Needs internet.
      </p>
      <button onClick={() => void run()} disabled={busy || !navigator.onLine} className="mt-3 flex items-center gap-2 rounded-xl border border-line px-4 py-2.5 text-[15px] font-medium hover:bg-panel disabled:opacity-50">
        <ShieldCheck size={16} aria-hidden /> {busy ? 'Checking' : `Run security check as ${role}`}
      </button>
      {results && (
        <>
          <p role="status" className={`mt-4 font-semibold ${failed === 0 ? 'text-brand' : 'text-danger'}`}>
            {failed === 0 ? 'All checks passed.' : `${failed} check${failed > 1 ? 's' : ''} failed. Do not use the app with real client data until this is fixed.`}
          </p>
          <ul className="mt-2 divide-y divide-line border-y border-line text-sm">
            {results.map((r) => (
              <li key={r.label} className="py-2.5">
                <p className="flex items-start justify-between gap-3">
                  <span className="font-medium">{r.label}</span>
                  <span className={`shrink-0 font-semibold ${r.ok ? 'text-brand' : 'text-danger'}`}>{r.ok ? 'Pass' : 'Fail'}</span>
                </p>
                <p className="text-mute">Expected: {r.expected}. Found: {r.found}</p>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
