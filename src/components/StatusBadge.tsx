import { RefreshCw } from 'lucide-react'

export type SyncState = 'online' | 'offline' | 'syncing' | 'error'

const copy: Record<SyncState, { label: string; hint: string }> = {
  online: { label: 'Online', hint: 'Connected and up to date' },
  offline: { label: 'Offline', hint: 'Changes are saved on this device and sent when the internet returns' },
  syncing: { label: 'Syncing', hint: 'Sending and receiving changes' },
  error: { label: 'Sync problem', hint: 'Will try again shortly' },
}

export default function StatusBadge({ state, pending = 0 }: { state: SyncState; pending?: number }) {
  const { label, hint } = copy[state]
  const warn = state === 'offline' || state === 'error'
  const waiting = pending > 0 && state !== 'syncing' ? ` · ${pending} waiting` : ''

  return (
    <div
      role="status"
      title={hint}
      className={`flex items-center gap-2 whitespace-nowrap rounded-full border border-line bg-panel px-3 py-1.5 text-sm font-medium ${
        warn ? 'text-signal' : 'text-brand'
      }`}
    >
      {state === 'syncing' ? (
        <RefreshCw size={14} className="animate-spin" aria-hidden />
      ) : (
        <span aria-hidden className={`h-2 w-2 rounded-full ${warn ? 'bg-signal' : 'bg-brand'}`} />
      )}
      <span>
        {label}
        {waiting}
      </span>
    </div>
  )
}
