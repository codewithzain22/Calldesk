import type { Payout, Task } from './types'

export interface MonthRow {
  key: string // 2026-10
  label: string // October 2026
  earned: number
  paid: number
}

export interface PaySummary {
  totalEarned: number
  totalPaid: number
  balance: number // earned minus paid: what the member should still receive
  monthEarned: number
  monthPaid: number
  months: MonthRow[]
}

const round2 = (n: number) => Math.round(n * 100) / 100
const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
const monthLabel = (d: Date) => d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })

// Only Verified work earns pay, counted in the month it was verified.
// Payouts count in the month they were paid. Months follow the device's local time.
export function summarizePay(tasks: Task[], payouts: Payout[], now = new Date()): PaySummary {
  const rows = new Map<string, MonthRow>()
  const row = (d: Date) => {
    const key = monthKey(d)
    if (!rows.has(key)) rows.set(key, { key, label: monthLabel(d), earned: 0, paid: 0 })
    return rows.get(key)!
  }
  let totalEarned = 0
  let totalPaid = 0

  for (const t of tasks) {
    if (t.status !== 'verified' || !t.verified_at) continue
    totalEarned += Number(t.pay_amount)
    row(new Date(t.verified_at)).earned += Number(t.pay_amount)
  }
  for (const p of payouts) {
    totalPaid += Number(p.amount)
    row(new Date(p.paid_at)).paid += Number(p.amount)
  }

  const current = row(now)
  const months = [...rows.values()]
    .sort((a, b) => b.key.localeCompare(a.key))
    .map((m) => ({ ...m, earned: round2(m.earned), paid: round2(m.paid) }))

  return {
    totalEarned: round2(totalEarned),
    totalPaid: round2(totalPaid),
    balance: round2(totalEarned - totalPaid),
    monthEarned: round2(current.earned),
    monthPaid: round2(current.paid),
    months,
  }
}
