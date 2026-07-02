import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import type { UseQueryResult, UseMutationResult } from '@tanstack/react-query'
import type { Service, ServiceFilters, ScopeEditRequest } from '../types'
import { fetchServices, fetchService, updateScope } from '../api/services'

export function useServices(filters: ServiceFilters = {}): UseQueryResult<Service[], Error> {
  return useQuery<Service[], Error>({
    queryKey: ['services', filters],
    queryFn: () => fetchServices(filters),
    staleTime: 30_000,
  })
}

export function useService(id: number | null): UseQueryResult<Service, Error> {
  return useQuery<Service, Error>({
    queryKey: ['services', id],
    queryFn: () => fetchService(id!),
    enabled: id !== null,
    staleTime: 30_000,
  })
}

interface UpdateScopeVariables {
  id: number
  req: ScopeEditRequest
}

export function useUpdateScope(): UseMutationResult<Service, Error, UpdateScopeVariables> {
  const queryClient = useQueryClient()

  return useMutation<Service, Error, UpdateScopeVariables>({
    mutationFn: ({ id, req }) => updateScope(id, req),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['services'] })
      queryClient.setQueryData(['services', data.id], data)
    },
  })
}
