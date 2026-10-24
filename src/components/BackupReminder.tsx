import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { useAuth } from '../auth/AuthContext'
import { lastBackupAt } from '../lib/backup'

// A quiet nudge on the Today page when the last backup is older than 7 days.
export default function BackupReminder() {
  const { profile } = useAuth()
  const hasData = useLiveQuery(async () => (await db.leads.count()) > 0, [])
  if (profile?.role !== 'admin' || !hasData) return null
  const last = lastBackupAt()
  const days = last ? Math.floor((Date.now() - last) / 86400000) : null
  if (days !== null && days < 7) return null
  return (
    <p className="mb-6 rounded-xl border border-signal px-4 py-3 text-sm text-signal">
      {days === null ? 'You have not made a backup yet.' : `Your last backup was ${days} days ago.`}{' '}
      <Link to="/settings#backup" className="font-semibold underline">Back up now</Link>
    </p>
  )
}
