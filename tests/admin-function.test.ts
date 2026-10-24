// Runs the edge function with a fake Deno and a fake Supabase.
const calls: string[] = []
const profiles: Record<string, any> = {
  adminId: { role: 'admin', active: true, active_sessions: ['S-ADMIN'] },
  memberId: { role: 'member', active: true, active_sessions: ['S-MEM'] },
  mgrId: { role: 'manager', active: true, active_sessions: ['S-MGR'] },
}
const tokenFor = (sid: string) => 'h.' + Buffer.from(JSON.stringify({ session_id: sid })).toString('base64url') + '.s'
const userOf: Record<string, string> = {}
for (const [uid, sid] of [['adminId','S-ADMIN'],['memberId','S-MEM'],['mgrId','S-MGR'],['adminId','S-OLD']]) userOf[tokenFor(sid)] = uid
;(globalThis as any).__fake = {
  createClient: () => ({
    auth: {
      getUser: async (t: string) => userOf[t] ? { data: { user: { id: userOf[t] } }, error: null } : { data: { user: null }, error: { message: 'bad' } },
      admin: {
        createUser: async (a: any) => { calls.push('createUser ' + a.email + ' confirm=' + a.email_confirm); profiles['newId'] = { role: 'member', active: true, active_sessions: [] }; return { data: { user: { id: 'newId' } }, error: null } },
        updateUserById: async (id: string, a: any) => { calls.push('updateUser ' + id + ' pw=' + !!a.password); return { error: null } },
      },
    },
    from: (_t: string) => {
      let filterId = ''
      const api: any = {
        select: () => api, eq: (_c: string, v: string) => { filterId = v; return api },
        maybeSingle: async () => ({ data: profiles[filterId] ?? null }),
        update: (patch: any) => ({ eq: async (_c: string, v: string) => { calls.push('profile update ' + v + ' ' + JSON.stringify(patch)); Object.assign(profiles[v], patch); return { error: null } } }),
      }
      return api
    },
  }),
}
let handler: any
;(globalThis as any).Deno = { env: { get: (k: string) => ({ SUPABASE_URL: 'http://x', SUPABASE_SERVICE_ROLE_KEY: 'svc' } as any)[k] }, serve: (h: any) => { handler = h } }
await import('../supabase/functions/admin-users/index.ts')
const call = async (token: string, body: any) => {
  const r = await handler(new Request('http://f', { method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: JSON.stringify(body) }))
  return { status: r.status, body: await r.json() }
}
let bad = 0
const ok = (n: string, c: boolean) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) bad++ }
const admin = tokenFor('S-ADMIN')
let r = await call('garbage', { action: 'create_user' }); ok('not signed in -> 401', r.status === 401)
r = await call(tokenFor('S-MEM'), { action: 'create_user', email: 'a@b.com', password: '12345678', full_name: 'A' }); ok('member cannot create accounts -> 403', r.status === 403)
r = await call(tokenFor('S-MGR'), { action: 'create_user', email: 'a@b.com', password: '12345678', full_name: 'A' }); ok('manager cannot create accounts -> 403', r.status === 403)
r = await call(tokenFor('S-OLD'), { action: 'create_user', email: 'a@b.com', password: '12345678', full_name: 'A' }); ok('admin on an old kicked device -> 403', r.status === 403)
r = await call(admin, { action: 'create_user', email: 'bad', password: '12345678', full_name: 'A' }); ok('bad email -> 400', r.status === 400)
r = await call(admin, { action: 'create_user', email: 'a@b.com', password: 'short', full_name: 'A' }); ok('short password -> 400', r.status === 400)
r = await call(admin, { action: 'create_user', email: 'Ali@Example.com', password: 'longenough1', full_name: 'Ali Raza', role: 'manager', phone: '0300', joined_at: '2026-10-01' })
ok('admin creates member -> ok', r.status === 200 && r.body.id === 'newId')
ok('account created with lowercase email and auto-confirm', calls.includes('createUser ali@example.com confirm=true'))
ok('profile filled: name, role, phone', profiles.newId.full_name === 'Ali Raza' && profiles.newId.role === 'manager' && profiles.newId.phone === '0300')
r = await call(admin, { action: 'reset_password', id: 'newId', password: 'brandnew99' }); ok('reset password ok and signs member out', r.status === 200 && profiles.newId.active_sessions.length === 0)
r = await call(admin, { action: 'reset_password', id: 'adminId', password: 'brandnew99' }); ok('cannot reset admin password here -> 400', r.status === 400)
r = await call(admin, { action: 'delete_everything' }); ok('unknown action -> 400', r.status === 400)
console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0)
