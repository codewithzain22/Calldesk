import { Link } from 'react-router-dom'
import { Bell, X } from 'lucide-react'
import type { AppAlert } from '../hooks/useReminders'

export default function AlertStack({ alerts, dismiss }: { alerts: AppAlert[]; dismiss: (key: string) => void }) {
  if (alerts.length === 0) return null
  return (
    <div
      aria-live="polite"
      className="fixed inset-x-3 top-[max(env(safe-area-inset-top),0.75rem)] z-50 flex flex-col gap-2 md:left-auto md:right-4 md:w-96"
    >
      {alerts.map((a) => (
        <div key={a.key} className="flex items-start gap-3 rounded-2xl border border-line border-l-4 border-l-signal bg-panel p-4 shadow-lg">
          <Bell size={18} aria-hidden className="mt-0.5 shrink-0 text-signal" />
          <div className="min-w-0 flex-1">
            <p className="break-words font-display font-semibold">{a.title}</p>
            <p className="mt-0.5 line-clamp-2 break-words text-sm text-mute">{a.body}</p>
            <Link to={a.to} onClick={() => dismiss(a.key)} className="mt-2 inline-block text-sm font-semibold text-brand">
              Open
            </Link>
          </div>
          <button onClick={() => dismiss(a.key)} aria-label="Dismiss reminder" className="text-mute hover:text-ink">
            <X size={18} />
          </button>
        </div>
      ))}
    </div>
  )
}
