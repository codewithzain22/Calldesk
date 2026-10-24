import { formatDate, formatMoney, whatsappLink } from './format'
import { PAYMENT_KIND_LABEL, PAYMENT_METHOD_LABEL, type Invoice } from '../types'

// The built-in PDF font only has basic Latin letters, so other characters become "?".
function ascii(text: string) {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u00A0/g, ' ')
    .replace(/[^\x20-\x7E\n]/g, '?')
}
const money = (n: number, c: 'USD' | 'PKR') => ascii(formatMoney(n, c))

type RGB = [number, number, number]
const TEAL: RGB = [14, 107, 107]
const INK: RGB = [17, 38, 43]
const MUTE: RGB = [98, 116, 120]
const LINE: RGB = [218, 224, 222]

export async function buildInvoicePdf(inv: Invoice): Promise<{ blob: Blob; filename: string }> {
  // Loaded only when needed. The service worker keeps it for offline use.
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const s = inv.snapshot
  const cur = s.project.currency
  const W = 210
  const M = 18
  let y = 24

  const color = (c: RGB) => doc.setTextColor(c[0], c[1], c[2])
  const rule = (at: number) => {
    doc.setDrawColor(LINE[0], LINE[1], LINE[2])
    doc.setLineWidth(0.3)
    doc.line(M, at, W - M, at)
  }
  const space = (h: number) => {
    if (y + h > 275) {
      doc.addPage()
      y = 22
    }
  }
  const lines = (text: string, width: number) => doc.splitTextToSize(ascii(text), width) as string[]

  // Title and invoice details
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(28)
  color(TEAL)
  doc.text('INVOICE', M, y)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  color(MUTE)
  doc.text(`Invoice no. ${inv.number}`, W - M, y - 7, { align: 'right' })
  doc.text(`Date: ${formatDate(inv.issuedAt)}`, W - M, y - 1.5, { align: 'right' })
  y += 8
  rule(y)
  y += 9

  // From and Bill to
  const colB = W / 2 + 4
  const colW = W / 2 - M - 4
  const block = (x: number, title: string, rows: { text: string; bold?: boolean }[]) => {
    let yy = y
    doc.setFontSize(9)
    color(MUTE)
    doc.setFont('helvetica', 'bold')
    doc.text(title, x, yy)
    yy += 5.5
    doc.setFontSize(10.5)
    for (const r of rows) {
      if (!r.text.trim()) continue
      doc.setFont('helvetica', r.bold ? 'bold' : 'normal')
      color(r.bold ? INK : MUTE)
      for (const l of lines(r.text, colW)) {
        doc.text(l, x, yy)
        yy += 5
      }
    }
    return yy
  }
  const b = s.business
  const c = s.client
  const endFrom = block(M, 'FROM', [
    { text: b.businessName || 'Your business', bold: true },
    { text: b.ownerName },
    { text: b.phone },
    { text: b.email },
    { text: b.website },
    { text: b.address },
  ])
  const endTo = block(colB, 'BILL TO', [
    { text: c.businessName, bold: true },
    { text: c.customerName },
    { text: c.phone },
    { text: c.address },
  ])
  y = Math.max(endFrom, endTo) + 6

  // Project
  rule(y)
  y += 8
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  color(MUTE)
  doc.text('PROJECT', M, y)
  y += 6
  doc.setFontSize(13)
  color(INK)
  for (const l of lines(s.project.title, W - 2 * M)) {
    doc.text(l, M, y)
    y += 6
  }
  if (s.project.domain) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10)
    color(MUTE)
    doc.text(`Domain: ${ascii(s.project.domain)}`, M, y)
    y += 5
  }
  y += 5

  // Payments received
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  color(MUTE)
  doc.text('PAYMENTS RECEIVED', M, y)
  y += 3
  doc.setFillColor(TEAL[0], TEAL[1], TEAL[2])
  doc.rect(M, y, W - 2 * M, 8, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(9.5)
  doc.text('Date', M + 3, y + 5.3)
  doc.text('Type', M + 38, y + 5.3)
  doc.text('Paid by', M + 80, y + 5.3)
  doc.text('Amount', W - M - 3, y + 5.3, { align: 'right' })
  y += 8

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  if (s.payments.length === 0) {
    color(MUTE)
    doc.text('No payments received yet.', M + 3, y + 6.5)
    y += 10
    rule(y)
  }
  for (const p of s.payments) {
    space(10)
    color(INK)
    doc.text(formatDate(p.paidAt), M + 3, y + 6.5)
    doc.text(PAYMENT_KIND_LABEL[p.kind], M + 38, y + 6.5)
    doc.text(PAYMENT_METHOD_LABEL[p.method], M + 80, y + 6.5)
    doc.text(money(p.amount, cur), W - M - 3, y + 6.5, { align: 'right' })
    y += 10
    rule(y)
  }
  y += 8

  // Totals
  space(48)
  const tx = W - M - 75
  const row = (label: string, value: string, strong = false) => {
    doc.setFont('helvetica', strong ? 'bold' : 'normal')
    doc.setFontSize(strong ? 13 : 10.5)
    color(strong ? TEAL : INK)
    doc.text(label, tx, y)
    doc.text(value, W - M, y, { align: 'right' })
    y += strong ? 8 : 6.5
  }
  row('Project total', money(s.project.price, cur))
  row(`Advance required (${s.project.advancePercent}%)`, money(s.advanceDue, cur))
  row('Paid to date', money(s.paid, cur))
  doc.setDrawColor(TEAL[0], TEAL[1], TEAL[2])
  doc.setLineWidth(0.5)
  doc.line(tx, y - 3.5, W - M, y - 3.5)
  y += 2
  row(s.balance > 0 ? 'Balance due' : 'Balance', s.balance > 0 ? money(s.balance, cur) : 'PAID IN FULL', true)
  y += 6

  // How to pay and footer
  if (s.balance > 0 && b.paymentInstructions.trim()) {
    const text = lines(b.paymentInstructions, W - 2 * M - 8)
    space(14 + text.length * 5)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9)
    color(MUTE)
    doc.text('HOW TO PAY', M, y)
    y += 4
    doc.setFillColor(246, 247, 244)
    doc.rect(M, y, W - 2 * M, text.length * 5 + 6, 'F')
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10.5)
    color(INK)
    text.forEach((l, i) => doc.text(l, M + 4, y + 6.5 + i * 5))
    y += text.length * 5 + 10
  }
  if (b.footerNote.trim()) {
    const pages = doc.getNumberOfPages()
    doc.setPage(pages)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9.5)
    color(MUTE)
    doc.text(ascii(b.footerNote.trim()), W / 2, 287, { align: 'center' })
  }

  const safe = inv.number.replace(/[^A-Za-z0-9-]/g, '')
  return { blob: doc.output('blob'), filename: `${safe}.pdf` }
}

