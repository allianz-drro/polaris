import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import type { UseQueryResult, UseMutationResult } from '@tanstack/react-query'
import type { AnalysisResult, PhaseDocument } from '../types'
import { getLatestAnalysis, runAnalysis, uploadDocument } from '../api/analysis'

export function useLatestAnalysis(
  serviceId: number | null,
  phaseIndex: number
): UseQueryResult<AnalysisResult | null, Error> {
  return useQuery<AnalysisResult | null, Error>({
    queryKey: ['analysis', serviceId, phaseIndex],
    queryFn: () => getLatestAnalysis(serviceId!, phaseIndex),
    enabled: serviceId !== null,
    staleTime: 60_000,
  })
}

interface RunAnalysisVariables {
  serviceId: number
  phaseIndex: number
  phaseName: string
  documentId?: number
}

export function useRunAnalysis(): UseMutationResult<AnalysisResult, Error, RunAnalysisVariables> {
  const queryClient = useQueryClient()

  return useMutation<AnalysisResult, Error, RunAnalysisVariables>({
    mutationFn: ({ serviceId, phaseIndex, phaseName, documentId }) =>
      runAnalysis(serviceId, phaseIndex, phaseName, documentId),
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: ['analysis', data.service_id, data.phase_index],
      })
    },
  })
}

interface UploadDocumentVariables {
  serviceId: number
  phaseIndex: number
  file: File
}

export function useUploadDocument(): UseMutationResult<
  PhaseDocument,
  Error,
  UploadDocumentVariables
> {
  const queryClient = useQueryClient()

  return useMutation<PhaseDocument, Error, UploadDocumentVariables>({
    mutationFn: ({ serviceId, phaseIndex, file }) =>
      uploadDocument(serviceId, phaseIndex, file),
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: ['documents', data.service_id, data.phase_index],
      })
    },
  })
}
