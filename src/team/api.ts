import { supabase } from '../lib/supabase'
import type { Member, Payout, Task } from './types'

function problem(error: { message?: string }, fallback = 'Something went wrong.'): Error {
  const m = error.message ?? fallback
  if (/fetch|network|load failed/i.test(m)) return new Error('No internet. This needs a connection.')
  if (/not allowed|permission denied|row-level security/i.test(m)) return new Error('You are not allowed to do this, or you signed in on another device.')
  return new Error(m)
}

function must<T>(res: { data: T | null; error: { message?: string } | null }): T {
  if (res.error) throw problem(res.error)
  return res.data as T
}

export async function listMembers(): Promise<Member[]> {
  return must(await supabase.from('profiles').select('*').order('created_at', { ascending: true })) ?? []
}

export async function listTasks(memberId?: string): Promise<Task[]> {
  let q = supabase.from('tasks').select('*').order('assigned_at', { ascending: false })
  if (memberId) q = q.eq('member_id', memberId)
  return must(await q) ?? []
}

export async function listPayouts(memberId?: string): Promise<Payout[]> {
  let q = supabase.from('payouts').select('*').order('paid_at', { ascending: false })
  if (memberId) q = q.eq('member_id', memberId)
  return must(await q) ?? []
}

export interface NewTask {
  member_id: string
  project_id: string | null
  title: string
  details: string
  deadline: string | null
  pay_amount: number
}

export async function assignTask(t: NewTask): Promise<Task> {
  return must(await supabase.from('tasks').insert(t).select().single())
}

export async function deleteTask(id: string) {
  const res = await supabase.from('tasks').delete().eq('id', id)
  if (res.error) throw problem(res.error)
}

export async function reviewTask(id: string, status: 'verified' | 'unverified', note: string) {
  const res = await supabase.rpc('review_task', { p_id: id, p_status: status, p_note: note })
  if (res.error) throw problem(res.error)
}

export async function submitTask(id: string) {
  const res = await supabase.rpc('submit_task', { p_id: id })
  if (res.error) throw problem(res.error)
}

export async function recordPayout(p: { member_id: string; amount: number; paid_at: string; method: string; note: string }) {
  const res = await supabase.from('payouts').insert(p)
  if (res.error) throw problem(res.error)
}

export async function deletePayout(id: string) {
  const res = await supabase.from('payouts').delete().eq('id', id)
  if (res.error) throw problem(res.error)
}

export async function updateMember(id: string, f: { full_name: string; phone: string; joined_at: string; role: 'member' | 'manager' | null }) {
  const res = await supabase.rpc('admin_update_profile', {
    p_id: id,
    p_full_name: f.full_name,
    p_phone: f.phone,
    p_joined_at: f.joined_at,
    p_role: f.role,
  })
  if (res.error) throw problem(res.error)
}

export async function setMemberActive(id: string, active: boolean) {
  const res = await supabase.rpc('admin_set_active', { p_id: id, p_active: active })
  if (res.error) throw problem(res.error)
}

// Creating accounts and resetting passwords needs the server's secret key, so it runs in a Supabase Edge Function.
export async function adminFunction(payload: Record<string, unknown>): Promise<{ id?: string }> {
  const { data, error } = await supabase.functions.invoke('smart-processor', { body: payload })
  if (error) {
    const ctx = (error as { context?: Response }).context
    if (ctx && typeof ctx.json === 'function') {
      if (ctx.status === 404) throw new Error('The admin function is not set up yet. Follow SETUP-STAGE7.md, step 3.')
      const body = await ctx.json().catch(() => null)
      if (body?.error) throw new Error(body.error)
    }
    if (/fetch|network/i.test(error.message)) throw new Error('No internet. This needs a connection.')
    throw new Error('The admin function failed. Check that it is set up (SETUP-STAGE7.md, step 3).')
  }
  return (data ?? {}) as { id?: string }
}

export function randomPassword(length = 12): string {
  const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789'
  const bytes = crypto.getRandomValues(new Uint32Array(length))
  return Array.from(bytes, (b) => chars[b % chars.length]).join('')
}
