import 'fake-indexeddb/auto'
;(globalThis as any).localStorage = { _m: new Map<string,string>(), getItem(k: string) { return this._m.get(k) ?? null }, setItem(k: string, v: string) { this._m.set(k, v) }, removeItem(k: string) { this._m.delete(k) } }
Object.defineProperty(globalThis, 'navigator', { value: { onLine: false }, configurable: true })
import { db } from '../src/db'
import { createBackup, readBackup, restoreBackup } from '../src/lib/backup'
let bad = 0
const ok = (n: string, c: boolean) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) bad++ }
async function main() {
  await db.leads.add({ id: 'L1', businessName: 'Ahmed Traders', updatedAt: 1 } as any)
  await db.leads.add({ id: 'L2', businessName: 'Second', updatedAt: 1 } as any)
  await db.calls.add({ id: 'C1', leadId: 'L1', updatedAt: 1 } as any)
  await db.projects.add({ id: 'P1', title: 'Site', price: 500, updatedAt: 1 } as any)
  await db.payments.add({ id: 'Pay1', projectId: 'P1', amount: 100, updatedAt: 1 } as any)
  await db.invoices.add({ id: 'I1', projectId: 'P1', number: 'INV-2026-0001', updatedAt: 1 } as any)
  await db.settings.put({ key: 'business', value: { businessName: 'Zain Web Studio' }, updatedAt: 1 })
  const { file } = await createBackup(false)
  ok('backup has every table', file.counts.leads === 2 && file.counts.calls === 1 && file.counts.projects === 1 && file.counts.payments === 1 && file.counts.invoices === 1 && file.counts.settings === 1)
  const text = JSON.stringify(file)
  // simulate losing data
  await db.transaction('rw', db.tables, async () => { for (const t of db.tables) await t.clear() })
  ok('data is gone', (await db.leads.count()) === 0)
  // something new made after the backup must survive a restore
  await db.leads.add({ id: 'L3', businessName: 'Made After Backup', updatedAt: 5 } as any)
  const r = await restoreBackup(readBackup(text), false)
  ok('restore brings back all records', (await db.leads.count()) === 3 && (await db.payments.count()) === 1 && (await db.invoices.count()) === 1)
  ok('record made after backup is kept', !!(await db.leads.get('L3')))
  ok('restored records are marked changed so they sync', ((await db.leads.get('L1')) as any).updatedAt > 1)
  ok('business settings restored', ((await db.settings.get('business')) as any).value.businessName === 'Zain Web Studio')
  ok('restore reports counts', r.restored.leads === 2)
  let threw = false
  try { readBackup('not json') } catch { threw = true }
  ok('rejects a file that is not a backup', threw)
  threw = false
  try { readBackup(JSON.stringify({ app: 'other', format: 1, data: {} })) } catch { threw = true }
  ok('rejects a different app file', threw)
  console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0)
}
main()
