import type { ReactNode } from 'react'

export const inputCls =
  'w-full rounded-xl border border-line bg-paper px-3 py-2.5 text-[15px] placeholder:text-mute'

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-mute">{hint}</span>}
    </label>
  )
}
