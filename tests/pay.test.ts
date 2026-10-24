import { summarizePay } from '../src/team/pay'
const t = (id: string, pay: number, status: any, verified: string | null) => ({ id, member_id: 'm', project_id: null, title: id, details: '', deadline: null, pay_amount: pay, currency: 'PKR', status, admin_note: '', assigned_at: '2026-08-01T00:00:00Z', submitted_at: null, verified_at: verified, updated_at: '' })
const p = (amount: number, at: string) => ({ id: at, member_id: 'm', amount, currency: 'PKR', paid_at: at, method: '', note: '' })
const tasks = [
  t('a', 5000, 'verified', '2026-08-20T10:00:00'),
  t('b', 3000, 'verified', '2026-09-15T10:00:00'),
  t('c', 4000, 'verified', '2026-10-05T10:00:00'),
  t('d', 2500.5, 'verified', '2026-10-18T10:00:00'),
  t('e', 9999, 'unverified', null),
  t('f', 7777, 'submitted', null),
  t('g', 1111, 'assigned', null),
]
const payouts = [p(5000, '2026-09-01T10:00:00'), p(2000, '2026-10-02T10:00:00')]
const s = summarizePay(tasks as any, payouts as any, new Date('2026-10-22T12:00:00'))
let bad = 0
const ok = (n: string, c: boolean) => { console.log((c ? 'PASS ' : 'FAIL ') + n, c ? '' : JSON.stringify(s)); if (!c) bad++ }
ok('only verified work counts: earned 14500.50', s.totalEarned === 14500.5)
ok('total paid 7000', s.totalPaid === 7000)
ok('balance owed 7500.50', s.balance === 7500.5)
ok('this month (Oct) earned 6500.50', s.monthEarned === 6500.5)
ok('this month paid 2000', s.monthPaid === 2000)
ok('months listed newest first, with Aug', s.months.map(m => m.key).join() === '2026-10,2026-09,2026-08')
const empty = summarizePay([], [], new Date('2026-10-22T12:00:00'))
ok('new member with nothing: all zero', empty.balance === 0 && empty.months.length === 1 && empty.monthEarned === 0)
const re = summarizePay(tasks.map(x => x.id === 'd' ? { ...x, status: 'unverified', verified_at: null } : x) as any, payouts as any, new Date('2026-10-22T12:00:00'))
ok('a task changed to unverified stops earning', re.totalEarned === 12000)
console.log(bad ? bad + ' FAILED' : 'ALL PASSED')
