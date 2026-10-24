export type TaskStatus = 'assigned' | 'submitted' | 'verified' | 'unverified'

export interface Member {
  id: string
  email: string
  full_name: string
  role: 'admin' | 'manager' | 'member'
  active: boolean
  phone: string
  joined_at: string
  created_at: string
}

export interface Task {
  id: string
  member_id: string
  project_id: string | null
  title: string
  details: string
  deadline: string | null
  pay_amount: number
  currency: string
  status: TaskStatus
  admin_note: string
  assigned_at: string
  submitted_at: string | null
  verified_at: string | null
  updated_at: string
}

export interface Payout {
  id: string
  member_id: string
  amount: number
  currency: string
  paid_at: string
  method: string
  note: string
}

export const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
  assigned: 'To do',
  submitted: 'Waiting for review',
  verified: 'Verified',
  unverified: 'Unverified. Fix and send again',
}
