export interface ReminderSettings {
  notifications: boolean
  meetingLeadMin: number
}

const SETTINGS_KEY = 'calldesk.reminders'
const NOTIFIED_KEY = 'calldesk.notified'
const defaults: ReminderSettings = { notifications: false, meetingLeadMin: 30 }

export function getSettings(): ReminderSettings {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') }
  } catch {
    return defaults
  }
}

export function saveSettings(s: ReminderSettings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s))
  } catch {
    /* storage blocked: settings last until the page closes */
  }
}

// Remembers which reminders were already shown on this device, so none repeats.
export function wasNotified(key: string) {
  try {
    return (JSON.parse(localStorage.getItem(NOTIFIED_KEY) ?? '[]') as string[]).includes(key)
  } catch {
    return false
  }
}

export function markNotified(key: string) {
  try {
    const list = JSON.parse(localStorage.getItem(NOTIFIED_KEY) ?? '[]') as string[]
    list.push(key)
    localStorage.setItem(NOTIFIED_KEY, JSON.stringify(list.slice(-300)))
  } catch {
    /* ignore */
  }
}

export function notificationsSupported() {
  return 'Notification' in window
}

export async function showSystemNotification(title: string, body: string, url: string) {
  if (!notificationsSupported() || Notification.permission !== 'granted') return
  const options = { body, icon: '/icons/icon-192.png', tag: url, data: { url } }
  try {
    const reg = await navigator.serviceWorker?.getRegistration()
    if (reg) return await reg.showNotification(title, options)
  } catch {
    /* fall back below */
  }
  try {
    new Notification(title, options)
  } catch {
    /* some phones only allow notifications through the service worker */
  }
}
