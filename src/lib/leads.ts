import { db } from '../db'
import type { CallInput, Lead, LeadInput, Stage } from '../types'

export async function saveLead(input: LeadInput, id?: string): Promise<string> {
  const now = Date.now()
  if (id) {
    await db.leads.update(id, { ...input, updatedAt: now })
    return id
  }
  const newId = crypto.randomUUID()
  await db.leads.add({ ...input, id: newId, createdAt: now, updatedAt: now })
  return newId
}

export async function setStage(id: string, stage: Stage) {
  await db.leads.update(id, { stage, updatedAt: Date.now() })
}

export async function deleteLead(id: string) {
  const now = Date.now()
  await db.transaction('rw', db.leads, db.calls, async () => {
    await db.leads.update(id, { deletedAt: now, updatedAt: now })
    await db.calls.where('leadId').equals(id).modify({ deletedAt: now, updatedAt: now })
  })
}

export async function logCall(lead: Lead, input: CallInput) {
  const now = Date.now()
  await db.transaction('rw', db.leads, db.calls, async () => {
    await db.calls.add({
      ...input,
      id: crypto.randomUUID(),
      leadId: lead.id,
      followUpDone: false,
      createdAt: now,
      updatedAt: now,
    })
    // Move the stage forward on its own, but never touch Won or Lost.
    let stage: Stage = lead.stage
    if (stage !== 'won' && stage !== 'lost') {
      if (input.outcome === 'interested') stage = 'interested'
      else if (stage === 'new') stage = 'contacted'
    }
    await db.leads.update(lead.id, { stage, updatedAt: now })
  })
}

export async function completeFollowUp(callId: string, done = true) {
  await db.calls.update(callId, { followUpDone: done, updatedAt: Date.now() })
}

export async function deleteCall(callId: string) {
  const now = Date.now()
  await db.calls.update(callId, { deletedAt: now, updatedAt: now })
}
