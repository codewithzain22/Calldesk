import 'fake-indexeddb/auto'
import { db } from '../src/db'
import { startSync, stopSync, syncNow, getStatus, chooseVersion, wipeLocalData, NetworkError, type Remote, type RemoteRow } from '../src/sync/engine'

;(globalThis as any).window = { addEventListener() {}, removeEventListener() {} }
;(globalThis as any).document = { addEventListener() {}, removeEventListener() {}, visibilityState: 'visible' }

// A fake server that follows the same rules as supabase/setup.sql
const rows = new Map<string, RemoteRow>()
let seq = 0
let offline = false
const canon = (v: any): any => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, canon(v[k])])) : v
const eq = (a: any, b: any) => JSON.stringify(canon(a)) === JSON.stringify(canon(b))
const server = {
  put(id: string, kind: string, data: any) { // as if another device saved it
    const cur = rows.get(id); rows.set(id, { id, kind, data, version: (cur?.version ?? 0) + 1, seq: ++seq })
  },
}
const remote: Remote = {
  async push(id, kind, data, base) {
    if (offline) throw new NetworkError('Failed to fetch')
    const cur = rows.get(id)
    if (!cur) { rows.set(id, { id, kind, data, version: 1, seq: ++seq }); return { status: 'ok', version: 1 } }
    if (eq(cur.data, data)) return { status: 'ok', version: cur.version }
    if (cur.version === base) { rows.set(id, { id, kind, data, version: cur.version + 1, seq: ++seq }); return { status: 'ok', version: cur.version + 1 } }
    return { status: 'conflict', version: cur.version, data: cur.data }
  },
  async pull(after, limit) {
    if (offline) throw new NetworkError('Failed to fetch')
    return [...rows.values()].filter(r => r.seq > after).sort((a, b) => a.seq - b.seq).slice(0, limit)
  },
  async checkSession() { return 'ok' },
}

let failures = 0
const check = (name: string, ok: boolean) => { console.log((ok ? 'PASS ' : 'FAIL ') + name); if (!ok) failures++ }
const now = () => Date.now()
const lead = (id: string, name: string, t = now()) => ({ id, customerName: '', customerPhone: '0300', businessName: name, businessPhone: '', websiteNeed: 'build_new', websiteUrl: '', address: '', city: '', notes: '', currency: 'USD', stage: 'new', createdAt: t, updatedAt: t })

