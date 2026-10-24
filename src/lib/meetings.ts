import { db } from '../db'
import { MEETING_KIND_LABEL, type Lead, type Meeting, type MeetingInput, type MeetingStatus } from '../types'

export async function saveMeeting(leadId: string, input: MeetingInput) {
  const now = Date.now()
  await db.meetings.add({ ...input, id: crypto.randomUUID(), leadId, status: 'scheduled', createdAt: now, updatedAt: now })
}

export async function setMeetingStatus(id: string, status: MeetingStatus, resultNotes?: string) {
  await db.meetings.update(id, {
    status,
    ...(resultNotes ? { resultNotes } : {}),
    updatedAt: Date.now(),
  })
}

export async function deleteMeeting(id: string) {
  const now = Date.now()
  await db.meetings.update(id, { deletedAt: now, updatedAt: now })
}

export function longDateTime(ts: number) {
  return new Date(ts).toLocaleString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
}

// Plain text for WhatsApp. Works for the client or for a team member.
export function meetingMessage(lead: Lead, m: Meeting) {
  const who = [lead.businessName, lead.customerName].filter(Boolean).join(' / ')
  return [
    'Meeting reminder',
    `With: ${who}`,
    `When: ${longDateTime(m.startsAt)}`,
    `Type: ${MEETING_KIND_LABEL[m.kind]}`,
    m.place ? `Where: ${m.place}` : '',
    m.notes ? `Notes: ${m.notes}` : '',
  ]
    .filter(Boolean)
    .join('\n')
}
