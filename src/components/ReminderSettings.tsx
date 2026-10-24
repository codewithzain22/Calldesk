import { useState } from 'react'
import { Bell, BellOff } from 'lucide-react'
import { getSettings, notificationsSupported, saveSettings } from '../lib/reminders'
import { inputCls } from './Field'

export default function ReminderSettings() {
  const [settings, setSettings] = useState(getSettings)
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(
    notificationsSupported() ? Notification.permission : 'unsupported',
  )

  function update(next: typeof settings) {
    setSettings(next)
    saveSettings(next)
  }

  async function enable() {
    const result = await Notification.requestPermission()
    setPermission(result)
    if (result === 'granted') update({ ...settings, notifications: true })
  }

  const on = settings.notifications && permission === 'granted'

  return (
    <section className="rounded-2xl border border-line bg-panel p-5">
      <h2 className="text-xl font-semibold">Reminders</h2>
      <p className="mt-1 text-sm text-mute">
        Reminders pop up inside CallDesk while it is open, even in another tab. Phone and desktop notifications can be added too.
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        {permission === 'unsupported' && <p className="text-sm text-mute">This browser does not support notifications.</p>}
        {permission === 'denied' && (
          <p className="text-sm text-danger">Notifications are blocked. Allow them in the browser's site settings.</p>
        )}
        {(permission === 'default' || (permission === 'granted' && !on)) && (
          <button
            onClick={() => (permission === 'granted' ? update({ ...settings, notifications: true }) : void enable())}
            className="flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-brand-ink"
          >
            <Bell size={16} aria-hidden /> Turn on notifications
          </button>
        )}
        {on && (
          <button
            onClick={() => update({ ...settings, notifications: false })}
            className="flex items-center gap-2 rounded-xl border border-line px-4 py-2.5 text-sm font-medium text-mute hover:text-ink"
          >
            <BellOff size={16} aria-hidden /> Turn off notifications
          </button>
        )}
      </div>

      <label className="mt-4 block">
        <span className="mb-1 block text-sm font-medium">Remind me before a meeting</span>
        <select
          value={settings.meetingLeadMin}
          onChange={(e) => update({ ...settings, meetingLeadMin: Number(e.target.value) })}
          className={`${inputCls} sm:w-48`}
        >
          {[10, 15, 30, 60, 120].map((m) => (
            <option key={m} value={m}>{m < 60 ? `${m} minutes` : `${m / 60} hour${m > 60 ? 's' : ''}`}</option>
          ))}
        </select>
      </label>

      <p className="mt-4 text-xs text-mute">
        Limit: when CallDesk is fully closed, nothing can alert you yet. That needs a push service, which we can add after sync.
      </p>
    </section>
  )
}
