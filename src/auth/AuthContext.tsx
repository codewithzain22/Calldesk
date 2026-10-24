import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import { createSupabaseRemote } from '../sync/remote'
import { getStatus, startSync, stopSync, syncNow, wipeLocalData } from '../sync/engine'

export interface Profile {
  id: string
  email: string
  full_name: string
  role: 'admin' | 'manager' | 'member'
  active: boolean
  allow_two_devices: boolean
  phone?: string
  joined_at?: string
}

type Status = 'loading' | 'signedOut' | 'signedIn'

interface AuthValue {
  status: Status
  profile: Profile | null
  notice: string
  signIn: (email: string, password: string) => Promise<string | null>
  signOut: () => Promise<void>
  setTwoDevices: (value: boolean) => Promise<string | null>
}

const AuthContext = createContext<AuthValue | null>(null)
export const useAuth = () => {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}

const PROFILE_KEY = 'calldesk.profile'
const OWNER_KEY = 'calldesk.owner'

function cachedProfile(userId: string): Profile | null {
  try {
    const p = JSON.parse(localStorage.getItem(PROFILE_KEY) ?? 'null') as Profile | null
    return p && p.id === userId ? p : null
  } catch {
    return null
  }
}
const cacheProfile = (p: Profile) => {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(p))
  } catch {
    /* ignore */
  }
}

async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
  if (error) throw error
  return data as Profile | null
}

function friendlyError(message: string) {
  if (/invalid login/i.test(message)) return 'Wrong email or password.'
  if (/fetch|network/i.test(message)) return 'No internet. You must be online to sign in.'
  if (/email not confirmed/i.test(message)) return 'This email is not confirmed yet. Ask the admin.'
  return message
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading')
  const [profile, setProfile] = useState<Profile | null>(null)
  const [notice, setNotice] = useState('')
  const manualSignOut = useRef(false)

  // The newest login wins. Keep this device's unsent changes, but lock it.
  const kickedOut = useCallback((reason: 'other-device' | 'disabled') => {
    stopSync()
    void supabase.auth.signOut({ scope: 'local' })
    const waiting = getStatus().pending
    setNotice(
      reason === 'disabled'
        ? 'This account has been disabled. Ask the admin.'
        : `You were signed out because this account was opened on another device.${
            waiting > 0 ? ` ${waiting} change${waiting > 1 ? 's' : ''} on this device have not been sent yet. They are kept, and are sent when you sign in again.` : ''
          }`,
    )
    setProfile(null)
    setStatus('signedOut')
  }, [])

  // On app start: restore the saved login, even without internet.
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const { data } = await supabase.auth.getSession()
        const session = data.session
        if (!session) return !cancelled && setStatus('signedOut')
        let p = cachedProfile(session.user.id)
        if (navigator.onLine) {
          try {
            const fresh = await fetchProfile(session.user.id)
            if (fresh) {
              p = fresh
              cacheProfile(fresh)
            }
          } catch {
            /* keep the saved copy */
          }
        }
        if (cancelled) return
        if (!p) {
          setNotice('Connect to the internet to sign in.')
          setStatus('signedOut')
        } else if (!p.active) {
          setNotice('This account has been disabled. Ask the admin.')
          setStatus('signedOut')
        } else {
          setProfile(p)
          setStatus('signedIn')
        }
      } catch {
        if (!cancelled) setStatus('signedOut')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  // If the server cancels this login (another device signed in), say so.
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT' && !manualSignOut.current) {
        stopSync()
        setProfile(null)
        setStatus((s) => {
          if (s === 'signedIn') setNotice('You were signed out. Your account may have been opened on another device. Sign in again. Changes on this device are kept.')
          return 'signedOut'
        })
      }
    })
    return () => data.subscription.unsubscribe()
  }, [])

  // Admin and manager logins sync. Members only check that their login is still the current one.
  useEffect(() => {
    if (status !== 'signedIn' || !profile) return
    if (profile.role !== 'member') {
      startSync(createSupabaseRemote(), { onKicked: kickedOut })
      return () => stopSync()
    }
    const remote = createSupabaseRemote()
    const check = async () => {
      if (!navigator.onLine) return
      try {
        const result = await remote.checkSession()
        if (result === 'other-device' || result === 'disabled') kickedOut(result)
      } catch {
        /* try again later */
      }
    }
    void check()
    const timer = setInterval(() => void check(), 30000)
    return () => clearInterval(timer)
  }, [status, profile, kickedOut])

  const signIn = useCallback(async (email: string, password: string) => {
    manualSignOut.current = false
    const res = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (res.error || !res.data.user) return friendlyError(res.error?.message ?? 'Could not sign in.')
    const userId = res.data.user.id
    const abort = async (message: string) => {
      manualSignOut.current = true
      await supabase.auth.signOut({ scope: 'local' })
      return message
    }

    const claim = await supabase.rpc('claim_session')
    if (claim.error) return abort(/disabled/i.test(claim.error.message) ? 'This account has been disabled. Ask the admin.' : 'Could not start your session. Try again.')

    let p: Profile | null
    try {
      p = await fetchProfile(userId)
    } catch {
      return abort('Could not load your account. Try again.')
    }
    if (!p || !p.active) return abort('This account has been disabled. Ask the admin.')

    // Only one device at a time, unless the admin turned on two devices for their own account.
    if (!p.allow_two_devices) await supabase.auth.signOut({ scope: 'others' })

    // Data on this device belongs to whoever used it first. Never mix two accounts.
    const owner = localStorage.getItem(OWNER_KEY)
    if (owner && owner !== userId) {
      const ok = window.confirm('This device holds data from a different account. It will be removed so the accounts stay separate. Continue?')
      if (!ok) return abort('Sign-in cancelled.')
      await wipeLocalData()
    }
    localStorage.setItem(OWNER_KEY, userId)

    cacheProfile(p)
    setNotice('')
    setProfile(p)
    setStatus('signedIn')
    return null
  }, [])

  const signOut = useCallback(async () => {
    if (navigator.onLine && getStatus().pending > 0) await syncNow().catch(() => {})
    const waiting = getStatus().pending
    if (waiting > 0 && !window.confirm(`${waiting} change${waiting > 1 ? 's are' : ' is'} not sent yet. They stay on this device and are sent when you sign in again. Sign out anyway?`)) return
    manualSignOut.current = true
    stopSync()
    await supabase.auth.signOut({ scope: 'local' })
    setNotice('')
    setProfile(null)
    setStatus('signedOut')
  }, [])

  const setTwoDevices = useCallback(async (value: boolean) => {
    const { error } = await supabase.rpc('set_allow_two_devices', { p_value: value })
    if (error) return 'Could not change this setting. Check your internet.'
    setProfile((prev) => {
      if (!prev) return prev
      const next = { ...prev, allow_two_devices: value }
      cacheProfile(next)
      return next
    })
    return null
  }, [])

  return <AuthContext.Provider value={{ status, profile, notice, signIn, signOut, setTwoDevices }}>{children}</AuthContext.Provider>
}
