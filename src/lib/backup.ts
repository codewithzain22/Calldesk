import { db } from '../db'
import { listMembers, listPayouts, listTasks } from '../team/api'
import { supabase } from '../lib/supabase'
import { triggerSync } from '../sync/engine'

const LAST_KEY = 'calldesk.lastBackup'
const TABLES = ['leads', 'calls', 'meetings', 'projects', 'payments', 'invoices'] as const

export const lastBackupAt = (): number | null => {
  const v = localStorage.getItem(LAST_KEY)
  return v ? Number(v) : null
}

export interface BackupFile {
  app: 'calldesk'
  format: 1
  createdAt: string
  counts: Record<string, number>
  data: Record<string, unknown[]>
}

// Everything in one file: business records on this device, plus the team, work and pay from the server.
export async function createBackup(includeTeam: boolean): Promise<{ file: BackupFile; teamIncluded: boolean }> {
  const data: Record<string, unknown[]> = {}
  for (const name of TABLES) data[name] = await db.table(name).toArray()
  data.settings = await db.settings.toArray()

  let teamIncluded = false
  if (includeTeam && navigator.onLine) {
    try {
      data.team_members = await listMembers()
      data.team_tasks = await listTasks()
      data.team_payouts = await listPayouts()
      teamIncluded = true
    } catch {
      /* the business records are still saved */
    }
  }
  const counts = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v.length]))
  const file: BackupFile = { app: 'calldesk', format: 1, createdAt: new Date().toISOString(), counts, data }
  return { file, teamIncluded }
}

export async function downloadBackup(includeTeam: boolean) {
  const { file, teamIncluded } = await createBackup(includeTeam)
  const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `calldesk-backup-${new Date().toISOString().slice(0, 10)}.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
  localStorage.setItem(LAST_KEY, String(Date.now()))
  return { counts: file.counts, teamIncluded }
}

export function readBackup(text: string): BackupFile {
  let parsed: BackupFile
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('This file is not a CallDesk backup.')
  }
  if (parsed.app !== 'calldesk' || parsed.format !== 1 || typeof parsed.data !== 'object') {
    throw new Error('This file is not a CallDesk backup.')
  }
  return parsed
}

// Puts the saved records back. Nothing is deleted: records made after the backup stay.
// Restored records count as new changes, so they are sent to the server like any edit.
export async function restoreBackup(file: BackupFile, isAdmin: boolean) {
  const now = Date.now()
  const restored: Record<string, number> = {}
  await db.transaction('rw', db.tables, async () => {
    for (const name of TABLES) {
      const rows = (file.data[name] ?? []) as Record<string, unknown>[]
      await db.table(name).bulkPut(rows.map((r) => ({ ...r, updatedAt: now })))
      restored[name] = rows.length
    }
    const settings = (file.data.settings ?? []) as { key: string; value: unknown }[]
    await db.settings.bulkPut(settings.filter((s) => s.key === 'business').map((s) => ({ ...s, updatedAt: now })))
    restored.settings = settings.length
  })

  // Work and pay live on the server. The admin can put them back too.
  let teamRestored = false
  if (isAdmin && navigator.onLine) {
    const tasks = (file.data.team_tasks ?? []) as Record<string, unknown>[]
    const payouts = (file.data.team_payouts ?? []) as Record<string, unknown>[]
    if (tasks.length) {
      const res = await supabase.from('tasks').upsert(tasks)
      if (res.error) throw new Error('Business records were restored, but work assignments could not be: ' + res.error.message)
    }
    if (payouts.length) {
      const res = await supabase.from('payouts').upsert(payouts)
      if (res.error) throw new Error('Business records were restored, but team payments could not be: ' + res.error.message)
    }
    teamRestored = tasks.length + payouts.length > 0
  }
  triggerSync()
  return { restored, teamRestored }
}
