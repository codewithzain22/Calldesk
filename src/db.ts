import Dexie, { type Table } from 'dexie'
import type { Call, Invoice, Lead, Meeting, Payment, Project } from './types'

// A note used only by the "Offline check" on the Today page.
export interface OfflineNote {
  id: string
  text: string
  createdAt: number
}

// What the server last told us about each record, so we know what still needs sending.
export interface SyncStateRow {
  key: string // "kind:recordId"
  version: number
  pushedUpdatedAt: number
}

// Two devices changed the same record. Both versions are kept until you decide.
export interface ConflictRow {
  id: string
  kind: string
  recordId: string
  recordKey: string
  local: Record<string, any>
  remote: Record<string, any>
  remoteVersion: number
  chosen: 'pending' | 'local' | 'remote'
  auto: boolean
  createdAt: number
}

class CallDeskDB extends Dexie {
  notes!: Table<OfflineNote, string>
  leads!: Table<Lead, string>
  calls!: Table<Call, string>
  meetings!: Table<Meeting, string>
  projects!: Table<Project, string>
  payments!: Table<Payment, string>
  invoices!: Table<Invoice, string>
  settings!: Table<{ key: string; value: unknown; updatedAt?: number }, string>
  syncState!: Table<SyncStateRow, string>
  conflicts!: Table<ConflictRow, string>

  constructor() {
    super('calldesk')
    this.version(1).stores({
      notes: 'id, createdAt',
    })
    // Stage 2: leads and calls. Existing notes are kept.
    this.version(2).stores({
      leads: 'id, stage, updatedAt',
      calls: 'id, leadId, calledAt, followUpAt',
    })
    // Stage 3: meetings.
    this.version(3).stores({
      meetings: 'id, leadId, startsAt, status',
    })
    // Stage 4: projects and client payments.
    this.version(4).stores({
      projects: 'id, leadId, status, deadline',
      payments: 'id, projectId, paidAt',
    })
    // Stage 5: invoices and business settings.
    this.version(5).stores({
      invoices: 'id, projectId, number, issuedAt',
      settings: 'key',
    })
    // Stage 6: sync bookkeeping.
    this.version(6).stores({
      syncState: 'key',
      conflicts: 'id, recordKey, chosen',
    })
  }
}

export const db = new CallDeskDB()
