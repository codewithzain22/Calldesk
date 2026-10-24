export type Stage = 'new' | 'contacted' | 'interested' | 'won' | 'lost'
export type Outcome = 'interested' | 'no_answer' | 'call_back' | 'rejected'
export type WebsiteNeed = 'build_new' | 'improve_existing'
export type LikesWebsite = 'yes' | 'no' | 'unknown'
export type Currency = 'USD' | 'PKR'

export const STAGES: { value: Stage; label: string }[] = [
  { value: 'new', label: 'New' },
  { value: 'contacted', label: 'Contacted' },
  { value: 'interested', label: 'Interested' },
  { value: 'won', label: 'Won' },
  { value: 'lost', label: 'Lost' },
]

export const OUTCOMES: { value: Outcome; label: string }[] = [
  { value: 'interested', label: 'Interested' },
  { value: 'no_answer', label: 'No answer' },
  { value: 'call_back', label: 'Call back' },
  { value: 'rejected', label: 'Rejected' },
]

export const WEBSITE_NEED_LABEL: Record<WebsiteNeed, string> = {
  build_new: 'No website. Build a new one',
  improve_existing: 'Has a website. Improve it',
}

export const LIKES_LABEL: Record<LikesWebsite, string> = {
  yes: 'Likes their website',
  no: 'Does not like their website',
  unknown: 'Not asked',
}

// Every record has an id made on the device, plus timestamps and a soft-delete
// mark. Stage 6 (sync) relies on these, so deleted records are never erased at once.
export interface Lead {
  id: string
  customerName: string
  customerPhone: string
  businessName: string
  businessPhone: string
  websiteNeed: WebsiteNeed
  websiteUrl: string
  address: string
  city: string
  notes: string
  expectedAmount?: number
  currency: Currency
  stage: Stage
  createdAt: number
  updatedAt: number
  deletedAt?: number
}

export type LeadInput = Omit<Lead, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>

export interface Call {
  id: string
  leadId: string
  calledAt: number
  outcome: Outcome
  likesWebsite: LikesWebsite
  notes: string
  followUpAt?: number
  followUpDone: boolean
  createdAt: number
  updatedAt: number
  deletedAt?: number
}

export type CallInput = Pick<Call, 'calledAt' | 'outcome' | 'likesWebsite' | 'notes' | 'followUpAt'>

export type MeetingKind = 'phone' | 'online' | 'in_person'
export type MeetingStatus = 'scheduled' | 'done' | 'cancelled'

export const MEETING_KIND_LABEL: Record<MeetingKind, string> = {
  phone: 'Phone call',
  online: 'Online meeting',
  in_person: 'In person',
}

export interface Meeting {
  id: string
  leadId: string
  startsAt: number
  kind: MeetingKind
  place: string
  notes: string
  status: MeetingStatus
  resultNotes?: string
  createdAt: number
  updatedAt: number
  deletedAt?: number
}

export type MeetingInput = Pick<Meeting, 'startsAt' | 'kind' | 'place' | 'notes'>

export type ProjectStatus = 'not_started' | 'in_progress' | 'review' | 'completed' | 'delivered'
export type PaymentKind = 'advance' | 'final' | 'other'
export type PaymentMethod = 'cash' | 'bank' | 'jazzcash' | 'easypaisa' | 'other'

export const PROJECT_STATUSES: { value: ProjectStatus; label: string }[] = [
  { value: 'not_started', label: 'Not started' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'review', label: 'In review' },
  { value: 'completed', label: 'Completed' },
  { value: 'delivered', label: 'Delivered' },
]

export const PAYMENT_KIND_LABEL: Record<PaymentKind, string> = {
  advance: 'Advance',
  final: 'Final payment',
  other: 'Other',
}

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  cash: 'Cash',
  bank: 'Bank transfer',
  jazzcash: 'JazzCash',
  easypaisa: 'Easypaisa',
  other: 'Other',
}

export interface Project {
  id: string
  leadId: string
  title: string
  price: number
  currency: Currency
  advancePercent: number
  deadline?: number
  status: ProjectStatus
  assignee: string
  domain: string
  notes: string
  createdAt: number
  updatedAt: number
  deletedAt?: number
}

export type ProjectInput = Omit<Project, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>

export interface Payment {
  id: string
  projectId: string
  amount: number
  currency: Currency
  kind: PaymentKind
  method: PaymentMethod
  paidAt: number
  note: string
  createdAt: number
  updatedAt: number
  deletedAt?: number
}

export type PaymentInput = Pick<Payment, 'amount' | 'kind' | 'method' | 'paidAt' | 'note'>

export interface BusinessProfile {
  businessName: string
  ownerName: string
  phone: string
  email: string
  website: string
  address: string
  paymentInstructions: string
  footerNote: string
}

export const EMPTY_BUSINESS: BusinessProfile = {
  businessName: '',
  ownerName: '',
  phone: '',
  email: '',
  website: '',
  address: '',
  paymentInstructions: '',
  footerNote: 'Thank you for your business.',
}

// An invoice keeps a frozen copy of everything printed on it, so the PDF
// stays exactly the same later, even offline and even if prices or payments change.
export interface InvoiceSnapshot {
  business: BusinessProfile
  client: { businessName: string; customerName: string; phone: string; address: string }
  project: { title: string; price: number; currency: Currency; advancePercent: number; domain: string }
  payments: { paidAt: number; amount: number; kind: PaymentKind; method: PaymentMethod; note: string }[]
  advanceDue: number
  paid: number
  balance: number
}

export interface Invoice {
  id: string
  projectId: string
  number: string
  issuedAt: number
  snapshot: InvoiceSnapshot
  createdAt: number
  updatedAt: number
  deletedAt?: number
}
