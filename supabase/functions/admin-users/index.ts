// CallDesk admin function: creates team member accounts and resets their passwords.
// It runs on Supabase's servers, because only the server may use the secret key.
// Only the admin, signed in on their current device, can use it.
import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

function sessionIdOf(token: string): string | null {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    return JSON.parse(atob(part)).session_id ?? null
  } catch {
    return null
  }
}

const emailOk = (v: unknown): v is string => typeof v === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405)

  try {
    const url = Deno.env.get('SUPABASE_URL')
    const key = Deno.env.get('ADMIN_SECRET_KEY') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!url || !key) return json({ error: 'The server key is missing. See the setup guide.' }, 500)
    const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })

    // 1. Who is calling?
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
    const { data: caller, error: callerError } = await admin.auth.getUser(token)
    if (callerError || !caller.user) return json({ error: 'You are not signed in.' }, 401)

    // 2. Is the caller the admin, on their current device?
    const { data: me } = await admin
      .from('profiles')
      .select('role, active, active_sessions')
      .eq('id', caller.user.id)
      .maybeSingle()
    const sid = sessionIdOf(token)
    if (!me || me.role !== 'admin' || !me.active || !sid || !(me.active_sessions ?? []).includes(sid)) {
      return json({ error: 'Only the admin can do this.' }, 403)
    }

    const body = await req.json().catch(() => ({}))

    if (body.action === 'create_user') {
      const email = String(body.email ?? '').trim().toLowerCase()
      const password = String(body.password ?? '')
      const fullName = String(body.full_name ?? '').trim()
      const role = body.role === 'manager' ? 'manager' : 'member'
      if (!emailOk(email)) return json({ error: 'Enter a valid email address.' }, 400)
      if (password.length < 8) return json({ error: 'The password must be at least 8 characters.' }, 400)
      if (!fullName) return json({ error: 'Enter the member\u2019s name.' }, 400)

      const created = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName },
      })
      if (created.error || !created.data.user) {
        return json({ error: created.error?.message ?? 'Could not create the account.' }, 400)
      }
      // A database trigger already made the profile as a plain member. Fill in the details.
      const update = await admin
        .from('profiles')
        .update({
          full_name: fullName,
          role,
          phone: String(body.phone ?? '').trim(),
          joined_at: body.joined_at ? new Date(body.joined_at).toISOString() : new Date().toISOString(),
        })
        .eq('id', created.data.user.id)
      if (update.error) return json({ error: update.error.message }, 500)
      return json({ ok: true, id: created.data.user.id })
    }

    if (body.action === 'reset_password') {
      const id = String(body.id ?? '')
      const password = String(body.password ?? '')
      if (password.length < 8) return json({ error: 'The password must be at least 8 characters.' }, 400)
      const { data: target } = await admin.from('profiles').select('role').eq('id', id).maybeSingle()
      if (!target) return json({ error: 'Member not found.' }, 404)
      if (target.role === 'admin') return json({ error: 'Change the admin password in Supabase.' }, 400)
      const res = await admin.auth.admin.updateUserById(id, { password })
      if (res.error) return json({ error: res.error.message }, 400)
      // The new password signs them out of every device.
      await admin.from('profiles').update({ active_sessions: [] }).eq('id', id)
      return json({ ok: true })
    }

    return json({ error: 'Unknown action.' }, 400)
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'Something went wrong.' }, 500)
  }
})
