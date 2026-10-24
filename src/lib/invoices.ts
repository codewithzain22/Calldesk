import { db } from '../db'
import { summarize } from './projects'
import type { BusinessProfile, Invoice, Lead, Payment, Project } from '../types'

export async function createInvoice(
  project: Project,
  lead: Lead | null,
  payments: Payment[],
  business: BusinessProfile,
): Promise<Invoice> {
  const now = Date.now()
  const money = summarize(project, payments)
  let invoice!: Invoice
  await db.transaction('rw', db.invoices, async () => {
    // Deleted invoices still count, so a number is never used twice on this device.
    const next = (await db.invoices.count()) + 1
    invoice = {
      id: crypto.randomUUID(),
      projectId: project.id,
      number: `INV-${new Date(now).getFullYear()}-${String(next).padStart(4, '0')}`,
      issuedAt: now,
      snapshot: {
        business,
        client: {
          businessName: lead?.businessName ?? '',
          customerName: lead?.customerName ?? '',
          phone: lead?.customerPhone || lead?.businessPhone || '',
          address: [lead?.address, lead?.city].filter(Boolean).join(', '),
        },
        project: {
          title: project.title,
          price: project.price,
          currency: project.currency,
          advancePercent: project.advancePercent,
          domain: project.domain,
        },
        payments: [...payments]
          .sort((a, b) => a.paidAt - b.paidAt)
          .map((p) => ({ paidAt: p.paidAt, amount: p.amount, kind: p.kind, method: p.method, note: p.note })),
        advanceDue: money.advanceDue,
        paid: money.paid,
        balance: money.balance,
      },
      createdAt: now,
      updatedAt: now,
    }
    await db.invoices.add(invoice)
  })
  return invoice
}

export async function deleteInvoice(id: string) {
  const now = Date.now()
  await db.invoices.update(id, { deletedAt: now, updatedAt: now })
}
