import type { TaskStatus } from './types'

const cls: Record<TaskStatus, string> = {
  assigned: 'border-line text-mute',
  submitted: 'border-signal bg-signal/15 text-signal',
  verified: 'border-brand bg-brand text-brand-ink',
  unverified: 'border-danger text-danger',
}
const label: Record<TaskStatus, string> = {
  assigned: 'To do',
  submitted: 'Submitted',
  verified: 'Verified',
  unverified: 'Unverified',
}

export function TaskBadge({ status }: { status: TaskStatus }) {
  return (
    <span className={`inline-block whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cls[status]}`}>
      {label[status]}
    </span>
  )
}

export function fmtDate(iso: string | null | undefined) {
  return iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : ''
}

export const pkr = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'PKR', minimumFractionDigits: 0, maximumFractionDigits: 2 })
    .format(n)
    .replace(/\u00a0/g, ' ')
