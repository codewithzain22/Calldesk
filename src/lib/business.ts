import { db } from '../db'
import { EMPTY_BUSINESS, type BusinessProfile } from '../types'

export async function loadBusiness(): Promise<BusinessProfile> {
  const row = await db.settings.get('business')
  return { ...EMPTY_BUSINESS, ...((row?.value as Partial<BusinessProfile>) ?? {}) }
}

export async function saveBusiness(profile: BusinessProfile) {
  await db.settings.put({ key: 'business', value: profile, updatedAt: Date.now() })
}
