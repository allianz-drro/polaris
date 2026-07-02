export interface Service {
  id: number
  bsn: string
  name: string
  area: string
  drci: string
  status: string        // "Onboarded" | "Partially Onboarded" | ""
  orch: string          // "In Scope" | "Out of Scope" | "Scope TBD" | "Scope TBC"
  drro: string
  aiops: string
  prio: string
  cv: boolean
  owner: string
  mgr: string
  sme: string
  trans: string
  comment: string
  track: string         // "CV" | "SRM" — computed by backend
  status_label: string  // computed
  automation_scope: string
  orchestration_scope: string
}

export interface PhaseState {
  id: number
  service_id: number
  phase_index: number
  phase_name: string
  is_complete: boolean
  is_active: boolean
  updated_at: string
}

export interface PhaseDocument {
  id: number
  service_id: number
  phase_index: number
  filename: string
  blob_url: string
  content_type: string
  uploaded_at: string
  uploaded_by: string
}

export interface AnalysisGap {
  sev: 'Critical' | 'Optional'
  gap: string
  sol: string
}

export interface AnalysisResult {
  id: number
  service_id: number
  phase_index: number
  document_id: number | null
  analysis_type: 'document' | 'knowledge_base'
  gaps: AnalysisGap[]
  created_at: string
  created_by: string
}

export interface ScopeEditRequest {
  status?: string
  orch?: string
  prio?: string
  drro?: string
  aiops?: string
  comment?: string
}

export interface ServiceFilters {
  q?: string
  area?: string
  status?: string
  track?: string
  drci?: string
  priority?: string
}
