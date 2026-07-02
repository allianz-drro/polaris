import type { PhaseDocument, AnalysisResult } from '../types'
import { apiClient } from './client'

export async function uploadDocument(
  serviceId: number,
  phaseIndex: number,
  file: File
): Promise<PhaseDocument> {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('phase_index', String(phaseIndex))

  const response = await apiClient.post<PhaseDocument>(
    `/services/${serviceId}/phases/${phaseIndex}/documents`,
    formData,
    {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    }
  )
  return response.data
}

export async function runAnalysis(
  serviceId: number,
  phaseIndex: number,
  phaseName: string,
  documentId?: number
): Promise<AnalysisResult> {
  const payload: { phase_name: string; document_id?: number } = { phase_name: phaseName }
  if (documentId !== undefined) {
    payload.document_id = documentId
  }

  const response = await apiClient.post<AnalysisResult>(
    `/services/${serviceId}/phases/${phaseIndex}/analysis`,
    payload
  )
  return response.data
}

export async function getLatestAnalysis(
  serviceId: number,
  phaseIndex: number
): Promise<AnalysisResult | null> {
  try {
    const response = await apiClient.get<AnalysisResult>(
      `/services/${serviceId}/phases/${phaseIndex}/analysis/latest`
    )
    return response.data
  } catch (err: unknown) {
    if (
      err &&
      typeof err === 'object' &&
      'response' in err &&
      (err as { response?: { status?: number } }).response?.status === 404
    ) {
      return null
    }
    throw err
  }
}
