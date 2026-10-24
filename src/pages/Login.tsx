import { useState, type FormEvent } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { Field, inputCls } from '../components/Field'
import { supabaseConfigured } from '../lib/supabase'

export default function Login() {
  const { signIn, notice } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!email.trim() || !password) return setError('Enter your email and password.')
    setBusy(true)
    setError('')
    const problem = await signIn(email, password)
    if (problem) setError(problem)
    setBusy(false)
  }

  return (
    <div className="flex min-h-full items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="flex items-center gap-3">
          <img src="/favicon.svg" alt="" className="h-11 w-11" />
          <span className="font-display text-3xl font-semibold">CallDesk</span>
        </div>
        <h1 className="mt-8 text-2xl font-semibold">Sign in</h1>
        <p className="mt-1 text-sm text-mute">Use the email and password the admin gave you.</p>

        {!supabaseConfigured && (
          <p role="alert" className="mt-4 rounded-xl border border-danger px-4 py-3 text-sm text-danger">
            The app is not connected to Supabase yet. Check the .env file.
          </p>
        )}
        {notice && (
          <p role="status" className="mt-4 rounded-xl border border-signal px-4 py-3 text-sm text-signal">{notice}</p>
        )}

        <form onSubmit={submit} className="mt-6 space-y-4">
          <Field label="Email">
            <input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} autoFocus />
          </Field>
          <Field label="Password">
            <div className="relative">
              <input
                type={show ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`${inputCls} pr-11`}
              />
              <button
                type="button"
                onClick={() => setShow((v) => !v)}
                aria-label={show ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-mute hover:text-ink"
              >
                {show ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </Field>
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-brand px-4 py-3 text-[15px] font-semibold text-brand-ink disabled:opacity-60"
          >
            {busy ? 'Signing in' : 'Sign in'}
          </button>
        </form>
        <p className="mt-6 text-xs text-mute">
          Signing in here signs you out on your other device. You need internet to sign in. After that the app also works offline.
        </p>
      </div>
    </div>
  )
}
