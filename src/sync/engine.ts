import { liveQuery } from 'dexie'
import { db, type ConflictRow } from '../db'
import {
  KINDS,
  SENSITIVE,
  clean,
  fromRemote,
  getLocal,
  idOf,
  isSynced,
  keyOf,
  same,
  table,
  toRemote,
  updatedAtOf,
  type Json,
  type Kind,
} from './maps'

export interface PushResult {
  status: 'ok' | 'conflict'
  version: number
  data?: Json
}
export interface RemoteRow {
  id: string
  kind: string
  data: Json
  version: number
  seq: number
}
export type SessionCheck = 'ok' | 'other-device' | 'disabled' | 'unknown'

// The engine talks to the server only through this, so it can be tested without one.
export interface Remote {
  push(id: string, kind: Kind, data: Json, baseVersion: number): Promise<PushResult>
  pull(afterSeq: number, limit: number): Promise<RemoteRow[]>
  checkSession(): Promise<SessionCheck>
}

export class NetworkError extends Error {}
export class AuthError extends Error {}

export interface SyncStatus {
  state: 'idle' | 'syncing' | 'offline' | 'error'
  pending: number
  conflicts: number
  lastSyncAt?: number
  error?: string
}

// ---- tiny key-value store (localStorage in the browser, memory in tests) ----
const memory = new Map<string, string>()
const kv = {
  get: (k: string) => (typeof localStorage !== 'undefined' ? localStorage.getItem(k) : memory.get(k) ?? null),
  set: (k: string, v: string) => (typeof localStorage !== 'undefined' ? localStorage.setItem(k, v) : void memory.set(k, v)),
  remove: (k: string) => (typeof localStorage !== 'undefined' ? localStorage.removeItem(k) : void memory.delete(k)),
}
const CURSOR_KEY = 'calldesk.syncCursor'
const getCursor = () => Number(kv.get(CURSOR_KEY) ?? 0)
const OVERLAP = 100 // re-read a few recent changes so a slow commit is never missed
const PAGE = 500

export function resetCursor() {
  kv.remove(CURSOR_KEY)
}

// ---- status store ----
let status: SyncStatus = { state: 'idle', pending: 0, conflicts: 0 }
const listeners = new Set<() => void>()
export const getStatus = () => status
export function subscribe(fn: () => void) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
function setStatus(patch: Partial<SyncStatus>) {
  status = { ...status, ...patch }
  listeners.forEach((fn) => fn())
}

// ---- what still needs sending ----
interface Dirty {
  kind: Kind
  id: string
  key: string
  rec: Json
  updatedAt: number
  version: number
}

async function scan() {
  const states = new Map((await db.syncState.toArray()).map((s) => [s.key, s]))
  const pendingKeys = new Set(
    (await db.conflicts.where('chosen').equals('pending').toArray()).map((c) => c.recordKey),
  )
  const dirty: Dirty[] = []
  for (const kind of KINDS) {
    for (const rec of await table(kind).toArray()) {
      if (!isSynced(kind, rec)) continue
      const id = idOf(kind, rec)
      const key = keyOf(kind, id)
      const st = states.get(key)
      if (st && updatedAtOf(rec) <= st.pushedUpdatedAt) continue
      if (pendingKeys.has(key)) continue
      dirty.push({ kind, id, key, rec, updatedAt: updatedAtOf(rec), version: st?.version ?? 0 })
    }
  }
  return { dirty, conflicts: pendingKeys.size }
}

// ---- sending ----
async function logConflict(
  d: Dirty,
  remoteVersion: number,
  remote: Json,
  chosen: ConflictRow['chosen'],
  auto: boolean,
) {
  await db.conflicts.add({
    id: crypto.randomUUID(),
    kind: d.kind,
    recordId: d.id,
    recordKey: d.key,
    local: toRemote(d.kind, d.rec),
    remote,
    remoteVersion,
    chosen,
    auto,
    createdAt: Date.now(),
  })
}

// Someone changed the same record. Money and status records wait for you.
// Everything else keeps the newest edit, and the older copy is saved so you can switch back.
// Returns 1 when the local copy must be sent again.
async function resolveConflict(d: Dirty, remoteVersion: number, remote: Json): Promise<number> {
  if (same(toRemote(d.kind, d.rec), remote)) {
    await db.syncState.put({ key: d.key, version: remoteVersion, pushedUpdatedAt: d.updatedAt })
    return 0
  }
  if (SENSITIVE.includes(d.kind)) {
    await logConflict(d, remoteVersion, remote, 'pending', false)
    return 0
  }
  if (d.updatedAt >= (remote.updatedAt ?? 0)) {
    await logConflict(d, remoteVersion, remote, 'local', true)
    await db.syncState.put({ key: d.key, version: remoteVersion, pushedUpdatedAt: -1 })
    return 1
  }
  await logConflict(d, remoteVersion, remote, 'remote', true)
  await db.transaction('rw', db.tables, async () => {
    await table(d.kind).put(fromRemote(d.kind, remote))
    await db.syncState.put({ key: d.key, version: remoteVersion, pushedUpdatedAt: remote.updatedAt ?? 0 })
  })
  return 0
}

async function pushAll(remote: Remote): Promise<number> {
  const { dirty } = await scan()
  let again = 0
  for (const d of dirty) {
    const res = await remote.push(d.id, d.kind, toRemote(d.kind, d.rec), d.version)
    if (res.status === 'ok') {
      // Mark only the version we sent. If the record changed meanwhile, it is still pending.
      await db.syncState.put({ key: d.key, version: res.version, pushedUpdatedAt: d.updatedAt })
    } else {
      again += await resolveConflict(d, res.version, res.data ?? {})
    }
  }
  return again
}

