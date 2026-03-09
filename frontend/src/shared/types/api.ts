/* Domain types matching backend models */

export type ClientTier = 'BASIC' | 'PREMIUM' | 'VIP'
export type ClientType = 'INDIVIDUAL' | 'CORPORATE'
export type ClientStatus = 'ACTIVE' | 'INACTIVE'

export type WorkStatus = 'TODO' | 'IN_PROGRESS' | 'DONE' | 'HOLD'
export type WorkType = 'FILING' | 'BOOKKEEPING' | 'CONSULTING' | 'OTHER'
export type Priority = 'URGENT' | 'HIGH' | 'NORMAL' | 'LOW'
export type TaxType = 'CORPORATE_TAX' | 'INCOME_TAX' | 'VAT' | 'WITHHOLDING_TAX'

export interface User {
  id: number
  name: string
  role: string
}

export interface Client {
  id: number
  name: string
  bizNo: string | null
  tier: ClientTier
  type: ClientType
  status: ClientStatus
  ceoName: string | null
  contactEmail: string | null
  contactPhone: string | null
  contractStartDate: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
  version: number
}

/** Lightweight summary for Preloaded Index (50-80 bytes/row) */
export interface WorkItemSummary {
  id: number
  clientName: string
  bizNo: string | null
  status: WorkStatus
  type: WorkType
  assignee: string | null
  dueDate: string | null
  tier: ClientTier
  tags: string[]
  priority: Priority
  updatedAt: string
  version: number
  taxType: TaxType | null
  taxYear: number | null
  statusChangedAt: string | null
}

/** Full detail (fetched on row click / drawer open) */
export interface WorkItemDetail extends WorkItemSummary {
  clientId: number
  memo: string | null
  completedAt: string | null
  createdAt: string
}

export interface FieldChangeLog {
  id: number
  workItemId: number
  fieldName: string
  oldValue: string | null
  newValue: string | null
  changedBy: string
  changedAt: string
  changeReason: string | null
}

export interface DeltaSyncResponse {
  updated: WorkItemSummary[]
  deleted: number[]
  serverTime: string
}

export interface BulkUpdateResponse {
  success: number[]
  failed: { id: number; reason: string }[]
  updatedItems: WorkItemSummary[]
}

/** RFC 7807 Problem Details */
export interface ProblemDetail {
  type: string
  title: string
  status: number
  detail: string
  instance?: string
}
