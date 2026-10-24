import { db } from '../db'
import { downloadCsv } from './csv'
import { PAYMENT_KIND_LABEL, PAYMENT_METHOD_LABEL, PROJECT_STATUSES, STAGES, OUTCOMES, LIKES_LABEL, WEBSITE_NEED_LABEL } from '../types'
import { summarize } from './projects'

const when = (ts?: number) => (ts ? new Date(ts).toLocaleString('en-GB', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }) : '')
const day = (ts?: number) => (ts ? new Date(ts).toLocaleDateString('en-GB', { year: 'numeric', month: '2-digit', day: '2-digit' }) : '')
const stamp = () => new Date().toISOString().slice(0, 10)
const label = <T extends string>(list: { value: T; label: string }[], v: T) => list.find((x) => x.value === v)?.label ?? v

async function live() {
  const leads = (await db.leads.toArray()).filter((l) => !l.deletedAt)
  const byId = new Map(leads.map((l) => [l.id, l]))
  return { leads, byId }
}

export async function exportLeads() {
  const { leads } = await live()
  const calls = (await db.calls.toArray()).filter((c) => !c.deletedAt)
  const rows: (string | number | undefined)[][] = [[
    'Business', 'Business phone', 'Customer', 'Customer phone', 'City', 'Address', 'Website', 'Website address',
    'Stage', 'Expected payment', 'Currency', 'Last call', 'Last outcome', 'Next follow-up', 'Notes', 'Created',
  ]]
  for (const l of leads.sort((a, b) => a.businessName.localeCompare(b.businessName))) {
    const mine = calls.filter((c) => c.leadId === l.id)
    const last = mine.sort((a, b) => b.calledAt - a.calledAt)[0]
    const next = mine.filter((c) => c.followUpAt && !c.followUpDone).sort((a, b) => (a.followUpAt ?? 0) - (b.followUpAt ?? 0))[0]
    rows.push([
      l.businessName, l.businessPhone, l.customerName, l.customerPhone, l.city, l.address,
      WEBSITE_NEED_LABEL[l.websiteNeed], l.websiteUrl, label(STAGES, l.stage), l.expectedAmount, l.currency,
      when(last?.calledAt), last ? label(OUTCOMES, last.outcome) : '', when(next?.followUpAt), l.notes, day(l.createdAt),
    ])
  }
  downloadCsv(`calldesk-leads-${stamp()}.csv`, rows)
  return leads.length
}

export async function exportCalls() {
  const { byId } = await live()
  const calls = (await db.calls.toArray()).filter((c) => !c.deletedAt && byId.has(c.leadId)).sort((a, b) => b.calledAt - a.calledAt)
  const rows: (string | number | undefined)[][] = [['Date and time', 'Business', 'Customer', 'Outcome', 'Website opinion', 'Notes', 'Follow-up', 'Follow-up done']]
  for (const c of calls) {
    const l = byId.get(c.leadId)!
    rows.push([when(c.calledAt), l.businessName, l.customerName, label(OUTCOMES, c.outcome), LIKES_LABEL[c.likesWebsite], c.notes, when(c.followUpAt), c.followUpAt ? (c.followUpDone ? 'Yes' : 'No') : ''])
  }
  downloadCsv(`calldesk-calls-${stamp()}.csv`, rows)
  return calls.length
}

export async function exportProjects() {
  const { byId } = await live()
  const projects = (await db.projects.toArray()).filter((p) => !p.deletedAt)
  const payments = (await db.payments.toArray()).filter((p) => !p.deletedAt)
  const rows: (string | number | undefined)[][] = [['Project', 'Business', 'Status', 'Price', 'Currency', 'Advance %', 'Paid', 'Balance', 'Deadline', 'Assigned to', 'Domain', 'Notes']]
  for (const p of projects.sort((a, b) => b.createdAt - a.createdAt)) {
    const m = summarize(p, payments.filter((x) => x.projectId === p.id))
    rows.push([p.title, byId.get(p.leadId)?.businessName, label(PROJECT_STATUSES, p.status), p.price, p.currency, p.advancePercent, m.paid, m.balance, day(p.deadline), p.assignee, p.domain, p.notes])
  }
  downloadCsv(`calldesk-projects-${stamp()}.csv`, rows)
  return projects.length
}

export async function exportPayments() {
  const { byId } = await live()
  const projects = new Map((await db.projects.toArray()).filter((p) => !p.deletedAt).map((p) => [p.id, p]))
  const payments = (await db.payments.toArray()).filter((p) => !p.deletedAt && projects.has(p.projectId)).sort((a, b) => b.paidAt - a.paidAt)
  const rows: (string | number | undefined)[][] = [['Date', 'Project', 'Business', 'Amount', 'Currency', 'Type', 'Paid by', 'Note']]
  for (const p of payments) {
    const proj = projects.get(p.projectId)!
    rows.push([day(p.paidAt), proj.title, byId.get(proj.leadId)?.businessName, p.amount, p.currency, PAYMENT_KIND_LABEL[p.kind], PAYMENT_METHOD_LABEL[p.method], p.note])
  }
  downloadCsv(`calldesk-payments-${stamp()}.csv`, rows)
  return payments.length
}