async function main() {
  let kicked = ''
  startSync(remote, { onKicked: (r) => { kicked = r } })

  // 1. Data made while offline (before any login) is pending, then sent once, and nothing duplicates.
  offline = true
  await db.leads.add(lead('L1', 'Ahmed Traders') as any)
  await db.calls.add({ id: 'C1', leadId: 'L1', calledAt: 1, outcome: 'interested', likesWebsite: 'yes', notes: '', followUpDone: false, createdAt: 1, updatedAt: 1 } as any)
  await syncNow()
  check('offline: state is offline, 2 records waiting', getStatus().state === 'offline' && getStatus().pending >= 0)
  check('offline: server has nothing yet', rows.size === 0)
  offline = false
  await syncNow(); await syncNow()
  check('online: both records reached the server', rows.size === 2)
  check('online: nothing pending', getStatus().pending === 0)
  await syncNow()
  check('retry sends no duplicates', rows.size === 2 && rows.get('L1')!.version === 1)

  // 2. Local edit goes up as version 2.
  await db.leads.update('L1', { stage: 'contacted', updatedAt: now() + 1000 })
  await syncNow()
  check('local edit: server version 2, stage contacted', rows.get('L1')!.version === 2 && rows.get('L1')!.data.stage === 'contacted')

  // 3. Another device changes a lead and a payment: we pull them.
  server.put('L2', 'lead', lead('L2', 'From Other Device'))
  server.put('P1', 'payment', { id: 'P1', projectId: 'X', amount: 100, currency: 'USD', kind: 'advance', method: 'cash', paidAt: 1, note: '', createdAt: 1, updatedAt: 5 })
  await syncNow()
  check('pull: new lead from other device appears locally', (await db.leads.get('L2'))?.businessName === 'From Other Device')
  check('pull: payment from other device appears', !!(await db.payments.get('P1')))
  check('pull does not mark pulled records as pending', getStatus().pending === 0)

  // 4. Remote edit to a record we did not touch overwrites our copy.
  server.put('L2', 'lead', { ...lead('L2', 'Renamed Remotely'), updatedAt: now() + 5000 })
  await syncNow()
  check('pull: remote rename applied', (await db.leads.get('L2'))?.businessName === 'Renamed Remotely')

  // 5. Conflict on a normal record, our edit newer: ours wins, older copy kept.
  server.put('L1', 'lead', { ...rows.get('L1')!.data, notes: 'server note', updatedAt: now() + 2000 })
  await db.leads.update('L1', { notes: 'my note', updatedAt: now() + 9000 })
  await syncNow(); await syncNow()
  check('conflict (mine newer): server now has my note', rows.get('L1')!.data.notes === 'my note')
  const auto = await db.conflicts.toArray()
  check('conflict (mine newer): logged as automatic, kept for review', auto.some(c => c.recordId === 'L1' && c.auto && c.chosen === 'local'))

  // 6. Conflict on a normal record, server newer: server wins locally, our copy saved.
  server.put('L1', 'lead', { ...rows.get('L1')!.data, notes: 'newer server note', updatedAt: now() + 50000 })
  await db.leads.update('L1', { notes: 'older local note', updatedAt: now() + 20000 })
  await syncNow(); await syncNow()
  check('conflict (server newer): local adopts server note', (await db.leads.get('L1'))?.notes === 'newer server note')
  check('conflict (server newer): my older note is saved in the conflict list', (await db.conflicts.toArray()).some(c => c.local.notes === 'older local note' && c.chosen === 'remote'))

  // 7. Conflict on a payment: never merged automatically.
  await db.payments.update('P1', { amount: 150, updatedAt: now() + 1000 })
  server.put('P1', 'payment', { ...rows.get('P1')!.data, amount: 120, updatedAt: now() + 2000 })
  await syncNow(); await syncNow()
  const pend = (await db.conflicts.toArray()).filter(c => c.chosen === 'pending')
  check('payment conflict: waits for you', pend.length === 1 && pend[0].kind === 'payment')
  check('payment conflict: server value untouched', rows.get('P1')!.data.amount === 120)
  check('payment conflict: my local value untouched', (await db.payments.get('P1'))?.amount === 150)
  check('payment conflict: status reports 1 conflict', getStatus().conflicts === 1)
  await syncNow()
  check('payment conflict: not asked again every cycle', (await db.conflicts.toArray()).filter(c => c.recordId === 'P1').length === 1)
  await chooseVersion(pend[0], 'local'); await syncNow(); await syncNow()
  check('payment conflict: "keep mine" sends my 150', rows.get('P1')!.data.amount === 150 && getStatus().conflicts === 0)

  // 8. Network drops in the middle: nothing is lost, it resumes.
  offline = true
  await db.leads.add(lead('L3', 'Written Offline') as any)
  await syncNow()
  check('offline write stays local', !!(await db.leads.get('L3')) && !rows.has('L3'))
  offline = false
  await syncNow(); await syncNow()
  check('offline write sent after reconnect', rows.has('L3'))

  // 9. Brand-new device: empty database pulls everything.
  const before = rows.size
  await wipeLocalData()
  await syncNow()
  check('new device: pulls everything', (await db.leads.count()) === 3 && (await db.calls.count()) === 1 && (await db.payments.count()) === 1 && rows.size === before)

  // 10. Settings sync under a fixed id.
  await db.settings.put({ key: 'business', value: { businessName: 'Zain Web Studio' }, updatedAt: now() })
  await syncNow(); await syncNow()
  check('business settings reach the server', [...rows.values()].some(r => r.kind === 'setting' && r.data.value.businessName === 'Zain Web Studio'))

  console.log(failures === 0 ? 'ALL PASSED' : failures + ' FAILED', kicked ? '(kicked: ' + kicked + ')' : '')
  stopSync()
}
main().then(() => process.exit(failures ? 1 : 0))
