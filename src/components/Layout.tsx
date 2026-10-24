import { Link, NavLink, Outlet } from 'react-router-dom'
import {
  CalendarCheck,
  Download,
  FolderKanban,
  Moon,
  PhoneCall,
  Settings,
  Sun,
  Users,
  Wallet,
} from 'lucide-react'
import StatusBadge, { type SyncState } from './StatusBadge'
import AlertStack from './AlertStack'
import { useSyncStatus } from '../sync/useSync'
import { useReminders } from '../hooks/useReminders'
import { useOnlineStatus } from '../hooks/useOnlineStatus'
import { useTheme } from '../hooks/useTheme'
import { useInstallPrompt } from '../hooks/useInstallPrompt'

const nav = [
  { to: '/', label: 'Today', icon: CalendarCheck },
  { to: '/leads', label: 'Leads', icon: PhoneCall },
  { to: '/projects', label: 'Projects', icon: FolderKanban },
  { to: '/payments', label: 'Payments', icon: Wallet },
  { to: '/team', label: 'Team', icon: Users },
]

function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <img src="/favicon.svg" alt="" className="h-8 w-8" />
      <span className="font-display text-xl font-semibold">CallDesk</span>
    </div>
  )
}

export default function Layout() {
  const online = useOnlineStatus()
  const { theme, toggle } = useTheme()
  const { canInstall, install } = useInstallPrompt()
  const { alerts, dismiss } = useReminders()
  const sync = useSyncStatus()
  const state: SyncState = !online ? 'offline' : sync.state === 'syncing' ? 'syncing' : sync.state === 'error' ? 'error' : 'online'

  const themeButton = (
    <button
      onClick={toggle}
      aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-panel text-mute hover:text-ink"
    >
      {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  )

  const settingsLink = (
    <Link
      to="/settings"
      aria-label="Settings"
      className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-panel text-mute hover:text-ink"
    >
      <Settings size={18} />
    </Link>
  )

  return (
    <div className="flex h-full">
      <AlertStack alerts={alerts} dismiss={dismiss} />
      {/* Desktop and tablet: side rail */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-line px-4 py-6 md:flex">
        <Logo />
        <nav className="mt-10 flex flex-col gap-1" aria-label="Main">
          {nav.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-medium transition-colors ${
                  isActive ? 'bg-brand text-brand-ink' : 'text-mute hover:bg-panel hover:text-ink'
                }`
              }
            >
              <Icon size={19} aria-hidden />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-3">
          {canInstall && (
            <button
              onClick={install}
              className="flex items-center justify-center gap-2 rounded-xl border border-brand px-3 py-2.5 text-sm font-semibold text-brand hover:bg-brand hover:text-brand-ink"
            >
              <Download size={16} aria-hidden /> Install app
            </button>
          )}
          <div className="flex items-center justify-between">
            <StatusBadge state={state} pending={sync.pending} />
            <div className="flex gap-2">
              {settingsLink}
              {themeButton}
            </div>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Phone: top bar */}
        <header className="flex items-center justify-between px-4 pb-2 pt-[max(env(safe-area-inset-top),0.75rem)] md:hidden">
          <Logo />
          <div className="flex items-center gap-2">
            <StatusBadge state={state} pending={sync.pending} />
            {settingsLink}
            {themeButton}
          </div>
        </header>

        {sync.conflicts > 0 && (
          <Link to="/settings" className="border-b border-signal bg-signal/10 px-4 py-2 text-center text-sm font-medium text-signal">
            {sync.conflicts} change{sync.conflicts > 1 ? 's need' : ' needs'} your decision. Tap to review.
          </Link>
        )}
        <main className="flex-1 overflow-y-auto px-4 pb-28 pt-4 md:px-10 md:pb-10 md:pt-10">
          <Outlet />
        </main>

        {/* Phone: bottom navigation */}
        <nav
          aria-label="Main"
          className="fixed inset-x-0 bottom-0 grid grid-cols-5 border-t border-line bg-paper pb-[env(safe-area-inset-bottom)] md:hidden"
        >
          {nav.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center gap-1 py-2.5 text-xs font-medium ${
                  isActive ? 'text-brand' : 'text-mute'
                }`
              }
            >
              <Icon size={21} aria-hidden />
              {label}
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  )
}
