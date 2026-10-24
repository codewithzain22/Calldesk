import { db } from '../db'
import { round2 } from './format'
import type { Payment, PaymentInput, Project, ProjectInput, ProjectStatus } from '../types'

export interface Money {
  paid: number
  balance: number
  advanceDue: number
  advancePaid: boolean
}

export function summarize(project: Project, payments: Payment[]): Money {
  const paid = round2(payments.reduce((sum, p) => sum + p.amount, 0))
  const advanceDue = round2((project.price * project.advancePercent) / 100)
  return {
    paid,
    balance: round2(Math.max(project.price - paid, 0)),
    advanceDue,
    advancePaid: paid >= advanceDue,
  }
}

export async function saveProject(input: ProjectInput, id?: string): Promise<string> {
  const now = Date.now()
  if (id) {
    await db.projects.update(id, { ...input, updatedAt: now })
    return id
  }
  const newId = crypto.randomUUID()
  await db.transaction('rw', db.projects, db.leads, async () => {
    await db.projects.add({ ...input, id: newId, createdAt: now, updatedAt: now })
    // A lead that becomes a project is a won lead.
    await db.leads.update(input.leadId, { stage: 'won', updatedAt: now })
  })
  return newId
}

// The website is handed over only after every dollar is paid.
export async function setProjectStatus(project: Project, status: ProjectStatus) {
  if (status === 'delivered') {
    const payments = (await db.payments.where('projectId').equals(project.id).toArray()).filter((p) => !p.deletedAt)
    const { balance } = summarize(project, payments)
    if (balance > 0) {
      throw new Error('The client still has a balance to pay. Record the final payment before marking this as delivered.')
    }
  }
  await db.projects.update(project.id, { status, updatedAt: Date.now() })
}

export async function deleteProject(id: string) {
  const now = Date.now()
  await db.transaction('rw', db.projects, db.payments, async () => {
    await db.projects.update(id, { deletedAt: now, updatedAt: now })
    await db.payments.where('projectId').equals(id).modify({ deletedAt: now, updatedAt: now })
  })
}

export async function addPayment(project: Project, input: PaymentInput) {
  const now = Date.now()
  await db.payments.add({
    ...input,
    id: crypto.randomUUID(),
    projectId: project.id,
    currency: project.currency,
    createdAt: now,
    updatedAt: now,
  })
}

export async function deletePayment(id: string) {
  const now = Date.now()
  await db.payments.update(id, { deletedAt: now, updatedAt: now })
}
