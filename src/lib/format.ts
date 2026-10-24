import type { Currency } from '../types'

export function formatDateTime(ts: number) {
  return new Date(ts).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
}

export function formatMoney(amount: number, currency: Currency) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount)
}

// Value for <input type="datetime-local"> in the user's own time zone.
export function toLocalInput(ts: number) {
  const d = new Date(ts)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function endOfToday() {
  const d = new Date()
  d.setHours(23, 59, 59, 999)
  return d.getTime()
}

export function daysFromNow(days: number, hour = 10) {
  const d = new Date()
  d.setDate(d.getDate() + days)
  d.setHours(hour, 0, 0, 0)
  return d.getTime()
}

// Digits only. A leading 0 is treated as Pakistan (+92). Change here for other countries.
export function whatsappLink(phone: string, message = '') {
  let digits = phone.replace(/\D/g, '')
  if (digits.startsWith('00')) digits = digits.slice(2)
  else if (digits.startsWith('0')) digits = '92' + digits.slice(1)
  const text = message ? `?text=${encodeURIComponent(message)}` : ''
  return `https://wa.me/${digits}${text}`
}

export function telLink(phone: string) {
  return `tel:${phone.replace(/[^\d+]/g, '')}`
}

export function formatDate(ts: number) {
  return new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

// <input type="date"> value <-> timestamp. Deadlines end at 23:59, payments are noon.
export function dateInput(ts: number) {
  return toLocalInput(ts).slice(0, 10)
}
export function fromDateInput(value: string, endOfDay = false) {
  return new Date(`${value}T${endOfDay ? '23:59:59' : '12:00:00'}`).getTime()
}

export const round2 = (n: number) => Math.round(n * 100) / 100
