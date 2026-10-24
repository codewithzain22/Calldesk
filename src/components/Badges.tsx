import type { Outcome, ProjectStatus, Stage } from '../types'
import { OUTCOMES, PROJECT_STATUSES, STAGES } from '../types'

const stageCls: Record<Stage, string> = {
  new: 'border-line text-mute',
  contacted: 'border-brand text-brand',
  interested: 'border-signal bg-signal/15 text-signal',
  won: 'border-brand bg-brand text-brand-ink',
  lost: 'border-danger text-danger',
}

const outcomeCls: Record<Outcome, string> = {
  interested: 'border-brand bg-brand/10 text-brand',
  no_answer: 'border-line text-mute',
  call_back: 'border-signal bg-signal/15 text-signal',
  rejected: 'border-danger text-danger',
}

const base = 'inline-block whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold'

export function StageBadge({ stage }: { stage: Stage }) {
  return <span className={`${base} ${stageCls[stage]}`}>{STAGES.find((s) => s.value === stage)?.label}</span>
}

export function OutcomeBadge({ outcome }: { outcome: Outcome }) {
  return <span className={`${base} ${outcomeCls[outcome]}`}>{OUTCOMES.find((o) => o.value === outcome)?.label}</span>
}

const projectCls: Record<ProjectStatus, string> = {
  not_started: 'border-line text-mute',
  in_progress: 'border-brand text-brand',
  review: 'border-signal bg-signal/15 text-signal',
  completed: 'border-brand bg-brand/10 text-brand',
  delivered: 'border-brand bg-brand text-brand-ink',
}

export function ProjectStatusBadge({ status }: { status: ProjectStatus }) {
  return <span className={`${base} ${projectCls[status]}`}>{PROJECT_STATUSES.find((s) => s.value === status)?.label}</span>
}
