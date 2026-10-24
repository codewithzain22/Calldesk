import { useCallback, useEffect, useState } from 'react'
import { db } from '../db'
import { getSettings, markNotified, showSystemNotification, wasNotified } from '../lib/reminders'
import { formatDateTime } from '../lib/format'
import { MEETING_KIND_LABEL } from '../types'

export interface AppAlert {
  key: string
  title: string
  body: string
  to: string
}

const HOUR = 3600000

export function useReminders() {
  const [alerts, setAlerts] = useState<AppAlert[]>([])

  const check = useCallback(async () => {
    const now = Date.now()
    const { notifications, meetingLeadMin } = getSettings()
    const found: AppAlert[] = []

    // Follow-ups that became due in the last 12 hours. Older ones stay visible on Today.
    const calls = await db.calls
      .where('followUpAt')
      .between(now - 12 * HOUR, now, true, true)
      .filter((c) => !c.followUpDone && !c.deletedAt)
      .toArray()
    // Meetings starting within the lead time, or that started in the last hour.
    const meetings = await db.meetings
      .where('startsAt')
      .between(now - HOUR, now + meetingLeadMin * 60000, true, true)
      .filter((m) => m.status === 'scheduled' && !m.deletedAt)
      .toArray()

    const ids = [...new Set([...calls.map((c) => c.leadId), ...meetings.map((m) => m.leadId)])]
    const leads = new Map((await db.leads.bulkGet(ids)).filter(Boolean).map((l) => [l!.id, l!]))

    for (const c of calls) {
      const lead = leads.get(c.leadId)
      const key = `call:${c.id}:${c.followUpAt}`
      if (!lead || lead.deletedAt || wasNotified(key)) continue
      found.push({ key, title: `Follow up: ${lead.businessName}`, body: c.notes || 'Time to call back.', to: `/leads/${lead.id}` })
    }
    for (const m of meetings) {
      const lead = leads.get(m.leadId)
      const key = `meeting:${m.id}:${m.startsAt}`
      if (!lead || lead.deletedAt || wasNotified(key)) continue
      found.push({
        key,
        title: `Meeting: ${lead.businessName}`,
        body: `${MEETING_KIND_LABEL[m.kind]} at ${formatDateTime(m.startsAt)}`,
        to: `/leads/${lead.id}`,
      })
    }

    if (found.length === 0) return
    for (const a of found) {
      markNotified(a.key)
      if (notifications) void showSystemNotification(a.title, a.body, a.to)
    }
    setAlerts((prev) => [...prev, ...found.filter((a) => !prev.some((p) => p.key === a.key))])
  }, [])

  useEffect(() => {
    void check()
    const id = setInterval(() => void check(), 30000)
    const onVisible = () => document.visibilityState === 'visible' && void check()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [check])

  const dismiss = useCallback((key: string) => setAlerts((prev) => prev.filter((a) => a.key !== key)), [])
  return { alerts, dismiss }
}
