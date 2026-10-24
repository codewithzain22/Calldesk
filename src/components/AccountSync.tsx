import { useState } from 'react'
import { LogOut, RefreshCw } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { useSyncStatus } from '../sync/useSync'
import { syncNow } from '../sync/engine'
import { useOnlineStatus } from '../hooks/useOnlineStatus'
import { formatDateTime } from '../lib/format'
import ConflictList from './ConflictList'

export default function AccountSync() {
  const { profile, signOut, setTwoDevices } = useAuth()
  const sync = useSyncStatus()
  const online = useOnlineStatus()
  const [message, setMessage] = useState('')

  async function toggle(value: boolean) {
    const problem = await setTwoDevices(value)
    setMessage(problem ?? (value ? 'Your account can now be open on 2 devices at once.' : 'Your account is back to one device at a time.'))
  }

  return (
    <div className="space-y-8">
      <section>
        <h2 className="text-xl font-semibold">Account</h2>
        <dl className="mt-3 divide-y divide-line border-y border-line">
          <div className="grid grid-cols-[8rem_1fr] gap-3 py-2.5">
            <dt className="text-sm text-mute">Email</dt>
            <dd className="min-w-0 break-words text-[15px]">{profile?.email}</dd>
          </div>
          <div className="grid grid-cols-[8rem_1fr] gap-3 py-2.5">
            <dt className="text-sm text-mute">Role</dt>
            <dd className="text-[15px] capitalize">{profile?.role}</dd>
          </div>
        </dl>

        {profile?.role === 'admin' && (
          <label className="mt-4 flex items-start gap-3">
            <input
              type="checkbox"
              checked={profile.allow_two_devices}
              onChange={(e) => void toggle(e.target.checked)}
              disabled={!online}
              className="mt-1 h-5 w-5 accent-[rgb(var(--brand))]"
            />
            <span>
              <span className="block text-[15px] font-medium">Allow my account on 2 devices (phone and PC)</span>
              <span className="block text-sm text-mute">Off means signing in on a new device signs out the old one. Team members always use one device.</span>
            </span>
          </label>
        )}
        {message && <p role="status" className="mt-2 text-sm text-brand">{message}</p>}

        <button onClick={() => void signOut()} className="mt-5 flex items-center gap-2 rounded-xl border border-line px-4 py-2.5 text-[15px] font-medium hover:bg-panel">
          <LogOut size={17} aria-hidden /> Sign out
        </button>
      </section>

      <section>
        <h2 className="text-xl font-semibold">Sync</h2>
        <dl className="mt-3 divide-y divide-line border-y border-line">
          <div className="grid grid-cols-[8rem_1fr] gap-3 py-2.5">
            <dt className="text-sm text-mute">Status</dt>
            <dd className="text-[15px]">
              {!online ? 'Offline. Changes are saved on this device.' : sync.state === 'syncing' ? 'Syncing' : sync.state === 'error' ? `Problem: ${sync.error ?? 'will retry'}` : 'Up to date'}
            </dd>
          </div>
          <div className="grid grid-cols-[8rem_1fr] gap-3 py-2.5">
            <dt className="text-sm text-mute">Waiting to send</dt>
            <dd className="text-[15px]">{sync.pending}</dd>
          </div>
          <div className="grid grid-cols-[8rem_1fr] gap-3 py-2.5">
            <dt className="text-sm text-mute">Last synced</dt>
            <dd className="text-[15px]">{sync.lastSyncAt ? formatDateTime(sync.lastSyncAt) : 'Not yet'}</dd>
          </div>
        </dl>
        <button
          onClick={() => void syncNow()}
          disabled={!online || sync.state === 'syncing'}
          className="mt-4 flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-[15px] font-semibold text-brand-ink disabled:opacity-50"
        >
          <RefreshCw size={16} aria-hidden /> Sync now
        </button>
        <div className="mt-8">
          <ConflictList />
        </div>
      </section>
    </div>
  )
}