// ---- receiving ----
async function applyRow(row: RemoteRow) {
  if (!KINDS.includes(row.kind as Kind)) return
  const kind = row.kind as Kind
  const key = keyOf(kind, row.id)
  const st = await db.syncState.get(key)
  if (st && row.version <= st.version) return
  const local = await getLocal(kind, row.id)
  // Unsent local edits are never overwritten. The send step reconciles them.
  if (local && (!st || updatedAtOf(local) > st.pushedUpdatedAt)) return
  const waiting = await db.conflicts.where('recordKey').equals(key).filter((c) => c.chosen === 'pending').count()
  if (waiting > 0) return
  await table(kind).put(fromRemote(kind, row.data))
  await db.syncState.put({ key, version: row.version, pushedUpdatedAt: row.data.updatedAt ?? 0 })
}

async function pullAll(remote: Remote) {
  let after = Math.max(0, getCursor() - OVERLAP)
  for (;;) {
    const rows = await remote.pull(after, PAGE)
    if (rows.length === 0) break
    await db.transaction('rw', db.tables, async () => {
      for (const row of rows) await applyRow(row)
    })
    after = rows[rows.length - 1].seq
    kv.set(CURSOR_KEY, String(Math.max(getCursor(), after)))
    if (rows.length < PAGE) break
  }
}

// ---- the sync cycle ----
let remote: Remote | null = null
let onKicked: (reason: 'other-device' | 'disabled') => void = () => {}
let inflight: Promise<void> | null = null
let again = false
let timer: ReturnType<typeof setTimeout> | undefined

async function cycle(r: Remote): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    setStatus({ state: 'offline' })
    return
  }
  setStatus({ state: 'syncing', error: undefined })
  try {
    const session = await r.checkSession()
    if (session === 'other-device' || session === 'disabled') {
      onKicked(session)
      return
    }
    for (let pass = 0; pass < 3; pass++) {
      if ((await pushAll(r)) === 0) break
    }
    await pullAll(r)
    setStatus({ state: 'idle', lastSyncAt: Date.now() })
  } catch (e) {
    if (e instanceof NetworkError) {
      setStatus({ state: 'offline' })
    } else if (e instanceof AuthError) {
      const why = await r.checkSession().catch((): SessionCheck => 'unknown')
      if (why === 'other-device' || why === 'disabled') onKicked(why)
      else setStatus({ state: 'error', error: 'The server refused the request. Sign in again.' })
    } else {
      setStatus({ state: 'error', error: e instanceof Error ? e.message : 'Sync failed' })
    }
  } finally {
    const { dirty, conflicts } = await scan()
    setStatus({ pending: dirty.length, conflicts })
  }
}

// Runs one full cycle. If a cycle is already running, another follows it, and the returned
// promise finishes only when everything asked for so far has been sent and received.
export function syncNow(): Promise<void> {
  const r = remote
  if (!r) return Promise.resolve()
  if (inflight) {
    again = true
    return inflight
  }
  inflight = (async () => {
    do {
      again = false
      await cycle(r)
    } while (again && remote === r)
  })().finally(() => {
    inflight = null
  })
  return inflight
}

function schedule(delay: number) {
  clearTimeout(timer)
  timer = setTimeout(() => void syncNow(), delay)
}

// ---- start and stop ----
let stop: (() => void) | null = null

export function startSync(r: Remote, handlers: { onKicked: (reason: 'other-device' | 'disabled') => void }) {
  stopSync()
  remote = r
  onKicked = handlers.onKicked

  // Any change made on this device is noticed and sent a moment later.
  const sub = liveQuery(async () => {
    const { dirty, conflicts } = await scan()
    return { pending: dirty.length, conflicts }
  }).subscribe({
    next: (v) => {
      setStatus(v)
      if (v.pending > 0) schedule(1500)
    },
    error: () => {},
  })

  const interval = setInterval(() => schedule(0), 30000)
  const wake = () => schedule(0)
  const sleep = () => setStatus({ state: 'offline' })
  const visible = () => document.visibilityState === 'visible' && schedule(0)
  window.addEventListener('online', wake)
  window.addEventListener('offline', sleep)
  document.addEventListener('visibilitychange', visible)
  schedule(0)

  stop = () => {
    sub.unsubscribe()
    clearInterval(interval)
    clearTimeout(timer)
    window.removeEventListener('online', wake)
    window.removeEventListener('offline', sleep)
    document.removeEventListener('visibilitychange', visible)
  }
}

export function stopSync() {
  stop?.()
  stop = null
  remote = null
}

export const triggerSync = () => schedule(0)

// ---- the user's choice on a conflict ----
export async function chooseVersion(c: ConflictRow, choice: 'local' | 'remote') {
  await db.transaction('rw', db.tables, async () => {
    if (choice === 'remote') {
      await table(c.kind as Kind).put(fromRemote(c.kind as Kind, c.remote))
      await db.syncState.put({ key: c.recordKey, version: c.remoteVersion, pushedUpdatedAt: c.remote.updatedAt ?? 0 })
    } else {
      // Newer timestamp makes it pending again, to be sent on top of the server's version.
      const data = clean({ ...c.local, updatedAt: Date.now() })
      await table(c.kind as Kind).put(fromRemote(c.kind as Kind, data))
      await db.syncState.put({ key: c.recordKey, version: c.remoteVersion, pushedUpdatedAt: -1 })
    }
    await db.conflicts.update(c.id, { chosen: choice })
  })
  triggerSync()
}

export async function wipeLocalData() {
  await db.transaction('rw', db.tables, async () => {
    for (const t of db.tables) await t.clear()
  })
  resetCursor()
}
