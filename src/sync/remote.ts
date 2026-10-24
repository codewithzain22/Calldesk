import { supabase, sessionIdOf } from '../lib/supabase'
import { AuthError, NetworkError, type Remote, type RemoteRow, type PushResult, type SessionCheck } from './engine'

interface Failure {
  message?: string
  code?: string
}

function fail(error: Failure, status?: number): Error {
  const msg = error.message ?? 'Request failed'
  if (/fetch|network|load failed|timeout|abort/i.test(msg) || status === 0) return new NetworkError(msg)
  if (status === 401 || status === 403 || error.code === '42501' || /not allowed|permission denied|row-level security|jwt|not signed in/i.test(msg))
    return new AuthError(msg)
  return new Error(msg)
}

export function createSupabaseRemote(): Remote {
  return {
    async push(id, kind, data, base): Promise<PushResult> {
      const res = await supabase.rpc('push_record', { p_id: id, p_kind: kind, p_data: data, p_base: base })
      if (res.error) throw fail(res.error, res.status)
      return res.data as PushResult
    },

    async pull(after, limit): Promise<RemoteRow[]> {
      const res = await supabase
        .from('records')
        .select('id,kind,data,version,seq')
        .gt('seq', after)
        .order('seq', { ascending: true })
        .limit(limit)
      if (res.error) throw fail(res.error, res.status)
      return (res.data ?? []) as RemoteRow[]
    },

    async checkSession(): Promise<SessionCheck> {
      // getSession also refreshes an expired login when the internet is back.
      const { data } = await supabase.auth.getSession()
      const session = data.session
      if (!session) return 'unknown'
      const mine = sessionIdOf(session.access_token)
      const res = await supabase
        .from('profiles')
        .select('active, active_sessions')
        .eq('id', session.user.id)
        .maybeSingle()
      if (res.error) throw fail(res.error, res.status)
      if (!res.data) return 'unknown'
      if (!res.data.active) return 'disabled'
      return mine && (res.data.active_sessions as string[]).includes(mine) ? 'ok' : 'other-device'
    },
  }
}
