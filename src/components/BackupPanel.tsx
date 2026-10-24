import { useRef, useState } from 'react'
import { Download, Upload } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { downloadBackup, lastBackupAt, readBackup, restoreBackup } from '../lib/backup'
import { formatDateTime } from '../lib/format'

export default function BackupPanel() {
  const { profile } = useAuth()
  const isAdmin = profile?.role === 'admin'
  const input = useRef<HTMLInputElement>(null)
  const [last, setLast] = useState(lastBackupAt())
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function backup() {
    setBusy(true)
    try {
      const r = await downloadBackup(isAdmin)
      setLast(Date.now())
      const total = Object.values(r.counts).reduce((a, b) => a + b, 0)
      setMessage(`Backup saved to your Downloads: ${total} records.${isAdmin && !r.teamIncluded ? ' Team data was not included because you are offline.' : ''}`)
    } catch {
      setMessage('Could not make the backup. Try again.')
    } finally {
      setBusy(false)
    }
  }

  async function restore(file: File) {
    try {
      const backup = readBackup(await file.text())
      const total = Object.values(backup.counts).reduce((a, b) => a + b, 0)
      const ok = window.confirm(
        `Restore ${total} records from the backup made on ${new Date(backup.createdAt).toLocaleString('en-GB')}?\n\nNothing is deleted. Records in the backup replace the same records here.`,
      )
      if (!ok) return
      setBusy(true)
      const r = await restoreBackup(backup, isAdmin)
      setMessage(`Restored. ${r.teamRestored ? 'Work and team payments were restored too.' : ''} Records are being sent to the server.`)
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Could not restore this file.')
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }

  const days = last ? Math.floor((Date.now() - last) / 86400000) : null
  return (
    <section>
      <h2 className="text-xl font-semibold">Backup</h2>
      <p className="mt-1 text-sm text-mute">
        One file with your leads, calls, meetings, projects, payments, invoices{isAdmin ? ', team, work and team pay' : ''}. Keep it somewhere safe, because it holds client data.
      </p>
      <p className={`mt-2 text-sm ${days === null || days >= 7 ? 'font-medium text-signal' : 'text-mute'}`}>
        {last ? `Last backup: ${formatDateTime(last)}` : 'You have not made a backup yet.'}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button onClick={() => void backup()} disabled={busy} className="flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-[15px] font-semibold text-brand-ink disabled:opacity-60">
          <Download size={16} aria-hidden /> Back up now
        </button>
        <button onClick={() => input.current?.click()} disabled={busy} className="flex items-center gap-2 rounded-xl border border-line px-4 py-2.5 text-[15px] font-medium hover:bg-panel disabled:opacity-60">
          <Upload size={16} aria-hidden /> Restore from file
        </button>
        <input ref={input} type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files?.[0] && void restore(e.target.files[0])} />
      </div>
      {message && <p role="status" className="mt-3 text-sm text-brand">{message}</p>}
      <p className="mt-3 text-xs text-mute">Team login accounts are not part of a backup. They are kept safely by Supabase.</p>
    </section>
  )
}
