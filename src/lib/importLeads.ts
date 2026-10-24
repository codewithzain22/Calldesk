import { db } from '../db'
import type { Currency, Lead } from '../types'

export type FieldKey =
  | 'businessName' | 'businessPhone' | 'customerName' | 'customerPhone'
  | 'city' | 'address' | 'websiteUrl' | 'notes' | 'expectedAmount'

export const FIELDS: { key: FieldKey; label: string; aliases: string[] }[] = [
  { key: 'businessName', label: 'Business name', aliases: ['business name', 'business', 'company name', 'company', 'shop', 'organization', 'organisation'] },
  { key: 'businessPhone', label: 'Business phone', aliases: ['business phone', 'business number', 'company phone', 'office phone', 'phone number', 'phone', 'mobile', 'contact number', 'number', 'tel'] },
  { key: 'customerName', label: 'Customer name', aliases: ['customer name', 'owner name', 'owner', 'contact name', 'contact person', 'client name', 'client', 'name'] },
  { key: 'customerPhone', label: 'Customer phone', aliases: ['customer phone', 'customer number', 'owner phone', 'owner number', 'personal phone', 'whatsapp number', 'whatsapp', 'cell'] },
  { key: 'city', label: 'City', aliases: ['city', 'town', 'location'] },
  { key: 'address', label: 'Address', aliases: ['address', 'street'] },
  { key: 'websiteUrl', label: 'Website', aliases: ['website', 'web site', 'url', 'site', 'web'] },
  { key: 'notes', label: 'Notes', aliases: ['notes', 'note', 'comments', 'comment', 'remarks'] },
  { key: 'expectedAmount', label: 'Expected payment', aliases: ['expected payment', 'price', 'amount', 'budget', 'value'] },
]

export type Mapping = Record<FieldKey, number> // column index, or -1 for none

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

export function guessMapping(headers: string[]): Mapping {
  const h = headers.map(norm)
  const used = new Set<number>()
  const mapping = Object.fromEntries(FIELDS.map((f) => [f.key, -1])) as Mapping

  // Exact header matches first, then headers that contain the words.
  for (const exact of [true, false]) {
    for (const f of FIELDS) {
      if (mapping[f.key] !== -1) continue
      const idx = h.findIndex((name, i) => !used.has(i) && f.aliases.some((a) => (exact ? name === a : name.includes(a))))
      if (idx !== -1) {
        mapping[f.key] = idx
        used.add(idx)
      }
    }
  }
  // A sheet with only "Name" and "Phone" almost always means business name and phone.
  if (mapping.businessName === -1 && mapping.customerName !== -1 && h[mapping.customerName] === 'name') {
    mapping.businessName = mapping.customerName
    mapping.customerName = -1
  }
  return mapping
}

const digits = (s: string) => s.replace(/\D/g, '')
// The last 10 digits identify a number whether it is written 0300..., +92 300... or 92300...
export const phoneKey = (s: string) => {
  const d = digits(s)
  return d.length >= 7 ? d.slice(-10) : ''
}

export interface Candidate {
  businessName: string
  businessPhone: string
  customerName: string
  customerPhone: string
  city: string
  address: string
  websiteUrl: string
  notes: string
  expectedAmount?: number
}

export interface Analysis {
  good: Candidate[]
  missing: number // no business name or no usable phone
  duplicates: number // phone already in the app, or repeated in the file
}

export const MAX_ROWS = 5000

export function analyze(rows: string[][], mapping: Mapping, existingPhones: Set<string>): Analysis {
  const get = (r: string[], k: FieldKey) => (mapping[k] >= 0 ? (r[mapping[k]] ?? '').trim() : '')
  const seen = new Set(existingPhones)
  const good: Candidate[] = []
  let missing = 0
  let duplicates = 0

  for (const r of rows.slice(0, MAX_ROWS)) {
    const c: Candidate = {
      businessName: get(r, 'businessName'),
      businessPhone: get(r, 'businessPhone'),
      customerName: get(r, 'customerName'),
      customerPhone: get(r, 'customerPhone'),
      city: get(r, 'city'),
      address: get(r, 'address'),
      websiteUrl: get(r, 'websiteUrl'),
      notes: get(r, 'notes'),
    }
    const amount = get(r, 'expectedAmount').replace(/[^0-9.]/g, '')
    if (amount && !Number.isNaN(Number(amount))) c.expectedAmount = Number(amount)

    const keys = [c.businessPhone, c.customerPhone].map(phoneKey).filter(Boolean)
    if (!c.businessName || keys.length === 0) {
      missing++
      continue
    }
    if (keys.some((k) => seen.has(k))) {
      duplicates++
      continue
    }
    keys.forEach((k) => seen.add(k))
    good.push(c)
  }
  return { good, missing, duplicates }
}

export async function existingPhoneKeys(): Promise<Set<string>> {
  const set = new Set<string>()
  for (const l of await db.leads.toArray()) {
    if (l.deletedAt) continue
    for (const p of [l.businessPhone, l.customerPhone]) {
      const k = phoneKey(p)
      if (k) set.add(k)
    }
  }
  return set
}

export async function importLeads(candidates: Candidate[], currency: Currency): Promise<number> {
  const now = Date.now()
  const leads: Lead[] = candidates.map((c) => ({
    id: crypto.randomUUID(),
    ...c,
    websiteNeed: c.websiteUrl ? 'improve_existing' : 'build_new',
    currency,
    stage: 'new',
    createdAt: now,
    updatedAt: now,
  }))
  await db.leads.bulkAdd(leads)
  return leads.length
}