export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}

export async function downloadInvoice(inv: Invoice) {
  const { blob, filename } = await buildInvoicePdf(inv)
  saveBlob(blob, filename)
}

export function invoiceMessage(inv: Invoice) {
  const s = inv.snapshot
  const cur = s.project.currency
  const name = s.client.customerName || s.client.businessName
  return [
    `Hello ${name},`,
    `Here is invoice ${inv.number} from ${s.business.businessName || 'us'} for "${s.project.title}".`,
    `Total: ${money(s.project.price, cur)}`,
    `Paid: ${money(s.paid, cur)}`,
    s.balance > 0 ? `Balance due: ${money(s.balance, cur)}` : 'Fully paid. Thank you!',
  ].join('\n')
}

export type SendResult = 'shared' | 'cancelled' | 'fallback'

// Phones and many browsers can attach the PDF straight into WhatsApp through the share sheet.
// If the browser cannot, the PDF is downloaded and the chat is opened with the message ready.
export async function sendInvoiceOnWhatsApp(inv: Invoice): Promise<SendResult> {
  const { blob, filename } = await buildInvoicePdf(inv)
  const text = invoiceMessage(inv)
  const file = new File([blob], filename, { type: 'application/pdf' })

  if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text, title: filename })
      return 'shared'
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled'
    }
  }
  saveBlob(blob, filename)
  const phone = inv.snapshot.client.phone
  window.open(phone ? whatsappLink(phone, text) : `https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener')
  return 'fallback'
}
