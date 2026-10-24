import type { Table } from 'dexie'
import { db } from '../db'

export type Kind = 'lead' | 'call' | 'meeting' | 'project' | 'payment' | 'invoice' | 'setting'
export const KINDS: Kind[] = ['lead', 'call', 'meeting', 'project', 'payment', 'invoice', 'setting']

// Money and status records are never merged automatically: you decide.
export const SENSITIVE: Kind[] = ['payment', 'project', 'invoice']

export type Json = Record<string, any>

// The business profile is the only setting that syncs. It gets a fixed id.
export const BUSINESS_ID = '00000000-0000-4000-8000-000000000001'

export function table(kind: Kind): Table<any, string> {
  const map: Record<Kind, Table<any, string>> = {
    lead: db.leads,
    call: db.calls,
    meeting: db.meetings,
    project: db.projects,
    payment: db.payments,
    invoice: db.invoices,
    setting: db.settings as Table<any, string>,
  }
  return map[kind]
}

export const idOf = (kind: Kind, rec: Json): string => (kind === 'setting' ? BUSINESS_ID : rec.id)
export const keyOf = (kind: Kind, id: string) => `${kind}:${id}`
export const updatedAtOf = (rec: Json): number => rec.updatedAt ?? 0

// Only these settings leave the device.
export const isSynced = (kind: Kind, rec: Json) => kind !== 'setting' || rec.key === 'business'

// JSON round trip drops undefined fields so local and server copies compare equal.
export const clean = <T>(v: T): T => JSON.parse(JSON.stringify(v))

export function toRemote(kind: Kind, rec: Json): Json {
  if (kind === 'setting') return clean({ id: BUSINESS_ID, key: 'business', value: rec.value, updatedAt: rec.updatedAt ?? 0 })
  return clean(rec)
}

export function fromRemote(kind: Kind, data: Json): Json {
  if (kind === 'setting') return { key: data.key, value: data.value, updatedAt: data.updatedAt ?? 0 }
  return data
}

export async function getLocal(kind: Kind, id: string): Promise<Json | undefined> {
  if (kind === 'setting') return id === BUSINESS_ID ? db.settings.get('business') : undefined
  return table(kind).get(id)
}

function sortKeys(v: any): any {
  if (Array.isArray(v)) return v.map(sortKeys)
  if (v && typeof v === 'object')
    return Object.fromEntries(
      Object.keys(v)
        .sort()
        .map((k) => [k, sortKeys(v[k])]),
    )
  return v
}
export const same = (a: unknown, b: unknown) => JSON.stringify(sortKeys(a)) === JSON.stringify(sortKeys(b))

// A short name for a record, shown when you review a conflict.
export function describe(kind: Kind, data: Json): string {
  switch (kind) {
    case 'lead':
      return `Lead: ${data.businessName ?? ''}`
    case 'call':
      return `Call (${data.outcome ?? ''})`
    case 'meeting':
      return `Meeting (${data.status ?? ''})`
    case 'project':
      return `Project: ${data.title ?? ''}`
    case 'payment':
      return `Payment: ${data.amount ?? ''} ${data.currency ?? ''}`
    case 'invoice':
      return `Invoice ${data.number ?? ''}`
    default:
      return 'Business details'
  }
}
